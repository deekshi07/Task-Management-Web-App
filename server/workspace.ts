import { randomUUID } from 'node:crypto';
import type { Task } from '../src/types.ts';
import { PRIORITIES, STATUSES, type ActivityEntry, type TaskInput, type Workspace, type WorkspaceResponse } from '../src/workspace.ts';
import { createDemo } from './demo.ts';
import { getInsights } from './insights.ts';

const MAX_TASKS = 250;
const MAX_ACTIVITY = 50;
const MAX_BODY = 1_500_000;
const ACTIVITY_KINDS = ['create', 'update', 'move', 'delete', 'undo'] as const;
const ALLOWED_ACTIONS = ['load', 'create', 'update', 'move', 'delete', 'undo', 'reset'] as const;

export type WorkspaceStore = (id: string, change: (workspace?: Workspace) => Workspace) => Workspace;

class WorkspaceError extends Error {
  readonly status: number;
  readonly workspace?: Workspace;

  constructor(message: string, status = 400, workspace?: Workspace) {
    super(message);
    this.status = status;
    this.workspace = workspace;
  }
}

function record(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new WorkspaceError('Expected a JSON object.');
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, max: number, label: string): string {
  if (typeof value !== 'string' || !value.trim() || value.length > max) {
    throw new WorkspaceError(`${label} must be between 1 and ${max} characters.`);
  }
  return value.trim();
}

function choice<T extends string>(value: unknown, choices: readonly T[], label: string): T {
  const selected = choices.find(item => item === value);
  if (!selected) throw new WorkspaceError(`Choose a valid ${label}.`);
  return selected;
}

function numberInRange(value: unknown, min: number, max: number, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new WorkspaceError(`${label} must be between ${min} and ${max}.`);
  }
  return value;
}

function timestamp(value: unknown, label: string): string {
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
    throw new WorkspaceError(`${label} must be a valid date.`);
  }
  return new Date(value).toISOString();
}

function identifier(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(value)) {
    throw new WorkspaceError('Invalid identifier.');
  }
  return value;
}

function parseFields(value: unknown): TaskInput {
  const fields = record(value);
  let dueDate: string | undefined;
  if (fields.dueDate != null && fields.dueDate !== '') {
    const canonical = timestamp(fields.dueDate, 'Due date').slice(0, 10);
    if (canonical !== fields.dueDate) throw new WorkspaceError('Due date must use YYYY-MM-DD.');
    dueDate = canonical;
  }
  return {
    title: text(fields.title, 120, 'Title'),
    status: choice(fields.status, STATUSES, 'status'),
    priority: choice(fields.priority, PRIORITIES, 'priority'),
    revenue: numberInRange(fields.revenue, 0, 100_000_000, 'Revenue'),
    timeTaken: numberInRange(fields.timeTaken, 0.01, 100_000, 'Hours'),
    notes: fields.notes == null || fields.notes === '' ? undefined : text(fields.notes, 1000, 'Notes'),
    dueDate,
  };
}

function parseTask(value: unknown): Task {
  const task = record(value);
  const fields = parseFields(task);
  const createdAt = timestamp(task.createdAt, 'Created date');
  return {
    ...fields,
    id: identifier(task.id),
    createdAt,
    completedAt: fields.status === 'Done'
      ? timestamp(task.completedAt ?? createdAt, 'Completion date')
      : undefined,
  };
}

function parseActivity(value: unknown): ActivityEntry {
  const entry = record(value);
  return {
    id: identifier(entry.id),
    kind: choice(entry.kind, ACTIVITY_KINDS, 'activity type'),
    title: text(entry.title, 120, 'Activity title'),
    detail: text(entry.detail, 140, 'Activity details'),
    at: timestamp(entry.at, 'Activity date'),
  };
}

function parseSnapshot(value: unknown): Workspace {
  const snapshot = record(value);
  if (!Number.isSafeInteger(snapshot.revision) || (snapshot.revision as number) < 0 ||
      !Array.isArray(snapshot.tasks) || snapshot.tasks.length > MAX_TASKS ||
      !Array.isArray(snapshot.activity) || snapshot.activity.length > MAX_ACTIVITY) {
    throw new WorkspaceError('Invalid workspace snapshot.');
  }
  const tasks = snapshot.tasks.map(parseTask);
  if (new Set(tasks.map(task => task.id)).size !== tasks.length) {
    throw new WorkspaceError('The workspace contains duplicate task IDs.');
  }
  const deleted = snapshot.deleted === undefined ? undefined : record(snapshot.deleted);
  return {
    revision: snapshot.revision as number,
    tasks,
    activity: snapshot.activity.map(parseActivity),
    deleted: deleted && { task: parseTask(deleted.task), activityId: identifier(deleted.activityId) },
  };
}

function checkTitle(tasks: Task[], title: string, id?: string): void {
  if (tasks.some(task => task.id !== id && task.title.toLowerCase() === title.toLowerCase())) {
    throw new WorkspaceError('A task already has this title.', 409);
  }
}

function logChange(workspace: Workspace, kind: ActivityEntry['kind'], task: Task, detail: string, at: string) {
  const entry = { id: randomUUID(), kind, title: task.title, detail, at };
  return { ...workspace, revision: workspace.revision + 1, activity: [entry, ...workspace.activity].slice(0, MAX_ACTIVITY) };
}

function applyAction(workspace: Workspace, action: Record<string, unknown>, expectedRevision: unknown): Workspace {
  const type = choice(action.type, ALLOWED_ACTIONS, 'action');
  if (type === 'load') return workspace;
  if (expectedRevision !== workspace.revision) {
    throw new WorkspaceError('This workspace changed. Review the latest version and try again.', 409, workspace);
  }

  const now = new Date();
  const at = now.toISOString();

  if (type === 'reset') return { ...createDemo(now), revision: workspace.revision + 1 };
  if (type === 'create' || type === 'undo') {
    if (workspace.tasks.length >= MAX_TASKS) {
      throw new WorkspaceError('This workspace is full. Remove a task before adding another.', 409);
    }
    if (type === 'create') {
      const fields = parseFields(action.task);
      checkTitle(workspace.tasks, fields.title);
      const task = { ...fields, id: randomUUID(), createdAt: at, completedAt: fields.status === 'Done' ? at : undefined };
      return logChange({ ...workspace, tasks: [...workspace.tasks, task] }, type, task, 'Task created', at);
    }

    const deleted = workspace.deleted;
    if (!deleted || deleted.activityId !== action.activityId) throw new WorkspaceError('This deletion can no longer be undone.', 409);
    checkTitle(workspace.tasks, deleted.task.title);
    return logChange({ ...workspace, tasks: [...workspace.tasks, deleted.task], deleted: undefined }, type, deleted.task, 'Task restored', at);
  }

  const id = identifier(action.id);
  const task = workspace.tasks.find(item => item.id === id);
  if (!task) throw new WorkspaceError('Task not found.', 404);

  if (type === 'delete') {
    const next = logChange({ ...workspace, tasks: workspace.tasks.filter(item => item.id !== id) }, type, task, 'Task deleted', at);
    return { ...next, deleted: { task, activityId: next.activity[0].id } };
  }

  const fields = type === 'update' ? parseFields(action.task) : { status: choice(action.status, STATUSES, 'status') };
  const updated = { ...task, ...fields };
  if (type === 'move' && updated.status === task.status) return workspace;
  checkTitle(workspace.tasks, updated.title, id);
  updated.completedAt = updated.status === 'Done' ? (task.completedAt ?? at) : undefined;
  return logChange(
    { ...workspace, tasks: workspace.tasks.map(item => item.id === id ? updated : item) },
    type,
    updated,
    updated.status !== task.status ? `Moved to ${updated.status}` : 'Task details updated',
    at,
  );
}

async function readBody(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new WorkspaceError('Request body is required.');
  let bytes = 0;
  const decoder = new TextDecoder();
  let body = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > MAX_BODY) {
      await reader.cancel();
      throw new WorkspaceError('This request exceeds the workspace size limit.', 413);
    }
    body += decoder.decode(value, { stream: true });
  }
  try {
    return JSON.parse(body + decoder.decode());
  } catch {
    throw new WorkspaceError('Invalid JSON.');
  }
}

export async function handleWorkspace(request: Request, store?: WorkspaceStore): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store' };
  const payload = (workspace: Workspace): WorkspaceResponse => ({
    workspace,
    insights: getInsights(workspace.tasks),
    storage: store ? 'sqlite' : 'browser',
  });

  if (request.method !== 'POST') {
    return Response.json({ error: 'Use POST to access your workspace.' }, { status: 405, headers: { ...headers, Allow: 'POST' } });
  }
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return Response.json({ error: 'Cross-site requests are not supported.' }, { status: 403, headers });
  }
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return Response.json({ error: 'Send an application/json request.' }, { status: 415, headers });
  }

  try {
    const body = record(await readBody(request));
    const id = identifier(body.id);
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
      throw new WorkspaceError('Invalid workspace ID.');
    }
    const action = record(body.action);
    const change = (workspace?: Workspace) => applyAction(workspace ?? createDemo(), action, body.revision);
    const workspace = store ? store(id, change) : change(body.snapshot === undefined ? undefined : parseSnapshot(body.snapshot));
    return Response.json(payload(workspace), { headers });
  } catch (error) {
    if (error instanceof WorkspaceError) {
      return Response.json(
        { error: error.message, ...(error.workspace && { current: payload(error.workspace) }) },
        { status: error.status, headers },
      );
    }
    console.error('TaskGlitch workspace request failed', error);
    return Response.json({ error: 'The workspace could not be saved. Try again.' }, { status: 500, headers });
  }
}
