import { NextRequest, NextResponse } from "next/server";
import { createHash, randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { extractTasksFromNotes } from "@/lib/extraction";
import { ExtractRequestSchema } from "@/lib/validation";

/**
 * POST /api/tasks/extract
 * Body: { notes: string }
 *
 * Pipeline: validate request -> LLM extraction (schema-enforced + Zod
 * validated, see lib/anthropic.ts) -> per-task dedup -> persist -> return.
 *
 * Dedup strategy: each extracted task is hashed on
 * (description + owner + dueDate). If a task with the same hash already
 * exists, it is skipped rather than duplicated — this makes re-submitting
 * the same (or overlapping) notes safe.
 */
export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsedRequest = ExtractRequestSchema.safeParse(body);
  if (!parsedRequest.success) {
    return NextResponse.json(
      { error: parsedRequest.error.errors[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const { notes } = parsedRequest.data;

  let extraction;
  try {
    extraction = await extractTasksFromNotes(notes);
  } catch (err) {
    console.error("Extraction failed:", err);
    const message =
      err instanceof Error ? err.message : "Unknown extraction error.";
    // Distinguish a missing API key (setup problem) from a genuine
    // extraction failure, since the fix is different for each.
    const isSetupError =
      message.includes("ANTHROPIC_API_KEY") || message.includes("GEMINI_API_KEY");
    const status = isSetupError ? 500 : 502;
    return NextResponse.json({ error: message }, { status });
  }

  if (extraction.tasks.length === 0) {
    return NextResponse.json({
      created: [],
      skippedDuplicates: 0,
      message: "No actionable tasks were found in the pasted notes.",
    });
  }

  const batchId = randomUUID();
  const created = [];
  let skippedDuplicates = 0;

  for (const task of extraction.tasks) {
    const hash = createHash("sha256")
      .update(`${task.description}|${task.owner ?? ""}|${task.dueDate ?? ""}`)
      .digest("hex");

    const existing = await prisma.task.findFirst({
      where: { sourceHash: hash },
    });
    if (existing) {
      skippedDuplicates++;
      continue;
    }

    const row = await prisma.task.create({
      data: {
        description: task.description,
        owner: task.owner,
        dueDate: task.dueDate ? new Date(`${task.dueDate}T00:00:00.000Z`) : null,
        dueDatePhrase: task.dueDatePhrase,
        priority: task.priority,
        sourceBatchId: batchId,
        sourceHash: hash,
      },
    });
    created.push(row);
  }

  return NextResponse.json({ created, skippedDuplicates });
}
