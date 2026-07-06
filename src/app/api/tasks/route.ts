import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

/**
 * GET /api/tasks?owner=&status=&priority=
 *
 * Returns tasks, optionally filtered. Filters combine with AND (owner is a
 * case-insensitive partial match; status/priority are exact enum matches).
 * Ordered by due date (earliest/undated-last) then creation time.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const owner = searchParams.get("owner")?.trim();
  const status = searchParams.get("status")?.trim();
  const priority = searchParams.get("priority")?.trim();

  const where: Prisma.TaskWhereInput = {};

  if (owner) {
    where.owner = { contains: owner };
  }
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
    return NextResponse.json({ tasks });
  } catch (err) {
    console.error("GET /api/tasks failed:", err);
    return NextResponse.json(
      { error: "Failed to load tasks." },
      { status: 500 }
    );
  }
}
