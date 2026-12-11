import type { Priority, Status, Task } from './types.js';

export const STATUSES: Status[] = ['Todo', 'In Progress', 'Done'];
export const PRIORITIES: Priority[] = ['High', 'Medium', 'Low'];

export type TaskInput = Pick<Task, 'title' | 'priority' | 'status' | 'revenue' | 'timeTaken' | 'notes' | 'dueDate'>;

export type ActivityKind = 'create' | 'update' | 'move' | 'delete' | 'undo';

export interface ActivityEntry {
  id: string;
  kind: ActivityKind;
  title: string;
  detail: string;
  at: string;
}

export interface Workspace {
  revision: number;
  tasks: Task[];
  activity: ActivityEntry[];
  deleted?: { task: Task; activityId: string };
}

export type WorkspaceAction =
  | { type: 'load' }
  | { type: 'create'; task: TaskInput }
  | { type: 'update'; id: string; task: TaskInput }
  | { type: 'move'; id: string; status: Status }
  | { type: 'delete'; id: string }
  | { type: 'undo'; activityId: string }
  | { type: 'reset' };

export interface Insights {
  booked: number;
  pipeline: number;
  revenuePerHour: number;
  completion: number;
  counts: Record<Status, number>;
  weeks: Array<{ date: string; revenue: number; completed: number }>;
  priority: Array<{ priority: Priority; revenue: number }>;
  cycleTime: Record<Priority, number>;
  weightedPipeline: number;
  forecast: Array<{ date: string; revenue: number }>;
}

export interface WorkspaceResponse {
  workspace: Workspace;
  insights: Insights;
  storage: 'sqlite' | 'browser';
}
