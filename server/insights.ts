import { computeForecast, computeFunnel, computeRevenuePerHour, computeTotalRevenue, computeVelocityByPriority, computeWeightedPipeline } from '../src/utils/logic.js';
import type { Task } from '../src/types.js';
import { PRIORITIES, type Insights } from '../src/workspace.js';

const WEEK = 7 * 86_400_000;

function monday(timestamp: number): number {
  const date = new Date(timestamp);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - (date.getUTCDay() + 6) % 7);
}

export function getInsights(tasks: Task[], now = Date.now()): Insights {
  const { todo, inProgress, done } = computeFunnel(tasks);
  const start = monday(now);
  const weeks = Array.from({ length: 7 }, (_, index) => ({
    date: new Date(start - (6 - index) * WEEK).toISOString().slice(0, 10),
    revenue: 0,
    completed: 0,
  }));
  for (const task of tasks) {
    if (task.status !== 'Done' || !task.completedAt) continue;
    const index = 6 - (start - monday(Date.parse(task.completedAt))) / WEEK;
    if (weeks[index]) {
      weeks[index].revenue += task.revenue;
      weeks[index].completed += 1;
    }
  }
  const velocity = computeVelocityByPriority(tasks);
  return {
    booked: computeTotalRevenue(tasks),
    pipeline: tasks.filter(task => task.status !== 'Done').reduce((sum, task) => sum + task.revenue, 0),
    revenuePerHour: computeRevenuePerHour(tasks),
    completion: tasks.length ? Math.round(done / tasks.length * 100) : 0,
    counts: { Todo: todo, 'In Progress': inProgress, Done: done },
    weeks,
    priority: PRIORITIES.map(priority => ({
      priority,
      revenue: tasks.filter(task => task.status === 'Done' && task.priority === priority)
        .reduce((sum, task) => sum + task.revenue, 0),
    })),
    cycleTime: { High: velocity.High.avgDays, Medium: velocity.Medium.avgDays, Low: velocity.Low.avgDays },
    weightedPipeline: computeWeightedPipeline(tasks.filter(task => task.status !== 'Done')),
    forecast: computeForecast(weeks.slice(0, -1).map(week => ({ week: week.date, revenue: week.revenue })))
      .map((week, index) => ({ date: new Date(start + index * WEEK).toISOString().slice(0, 10), revenue: week.revenue })),
  };
}
