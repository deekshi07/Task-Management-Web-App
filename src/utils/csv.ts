import type { Task } from '../types.js';

const headers = ['id', 'title', 'revenue', 'hours', 'priority', 'status', 'dueDate', 'notes', 'createdAt', 'completedAt'];

export function toCSV(tasks: ReadonlyArray<Task>): string {
  const rows = tasks.map(task => [
    escapeText(task.id),
    escapeText(task.title),
    task.revenue,
    task.timeTaken,
    task.priority,
    task.status,
    task.dueDate ?? '',
    escapeText(task.notes ?? ''),
    task.createdAt,
    task.completedAt ?? '',
  ].join(','));
  return [headers.join(','), ...rows].join('\r\n');
}

function escapeText(value: string): string {
  const safe = /^\s*[=+@-]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function downloadCSV(filename: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
