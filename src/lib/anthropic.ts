import Anthropic from "@anthropic-ai/sdk";
import {
  ExtractionResultSchema,
  type ExtractedTask,
} from "./validation";
import { getTodayISO, getTodayWeekday, getAppTimezone } from "./dates";
import { buildExtractionSystemPrompt } from "./prompt";

const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5";

let _client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error(
      "ANTHROPIC_API_KEY is not set. Add it to your .env file (see .env.example)."
    );
  }
  if (!_client) {
    _client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  }
  return _client;
}

/**
 * Tool definition that forces the model to respond with a structured task
 * list matching our schema, instead of free-form prose we'd have to parse
 * with string matching / regex. This is the single biggest reliability
 * lever in this project: the model literally cannot reply with anything
 * that isn't already shaped like our schema.
 *
 * We still run the result through Zod (see extractTasksFromNotes) because
 * "shaped like the schema" and "valid" aren't quite the same thing —
 * e.g. the model could put "next friday" in a field we expect as
 * YYYY-MM-DD. Structured output narrows the failure surface; validation
 * closes it.
 */
const EXTRACTION_TOOL: Anthropic.Tool = {
  name: "record_tasks",
  description:
    "Record the list of tasks extracted from the meeting notes / task description.",
  input_schema: {
    type: "object",
    properties: {
      tasks: {
        type: "array",
        description:
          "One entry per distinct actionable task found in the notes. Empty array if no tasks are present.",
        items: {
          type: "object",
          properties: {
            description: {
              type: "string",
              description:
                "A clear, standalone description of the task. Rewrite fragments into a full actionable sentence, e.g. 'Update the onboarding docs' rather than 'onboarding docs, urgent'.",
            },
            owner: {
              type: ["string", "null"],
              description:
                "The person's name responsible for this task, exactly as it appears in the notes. Null if no owner is stated or implied. Never invent a name.",
            },
            dueDate: {
              type: ["string", "null"],
              description:
                "The deadline resolved to an absolute calendar date in YYYY-MM-DD format, using the provided 'today' date and weekday as the anchor for any relative phrase (e.g. 'by Friday', 'next week'). Null if no deadline is stated or implied.",
            },
            dueDatePhrase: {
              type: ["string", "null"],
              description:
                "The original phrase in the notes that the dueDate was derived from (e.g. 'by Friday', 'end of next week'), verbatim. Null if dueDate is null.",
            },
            priority: {
              type: "string",
              enum: ["LOW", "MEDIUM", "HIGH"],
              description:
                "HIGH if the note uses urgency language (urgent, ASAP, blocker, critical) or the deadline is imminent (within ~2 days of today). LOW if the note explicitly signals it's minor/whenever-you-get-to-it. MEDIUM otherwise — this is the default when priority is not indicated.",
            },
          },
          required: ["description", "owner", "dueDate", "dueDatePhrase", "priority"],
        },
      },
    },
    required: ["tasks"],
  },
};

function buildSystemPrompt(todayISO: string, weekday: string, timezone: string): string {
  return (
    buildExtractionSystemPrompt(todayISO, weekday, timezone) +
    `\n\nYou must express this by calling the "record_tasks" tool, and only that tool — never with plain text.`
  );
}

export interface ExtractionOutcome {
  tasks: ExtractedTask[];
  /** Raw text of the model's reply, kept for debugging when something looks off. */
  rawModelResponse: string;
}

/**
 * Runs notes through the LLM and returns a validated list of tasks.
 *
 * Reliability strategy (see also the code comments above):
 *  1. Force structured output via tool-use so the shape can't drift.
 *  2. Anchor all relative dates to an explicit "today" + timezone.
 *  3. Low temperature for consistent, repeatable extraction.
 *  4. Validate the parsed result against Zod before it's trusted.
 *  5. One automatic retry, with the validation error fed back to the
 *     model, if the first response fails validation.
 */
export async function extractTasksFromNotes(
  notes: string
): Promise<ExtractionOutcome> {
  const client = getClient();
  const todayISO = getTodayISO();
  const weekday = getTodayWeekday();
  const timezone = getAppTimezone();
  const system = buildSystemPrompt(todayISO, weekday, timezone);

  const messages: Anthropic.MessageParam[] = [
    { role: "user", content: notes },
  ];

  let lastRawText = "";

  // Attempt 1, then one retry with the validation error appended.
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 4096,
      temperature: 0.1,
      system,
      messages,
      tools: [EXTRACTION_TOOL],
      tool_choice: { type: "tool", name: "record_tasks" },
    });

    const toolUseBlock = response.content.find(
      (block): block is Anthropic.ToolUseBlock => block.type === "tool_use"
    );

    lastRawText = JSON.stringify(response.content);

    if (!toolUseBlock) {
      // Model didn't call the tool at all (shouldn't happen with
      // tool_choice forced, but handled defensively). Retry once.
      messages.push({ role: "assistant", content: response.content });
      messages.push({
        role: "user",
        content:
          "You must respond by calling the record_tasks tool. Please call it now with your extraction.",
      });
      continue;
    }

    const parsed = ExtractionResultSchema.safeParse(toolUseBlock.input);

    if (parsed.success) {
      return { tasks: parsed.data.tasks, rawModelResponse: lastRawText };
    }

    // Validation failed — feed the error back and retry once.
    if (attempt === 0) {
      messages.push({ role: "assistant", content: response.content });
      messages.push({
        role: "user",
        content: `Your previous tool call did not match the required schema. Validation error: ${parsed.error.message}. Please call record_tasks again with corrected input that strictly matches the schema.`,
      });
      continue;
    }

    // Second attempt also failed validation — surface a clear error
    // rather than persisting anything unvalidated.
    throw new Error(
      `LLM extraction did not return a valid task list after retry: ${parsed.error.message}`
    );
  }

  throw new Error("LLM extraction failed: model did not call the required tool.");
}
