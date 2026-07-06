import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { tasksToCsv } from "@/lib/csv";
import type { Task } from "@/types/task";

/**
 * GET /api/tasks/export?owner=&status=&priority=
 *
 * Exports the *currently filtered* view as CSV (same filter params as
 * GET /api/tasks), not the entire table — what you see is what you export.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const owner = searchParams.get("owner")?.trim();
  const status = searchParams.get("status")?.trim();
  const priority = searchParams.get("priority")?.trim();

  const where: Prisma.TaskWhereInput = {};
  if (owner) where.owner = { contains: owner };
  if (status && ["TODO", "IN_PROGRESS", "DONE"].includes(status)) {
    where.status = status as Prisma.TaskWhereInput["status"];
  }
  if (priority && ["LOW", "MEDIUM", "HIGH"].includes(priority)) {
    where.priority = priority as Prisma.TaskWhereInput["priority"];
  }

  try {
    const tasks = await prisma.task.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
    });

    const csv = tasksToCsv(
      tasks.map((t) => ({
        ...t,
        dueDate: t.dueDate ? t.dueDate.toISOString().slice(0, 10) : null,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      })) as unknown as Task[]
    );

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="tasks-export-${Date.now()}.csv"`,
      },
    });
  } catch (err) {
    console.error("GET /api/tasks/export failed:", err);
    return NextResponse.json(
      { error: "Failed to export tasks." },
      { status: 500 }
    );
  }
}
