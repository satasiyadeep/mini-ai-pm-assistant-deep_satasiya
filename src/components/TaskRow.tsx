"use client";

import { useState } from "react";
import clsx from "clsx";
import type { Task } from "@/types/task";
import { formatDueDate } from "@/lib/dates";

interface TaskRowProps {
  task: Task;
  onUpdate: (id: string, updates: Partial<Task>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const PRIORITY_STYLES: Record<Task["priority"], string> = {
  HIGH: "bg-red-50 text-red-700 border-red-200",
  MEDIUM: "bg-amber-50 text-amber-700 border-amber-200",
  LOW: "bg-green-50 text-green-700 border-green-200",
};

const STATUS_LABELS: Record<Task["status"], string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  DONE: "Done",
};

export default function TaskRow({ task, onUpdate, onDelete }: TaskRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState({
    description: task.description,
    owner: task.owner ?? "",
    dueDate: task.dueDate ?? "",
    priority: task.priority,
  });
  const [isSaving, setIsSaving] = useState(false);

  async function handleSave() {
    setIsSaving(true);
    try {
      await onUpdate(task.id, {
        description: draft.description,
        owner: draft.owner || null,
        dueDate: draft.dueDate || null,
        priority: draft.priority,
      });
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleStatusChange(status: Task["status"]) {
    await onUpdate(task.id, { status });
  }

  if (isEditing) {
    return (
      <tr className="border-b border-[var(--border)] bg-gray-50">
        <td className="p-2 align-top" colSpan={6}>
          <div className="flex flex-wrap gap-2">
            <input
              value={draft.description}
              onChange={(e) =>
                setDraft((d) => ({ ...d, description: e.target.value }))
              }
              className="min-w-[220px] flex-1 rounded-md border border-[var(--border)] px-2 py-1 text-sm"
              placeholder="Task description"
            />
            <input
              value={draft.owner}
              onChange={(e) => setDraft((d) => ({ ...d, owner: e.target.value }))}
              className="w-32 rounded-md border border-[var(--border)] px-2 py-1 text-sm"
              placeholder="Owner"
            />
            <input
              type="date"
              value={draft.dueDate}
              onChange={(e) =>
                setDraft((d) => ({ ...d, dueDate: e.target.value }))
              }
              className="rounded-md border border-[var(--border)] px-2 py-1 text-sm"
            />
            <select
              value={draft.priority}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  priority: e.target.value as Task["priority"],
                }))
              }
              className="rounded-md border border-[var(--border)] px-2 py-1 text-sm"
            >
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
            <button
              onClick={handleSave}
              disabled={isSaving || !draft.description.trim()}
              className="rounded-md bg-[var(--accent)] px-3 py-1 text-sm font-medium text-white disabled:opacity-50"
            >
              {isSaving ? "Saving…" : "Save"}
            </button>
            <button
              onClick={() => setIsEditing(false)}
              className="rounded-md border border-[var(--border)] px-3 py-1 text-sm"
            >
              Cancel
            </button>
          </div>
        </td>
      </tr>
    );
  }

  return (
    <tr className="border-b border-[var(--border)] hover:bg-gray-50">
      <td className="p-3 text-sm text-[var(--text)]">
        <div>{task.description}</div>
        {task.dueDatePhrase && (
          <div className="mt-0.5 text-xs text-[var(--text-muted)]">
            resolved from “{task.dueDatePhrase}”
          </div>
        )}
      </td>
      <td className="p-3 text-sm text-[var(--text-muted)]">
        {task.owner ?? "Unassigned"}
      </td>
      <td className="p-3 text-sm text-[var(--text-muted)]">
        {formatDueDate(task.dueDate)}
      </td>
      <td className="p-3">
        <span
          className={clsx(
            "rounded-full border px-2 py-0.5 text-xs font-medium",
            PRIORITY_STYLES[task.priority]
          )}
        >
          {task.priority}
        </span>
      </td>
      <td className="p-3">
        <select
          value={task.status}
          onChange={(e) => handleStatusChange(e.target.value as Task["status"])}
          className="rounded-md border border-[var(--border)] bg-white px-2 py-1 text-xs"
        >
          <option value="TODO">{STATUS_LABELS.TODO}</option>
          <option value="IN_PROGRESS">{STATUS_LABELS.IN_PROGRESS}</option>
          <option value="DONE">{STATUS_LABELS.DONE}</option>
        </select>
      </td>
      <td className="p-3 text-right">
        <button
          onClick={() => setIsEditing(true)}
          className="mr-3 text-sm font-medium text-[var(--accent)] hover:underline"
        >
          Edit
        </button>
        <button
          onClick={() => onDelete(task.id)}
          className="text-sm font-medium text-red-600 hover:underline"
        >
          Delete
        </button>
      </td>
    </tr>
  );
}
