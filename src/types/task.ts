export type Priority = "LOW" | "MEDIUM" | "HIGH";
export type Status = "TODO" | "IN_PROGRESS" | "DONE";

export interface Task {
  id: string;
  description: string;
  owner: string | null;
  dueDate: string | null; // ISO date string, or null
  dueDatePhrase: string | null;
  priority: Priority;
  status: Status;
  sourceBatchId: string | null;
  sourceHash: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskFilters {
  owner?: string;
  status?: Status;
  priority?: Priority;
}
