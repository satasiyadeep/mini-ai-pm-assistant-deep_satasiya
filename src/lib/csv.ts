import type { Task } from "@/types/task";

const COLUMNS: (keyof Task)[] = [
  "description",
  "owner",
  "dueDate",
  "priority",
  "status",
  "createdAt",
];

/** Escapes a single CSV field per RFC 4180 (quotes fields containing commas, quotes, or newlines). */
function escapeCsvField(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/** Serializes a list of tasks (already filtered by the caller) to CSV text. */
export function tasksToCsv(tasks: Task[]): string {
  const header = COLUMNS.join(",");
  const rows = tasks.map((task) =>
    COLUMNS.map((col) => escapeCsvField(task[col])).join(",")
  );
  return [header, ...rows].join("\n");
}
