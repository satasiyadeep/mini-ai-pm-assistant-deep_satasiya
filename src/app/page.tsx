"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import NotesInput from "@/components/NotesInput";
import FilterBar from "@/components/FilterBar";
import TaskList from "@/components/TaskList";
import type { Task, TaskFilters } from "@/types/task";

function buildQuery(filters: TaskFilters): string {
  const params = new URLSearchParams();
  if (filters.owner) params.set("owner", filters.owner);
  if (filters.status) params.set("status", filters.status);
  if (filters.priority) params.set("priority", filters.priority);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export default function HomePage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filters, setFilters] = useState<TaskFilters>({});
  const [isLoadingTasks, setIsLoadingTasks] = useState(true);
  const [isExtracting, setIsExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadTasks = useCallback(async (activeFilters: TaskFilters) => {
    setIsLoadingTasks(true);
    setError(null);
    try {
      const res = await fetch(`/api/tasks${buildQuery(activeFilters)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to load tasks.");
      setTasks(data.tasks);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tasks.");
    } finally {
      setIsLoadingTasks(false);
    }
  }, []);

  useEffect(() => {
    loadTasks(filters);
  }, [filters, loadTasks]);

  async function handleExtract(notes: string) {
    setIsExtracting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/tasks/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Extraction failed.");

      if (data.message) {
        setNotice(data.message);
      } else {
        const parts = [`${data.created.length} task(s) added`];
        if (data.skippedDuplicates > 0) {
          parts.push(`${data.skippedDuplicates} duplicate(s) skipped`);
        }
        setNotice(parts.join(" · "));
      }
      await loadTasks(filters);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Extraction failed.");
    } finally {
      setIsExtracting(false);
    }
  }

  async function handleUpdate(id: string, updates: Partial<Task>) {
    setError(null);
    try {
      const res = await fetch(`/api/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Update failed.");
      setTasks((prev) => prev.map((t) => (t.id === id ? data.task : t)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    const previous = tasks;
    setTasks((prev) => prev.filter((t) => t.id !== id));
    try {
      const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Delete failed.");
      }
    } catch (err) {
      setTasks(previous); // roll back optimistic delete
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  }

  function handleExport() {
    window.location.href = `/api/tasks/export${buildQuery(filters)}`;
  }

  const owners = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => t.owner && set.add(t.owner));
    return Array.from(set).sort();
  }, [tasks]);

  const hasActiveFilters = Boolean(
    filters.owner || filters.status || filters.priority
  );

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-[var(--text)]">
          Mini AI Project Manager Assistant
        </h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          Paste meeting notes, get structured tasks with owners, deadlines, and
          priority — automatically extracted and ready to manage.
        </p>
      </header>

      <div className="space-y-6">
        <NotesInput onSubmit={handleExtract} isLoading={isExtracting} />

        {error && (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {notice && !error && (
          <div className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            {notice}
          </div>
        )}

        <FilterBar
          filters={filters}
          owners={owners}
          onChange={setFilters}
          onExport={handleExport}
          taskCount={tasks.length}
        />

        <TaskList
          tasks={tasks}
          isLoading={isLoadingTasks}
          onUpdate={handleUpdate}
          onDelete={handleDelete}
          hasActiveFilters={hasActiveFilters}
        />
      </div>
    </main>
  );
}
