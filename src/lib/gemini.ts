import {
  ExtractionResultSchema,
  type ExtractedTask,
} from "./validation";
import { getTodayISO, getTodayWeekday, getAppTimezone } from "./dates";
import { buildExtractionSystemPrompt } from "./prompt";
import type { ExtractionOutcome } from "./anthropic";

/**
 * Google Gemini extraction engine — a free-tier alternative to Anthropic.
 *
 * Uses the same reliability strategy as lib/anthropic.ts (see the comments
 * there for the full rationale): schema-forced output, date anchoring, low
 * temperature, Zod validation, one retry on validation failure. Only the
 * transport (Gemini's REST API + responseSchema JSON mode instead of
 * Anthropic's tool-use) differs.
 *
 * Get a free key at https://aistudio.google.com/apikey — no credit card
 * required. Set GEMINI_API_KEY in .env to use this provider (see
 * lib/extraction.ts for how the provider is selected).
 */

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const API_BASE = "https://generativelanguage.googleapis.com/v1beta/models";

// Mirrors ExtractedTaskSchema in validation.ts, in Gemini's JSON-schema dialect.
const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    tasks: {
      type: "array",
      items: {
        type: "object",
        properties: {
          description: { type: "string" },
          owner: { type: "string", nullable: true },
          dueDate: { type: "string", nullable: true },
          dueDatePhrase: { type: "string", nullable: true },
          priority: { type: "string", enum: ["LOW", "MEDIUM", "HIGH"] },
        },
        required: ["description", "owner", "dueDate", "dueDatePhrase", "priority"],
      },
    },
  },
  required: ["tasks"],
};

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
  }>;
}

async function callGemini(
  systemInstruction: string,
  userContent: string,
  apiKey: string
): Promise<string> {
  const url = `${API_BASE}/${MODEL}:generateContent`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: userContent }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${body}`);
  }

  const data: GeminiResponse = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error("Gemini returned no content.");
  }
  return text;
}

export async function extractTasksFromNotesViaGemini(
  notes: string
): Promise<ExtractionOutcome> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Add it to your .env file (see .env.example)."
    );
  }

  const todayISO = getTodayISO();
  const weekday = getTodayWeekday();
  const timezone = getAppTimezone();
  const system = buildExtractionSystemPrompt(todayISO, weekday, timezone);

  let userContent = notes;
  let lastRawText = "";

  // Attempt 1, then one retry with the validation error appended — same
  // strategy as the Anthropic engine.
  for (let attempt = 0; attempt < 2; attempt++) {
    const rawText = await callGemini(system, userContent, apiKey);
    lastRawText = rawText;

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      if (attempt === 0) {
        userContent = `${notes}\n\n[Your previous response was not valid JSON. Respond again with only valid JSON matching the required schema.]`;
        continue;
      }
      throw new Error("Gemini did not return valid JSON after retry.");
    }

    const parsed = ExtractionResultSchema.safeParse(parsedJson);
    if (parsed.success) {
      return { tasks: parsed.data.tasks, rawModelResponse: lastRawText };
    }

    if (attempt === 0) {
      userContent = `${notes}\n\n[Your previous response did not match the required schema. Validation error: ${parsed.error.message}. Respond again with corrected JSON that strictly matches the schema.]`;
      continue;
    }

    throw new Error(
      `Gemini extraction did not return a valid task list after retry: ${parsed.error.message}`
    );
  }

  throw new Error("Gemini extraction failed unexpectedly.");
}

export type { ExtractedTask };
