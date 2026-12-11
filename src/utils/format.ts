import type { Priority, Status } from '../types';

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const compactCurrency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
const calendar = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export const money = (value: number) => currency.format(value);
export const shortMoney = (value: number) => compactCurrency.format(value);
export const shortDate = (value: string) => calendar.format(new Date(value));
export const dateTime = (value: string) => new Date(value).toLocaleString(undefined, {
  month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
});
export const statusLabel: Record<Status, string> = { Todo: 'To do', 'In Progress': 'In progress', Done: 'Done' };
export const statusClass: Record<Status, string> = { Todo: 'todo', 'In Progress': 'progress', Done: 'done' };
export const priorityClass: Record<Priority, string> = { High: 'high', Medium: 'medium', Low: 'low' };
