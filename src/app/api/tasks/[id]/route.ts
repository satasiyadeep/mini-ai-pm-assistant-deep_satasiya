import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { TaskUpdateSchema } from "@/lib/validation";

interface RouteParams {
  params: { id: string };
}

/** PATCH /api/tasks/[id] — partial update of a task's fields. */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsed = TaskUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message ?? "Invalid update." },
      { status: 400 }
    );
  }

  const { dueDate, ...rest } = parsed.data;

  try {
    const task = await prisma.task.update({
      where: { id: params.id },
      data: {
        ...rest,
        ...(dueDate !== undefined
          ? { dueDate: dueDate ? new Date(`${dueDate}T00:00:00.000Z`) : null }
          : {}),
      },
    });
    return NextResponse.json({ task });
  } catch (err) {
    console.error(`PATCH /api/tasks/${params.id} failed:`, err);
    return NextResponse.json(
      { error: "Task not found or could not be updated." },
      { status: 404 }
    );
  }
}

/** DELETE /api/tasks/[id] */
export async function DELETE(_request: NextRequest, { params }: RouteParams) {
  try {
    await prisma.task.delete({ where: { id: params.id } });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(`DELETE /api/tasks/${params.id} failed:`, err);
    return NextResponse.json(
      { error: "Task not found or could not be deleted." },
      { status: 404 }
    );
  }
}
