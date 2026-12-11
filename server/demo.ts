import type { Priority, Status, Task } from '../src/types.js';
import type { ActivityEntry, Workspace } from '../src/workspace.js';

const DAY = 86_400_000;

const demoTasks: Array<[title: string, status: Status, priority: Priority, revenue: number, hours: number, age: number, finished?: number]> = [
  ['Maple Labs proposal', 'In Progress', 'High', 4800, 5, 5],
  ['Northline demo', 'In Progress', 'High', 3600, 4, 6],
  ['Atlas renewal review', 'Todo', 'High', 4200, 3, 4],
  ['Outbound sequence refresh', 'Todo', 'Medium', 1600, 4, 6],
  ['Hand off Meridian onboarding', 'In Progress', 'Medium', 2400, 5, 7],
  ['Send updated pricing to Relay', 'Todo', 'Medium', 2100, 2, 2],
  ['Clean up inbound leads', 'Todo', 'Low', 400, 2, 3],
  ['Publish the launch recap', 'In Progress', 'Low', 850, 3, 6],
  ['Close the Brightworks renewal', 'Done', 'High', 4200, 6, 10, 2],
  ['Deliver the Pinecrest demo', 'Done', 'Medium', 2600, 4, 13, 6],
  ['Complete Formline discovery', 'Done', 'Medium', 1900, 3, 18, 12],
  ['Finalize the Alloy proposal', 'Done', 'High', 3200, 5, 23, 16],
  ['Book the Studio West pilot', 'Done', 'Medium', 2100, 4, 30, 22],
  ['Launch the referral campaign', 'Done', 'Low', 950, 3, 36, 28],
  ['Close the Kestrel kickoff', 'Done', 'High', 3400, 6, 43, 35],
  ['Refresh the sales materials', 'Done', 'Low', 650, 3, 49, 41],
];

export function createDemo(now = new Date()): Workspace {
  const timestamp = (daysAgo: number) => new Date(now.getTime() - daysAgo * DAY).toISOString();
  const tasks: Task[] = demoTasks.map(([title, status, priority, revenue, timeTaken, age, finished], index) => ({
    id: `demo-${index + 1}`,
    title,
    status,
    priority,
    revenue,
    timeTaken,
    createdAt: timestamp(age),
    ...(finished !== undefined && { completedAt: timestamp(finished) }),
    ...(status !== 'Done' && { dueDate: timestamp(-(index + 1)).slice(0, 10) }),
    ...(index === 0 && { notes: 'Confirm launch scope and send the updated proposal before the next call.' }),
  }));

  const activity = tasks
    .filter(task => task.completedAt)
    .sort((a, b) => b.completedAt!.localeCompare(a.completedAt!))
    .slice(0, 4)
    .map((task): ActivityEntry => ({
      id: `activity-${task.id}`,
      kind: 'move',
      title: task.title,
      detail: 'Moved to Done',
      at: task.completedAt!,
    }));

  return { revision: 0, tasks, activity };
}
