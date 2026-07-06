import { z } from "zod";

/**
 * Schema for a single task as it must come back from the LLM.
 *
 * This is the contract between the extraction engine and the rest of the
 * app. Nothing downstream (persistence, UI) ever sees raw model output —
 * it always passes through this schema first. If the model's response
 * doesn't match this shape, the extraction is treated as a failure for
 * that task (see lib/anthropic.ts), not silently coerced.
 */
export const ExtractedTaskSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Task description cannot be empty"),

  // Free-text owner name, or null if the note doesn't say who owns it.
  // The model is instructed never to invent a name that isn't in the text
  // (or in the optional roster) — see the system prompt in lib/anthropic.ts.
  owner: z.string().trim().min(1).nullable(),

  // Must be a strict ISO 8601 calendar date (YYYY-MM-DD), or null if no
  // deadline is mentioned/inferable. Relative phrases ("next Friday") are
  // resolved by the model against the anchor date it's given, then
  // re-validated here.
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "dueDate must be YYYY-MM-DD")
    .nullable(),

  // The original phrase the date was derived from (e.g. "by Friday"),
  // kept for human review. Null if no date phrase existed.
  dueDatePhrase: z.string().trim().nullable(),

  priority: z.enum(["LOW", "MEDIUM", "HIGH"]),
});

export type ExtractedTask = z.infer<typeof ExtractedTaskSchema>;

/** The full expected shape of the model's structured tool-use response. */
export const ExtractionResultSchema = z.object({
  tasks: z.array(ExtractedTaskSchema),
});

export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;

/** Request body for POST /api/tasks/extract */
export const ExtractRequestSchema = z.object({
  notes: z
    .string()
    .trim()
    .min(3, "Please paste some meeting notes or task descriptions first.")
    .max(20000, "Notes are too long (max 20,000 characters)."),
});

/** Request body for PATCH /api/tasks/[id] — every field is optional (partial edit). */
export const TaskUpdateSchema = z.object({
  description: z.string().trim().min(1).optional(),
  owner: z.string().trim().min(1).nullable().optional(),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).optional(),
});
