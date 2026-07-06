"use client";

import type { Task } from "@/types/task";
import TaskRow from "./TaskRow";

interface TaskListProps {
  tasks: Task[];
  isLoading: boolean;
  onUpdate: (id: string, updates: Partial<Task>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  hasActiveFilters: boolean;
}

export default function TaskList({
  tasks,
  isLoading,
  onUpdate,
  onDelete,
  hasActiveFilters,
}: TaskListProps) {
  if (isLoading) {
    return (
      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-10 text-center text-sm text-[var(--text-muted)] shadow-sm">
        Loading tasks…
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface)] p-10 text-center shadow-sm">
        <p className="text-sm font-medium text-[var(--text)]">
          {hasActiveFilters
            ? "No tasks match the current filters."
            : "No tasks yet."}
        </p>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          {hasActiveFilters
            ? "Try clearing a filter, or adjust your criteria."
            : "Paste meeting notes above and click “Extract tasks” to get started."}
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-sm">
      <table className="w-full min-w-[720px] border-collapse">
        <thead>
          <tr className="border-b border-[var(--border)] bg-gray-50 text-left text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">
            <th className="p-3">Task</th>
            <th className="p-3">Owner</th>
            <th className="p-3">Due date</th>
            <th className="p-3">Priority</th>
            <th className="p-3">Status</th>
            <th className="p-3 text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              onUpdate={onUpdate}
              onDelete={onDelete}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
