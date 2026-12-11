import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { handleWorkspace } from '../server/workspace.ts';
import { toCSV } from '../src/utils/csv.ts';
import type { Workspace, WorkspaceAction, WorkspaceResponse } from '../src/workspace.ts';

const task = { title: 'Quarterly review', status: 'Todo', priority: 'High', revenue: 2300, timeTaken: 2.5 } as const;

function send(action: WorkspaceAction, snapshot?: Workspace, revision = snapshot?.revision) {
  return handleWorkspace(new Request('http://localhost/api/workspace', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: randomUUID(), action, snapshot, revision }),
  }));
}

async function payload(response: Response): Promise<WorkspaceResponse> {
  assert.equal(response.status, 200);
  return response.json() as Promise<WorkspaceResponse>;
}

test('the hosted workspace updates revenue, activity and completion across changes', async () => {
  const initial = await payload(await send({ type: 'load' }));
  assert.equal(initial.storage, 'browser');

  const created = await payload(await send({ type: 'create', task }, initial.workspace));
  const createdTask = created.workspace.tasks.find(item => item.title === task.title)!;
  assert.equal(created.insights.pipeline, initial.insights.pipeline + task.revenue);
  assert.equal(created.workspace.activity[0].kind, 'create');

  const completed = await payload(await send({ type: 'move', id: createdTask.id, status: 'Done' }, created.workspace));
  assert.equal(completed.insights.booked, initial.insights.booked + task.revenue);
  assert.ok(completed.workspace.tasks.find(item => item.id === createdTask.id)?.completedAt);

  const deleted = await payload(await send({ type: 'delete', id: createdTask.id }, completed.workspace));
  assert.equal(deleted.insights.booked, initial.insights.booked);
  const restored = await payload(await send({ type: 'undo', activityId: deleted.workspace.deleted!.activityId }, deleted.workspace));
  assert.equal(restored.insights.booked, completed.insights.booked);
  assert.equal(restored.workspace.activity[0].kind, 'undo');

  const separateVisit = await payload(await send({ type: 'load' }));
  assert.ok(!separateVisit.workspace.tasks.some(item => item.id === createdTask.id));
});

test('the API rejects invalid entries and returns the latest data after a stale write', async () => {
  const initial = await payload(await send({ type: 'load' }));
  assert.equal((await send({ type: 'create', task: { ...task, timeTaken: 0 } }, initial.workspace)).status, 400);

  const created = await payload(await send({ type: 'create', task }, initial.workspace));
  assert.equal((await send({ type: 'create', task }, created.workspace)).status, 409);
  const stale = await send({ type: 'reset' }, created.workspace, initial.workspace.revision);
  assert.equal(stale.status, 409);
  const body = await stale.json() as { current: WorkspaceResponse };
  assert.equal(body.current.workspace.revision, created.workspace.revision);
});

test('CSV keeps fixed columns and quotes untrusted cell text', () => {
  const csv = toCSV([{ ...task, id: 'task-1', title: 'Review, "final"', notes: '=1+1', createdAt: '2026-01-01T00:00:00.000Z' }]);
  assert.ok(csv.startsWith('id,title,revenue,hours,priority,status,dueDate,notes,createdAt,completedAt\r\n'));
  assert.ok(csv.includes('"Review, ""final"""'));
  assert.ok(csv.includes('"\'=1+1"'));
});
