import { useState } from 'react';
import { ArrowUpRight, CalendarDays, Clock3, Plus } from 'lucide-react';
import type { Status, Task } from '../types';
import { STATUSES } from '../workspace';
import { money, priorityClass, shortDate, statusClass, statusLabel } from '../utils/format';

interface TaskViewProps {
  tasks: Task[];
  pending: boolean;
  onEdit: (task: Task) => void;
  onAdd: (status: Status) => void;
  onMove: (id: string, status: Status) => Promise<unknown>;
}

export function PriorityBadge({ priority }: { priority: Task['priority'] }) {
  return <span className={`priority-badge ${priorityClass[priority]}`}><i aria-hidden="true" />{priority}</span>;
}

function StatusControl({ task, pending, onMove }: Pick<TaskViewProps, 'pending' | 'onMove'> & { task: Task }) {
  return (
    <select
      className={`status-select ${statusClass[task.status]}`}
      aria-label={`Change status of ${task.title}`}
      value={task.status}
      disabled={pending}
      onChange={event => void onMove(task.id, event.target.value as Status)}
    >
      {STATUSES.map(status => <option value={status} key={status}>{statusLabel[status]}</option>)}
    </select>
  );
}

export function TaskBoard({ tasks, pending, onEdit, onAdd, onMove, statuses }: TaskViewProps & { statuses: Status[] }) {
  const [dragged, setDragged] = useState<string | null>(null);
  const [target, setTarget] = useState<Status | null>(null);

  const clearDrag = () => {
    setDragged(null);
    setTarget(null);
  };

  return (
    <div className={`task-board${statuses.length === 1 ? ' single-column' : ''}`}>
      {statuses.map(status => {
        const rows = tasks.filter(task => task.status === status);
        return (
          <section
            key={status}
            className={`board-column${target === status ? ' drop-target' : ''}`}
            aria-labelledby={`column-${statusClass[status]}`}
            onDragOver={event => {
              if (!dragged || pending) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = 'move';
              setTarget(status);
            }}
            onDragLeave={event => {
              if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setTarget(null);
            }}
            onDrop={event => {
              if (!dragged || pending) return;
              event.preventDefault();
              const task = tasks.find(item => item.id === dragged);
              if (task && task.status !== status) void onMove(task.id, status);
              clearDrag();
            }}
          >
            <header className="column-head">
              <span className={`status-dot ${statusClass[status]}`} aria-hidden="true" />
              <h2 id={`column-${statusClass[status]}`}>{statusLabel[status]}</h2>
              <span className="column-count">{rows.length}</span>
              <button className="icon-button column-add" aria-label={`Add ${statusLabel[status]} task`} disabled={pending} onClick={() => onAdd(status)}>
                <Plus size={18} aria-hidden="true" />
              </button>
            </header>
            <div className="board-cards">
              {rows.map(task => (
                <article
                  className={`task-card${dragged === task.id ? ' dragging' : ''}`}
                  draggable={!pending}
                  key={task.id}
                  onDragStart={event => {
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', task.id);
                    setDragged(task.id);
                  }}
                  onDragEnd={clearDrag}
                >
                  <div className="task-card-top"><PriorityBadge priority={task.priority} /><span>{money(task.revenue)}</span></div>
                  <button className="task-title" onClick={() => onEdit(task)}>{task.title}<ArrowUpRight size={15} aria-hidden="true" /></button>
                  {task.notes && <p className="task-notes">{task.notes}</p>}
                  <div className="task-card-bottom">
                    <div>
                      <span><Clock3 size={13} aria-hidden="true" /> {task.timeTaken}h</span>
                      {task.dueDate && <span><CalendarDays size={13} aria-hidden="true" /> {shortDate(task.dueDate)}</span>}
                    </div>
                    <StatusControl task={task} pending={pending} onMove={onMove} />
                  </div>
                </article>
              ))}
              {rows.length === 0 && <p className="empty-column">No matching tasks</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function TaskList({ tasks, pending, onEdit, onMove }: Omit<TaskViewProps, 'onAdd'>) {
  return (
    <div className="panel table-wrap">
      <table>
        <thead><tr><th scope="col">Task</th><th scope="col">Priority</th><th scope="col">Status</th><th scope="col">Revenue</th><th scope="col">Hours</th><th scope="col">Due date</th></tr></thead>
        <tbody>
          {tasks.map(task => (
            <tr key={task.id}>
              <th scope="row"><button className="task-title" onClick={() => onEdit(task)}>{task.title}</button></th>
              <td><PriorityBadge priority={task.priority} /></td>
              <td><StatusControl task={task} pending={pending} onMove={onMove} /></td>
              <td>{money(task.revenue)}</td>
              <td>{task.timeTaken}h</td>
              <td>{task.dueDate ? shortDate(task.dueDate) : '—'}</td>
            </tr>
          ))}
          {tasks.length === 0 && <tr><td className="empty-row" colSpan={6}>No tasks match these filters.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
