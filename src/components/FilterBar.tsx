"use client";

import type { TaskFilters } from "@/types/task";

interface FilterBarProps {
  filters: TaskFilters;
  owners: string[];
  onChange: (filters: TaskFilters) => void;
  onExport: () => void;
  taskCount: number;
}

export default function FilterBar({
  filters,
  owners,
  onChange,
  onExport,
  taskCount,
}: FilterBarProps) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs font-medium text-[var(--text-muted)]">
            Owner
          </label>
          <select
            value={filters.owner ?? ""}
            onChange={(e) =>
              onChange({ ...filters, owner: e.target.value || undefined })
            }
            className="mt-1 rounded-md border border-[var(--border)] bg-white px-2 py-1.5 text-sm"
          >
            <option value="">All owners</option>
            {owners.map((owner) => (
              <option key={owner} value={owner}>
                {owner}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-muted)]">
            Status
          </label>
          <select
            value={filters.status ?? ""}
            onChange={(e) =>
              onChange({
                ...filters,
                status: (e.target.value || undefined) as TaskFilters["status"],
              })
            }
            className="mt-1 rounded-md border border-[var(--border)] bg-white px-2 py-1.5 text-sm"
          >
            <option value="">All statuses</option>
            <option value="TODO">To do</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="DONE">Done</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[var(--text-muted)]">
            Priority
          </label>
          <select
            value={filters.priority ?? ""}
            onChange={(e) =>
              onChange({
                ...filters,
                priority: (e.target.value || undefined) as TaskFilters["priority"],
              })
            }
            className="mt-1 rounded-md border border-[var(--border)] bg-white px-2 py-1.5 text-sm"
          >
            <option value="">All priorities</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </div>

        {(filters.owner || filters.status || filters.priority) && (
          <button
            onClick={() => onChange({})}
            className="text-sm font-medium text-[var(--text-muted)] underline-offset-2 hover:underline"
          >
            Clear filters
          </button>
        )}
      </div>

      <div className="flex items-center gap-3">
        <span className="text-sm text-[var(--text-muted)]">
          {taskCount} task{taskCount === 1 ? "" : "s"}
        </span>
        <button
          onClick={onExport}
          disabled={taskCount === 0}
          className="rounded-md border border-[var(--border)] bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Export CSV
        </button>
      </div>
    </div>
  );
}
