import type { ExtractionOutcome } from "./anthropic";

/**
 * Picks which LLM provider to use for extraction.
 *
 * Selection logic:
 *  1. If LLM_PROVIDER is explicitly set ("anthropic" | "gemini"), use it.
 *  2. Otherwise auto-detect: prefer Gemini if GEMINI_API_KEY is set (it has
 *     a genuinely free tier), falling back to Anthropic if only
 *     ANTHROPIC_API_KEY is set.
 *
 * This lets the same codebase run on whichever key you actually have
 * credits for, with zero code changes — just .env.
 */
export async function extractTasksFromNotes(
  notes: string
): Promise<ExtractionOutcome> {
  const explicit = process.env.LLM_PROVIDER?.toLowerCase();

  const provider =
    explicit === "anthropic" || explicit === "gemini"
      ? explicit
      : process.env.GEMINI_API_KEY
        ? "gemini"
        : "anthropic";

  if (provider === "gemini") {
    const { extractTasksFromNotesViaGemini } = await import("./gemini");
    return extractTasksFromNotesViaGemini(notes);
  }

  const { extractTasksFromNotes: extractViaAnthropic } = await import(
    "./anthropic"
  );
  return extractViaAnthropic(notes);
}
