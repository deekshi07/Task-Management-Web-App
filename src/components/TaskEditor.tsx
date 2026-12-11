import { useEffect, useRef, type FormEvent } from 'react';
import { Trash2, X } from 'lucide-react';
import type { Priority, Status, Task } from '../types';
import { PRIORITIES, STATUSES, type TaskInput } from '../workspace';
import { statusLabel } from '../utils/format';

export function TaskEditor({ task, initialStatus, pending, error, onClose, onSave, onDelete }: {
  task: Task | null;
  initialStatus: Status;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (fields: TaskInput) => void;
  onDelete: (task: Task) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSave({
      title: String(form.get('title') ?? ''),
      status: form.get('status') as Status,
      priority: form.get('priority') as Priority,
      revenue: Number(form.get('revenue')),
      timeTaken: Number(form.get('hours')),
      dueDate: String(form.get('dueDate') ?? '') || undefined,
      notes: String(form.get('notes') ?? '').trim() || undefined,
    });
  };

  return (
    <dialog
      ref={dialog}
      className="dialog"
      aria-labelledby="task-editor-title"
      onCancel={event => { event.preventDefault(); if (!pending) onClose(); }}
      onClick={event => { if (event.target === event.currentTarget && !pending) onClose(); }}
    >
      <form onSubmit={submit} className="dialog-body">
        <header className="dialog-head">
          <h2 id="task-editor-title">{task ? 'Edit task' : 'New task'}</h2>
          <button type="button" className="icon-button" aria-label="Close task editor" disabled={pending} onClick={onClose}><X size={20} aria-hidden="true" /></button>
        </header>
        <fieldset disabled={pending} className="editor-fields">
          <label className="full-field">Task name<input autoFocus name="title" required maxLength={120} defaultValue={task?.title} placeholder="e.g. Schedule the kickoff" /></label>
          <label>Status
            <select name="status" defaultValue={task?.status ?? initialStatus}>
              {STATUSES.map(status => <option key={status} value={status}>{statusLabel[status]}</option>)}
            </select>
          </label>
          <label>Priority
            <select name="priority" defaultValue={task?.priority ?? 'Medium'}>
              {PRIORITIES.map(priority => <option key={priority}>{priority}</option>)}
            </select>
          </label>
          <label>Revenue ($)<input name="revenue" required type="number" min="0" max="100000000" step="0.01" defaultValue={task?.revenue ?? 0} /></label>
          <label>Hours<input name="hours" required type="number" min="0.01" max="100000" step="0.01" defaultValue={task?.timeTaken ?? 1} /></label>
          <label className="full-field">Due date<input name="dueDate" type="date" defaultValue={task?.dueDate} /></label>
          <label className="full-field">Notes <span className="optional">Optional</span>
            <textarea name="notes" rows={3} maxLength={1000} defaultValue={task?.notes} placeholder="Add context or a next step" />
          </label>
        </fieldset>
        {error && <p className="editor-error" role="alert">{error}</p>}
        <div className="dialog-actions">
          {task && <button type="button" className="danger-button" disabled={pending} onClick={() => onDelete(task)}><Trash2 size={16} aria-hidden="true" /> Delete task</button>}
          <button type="button" className="button secondary" disabled={pending} onClick={onClose}>Cancel</button>
          <button type="submit" className="button primary" disabled={pending}>{pending ? 'Saving…' : task ? 'Save changes' : 'Create task'}</button>
        </div>
      </form>
    </dialog>
  );
}

export function ResetDialog({ pending, onCancel, onConfirm }: {
  pending: boolean; onCancel: () => void; onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog ref={dialog} className="dialog reset-dialog" aria-labelledby="reset-title" onCancel={event => { event.preventDefault(); if (!pending) onCancel(); }}>
      <div className="dialog-body">
        <h2 id="reset-title">Reset demo workspace?</h2>
        <p>This replaces your tasks and activity with the original demo data.</p>
        <div className="dialog-actions">
          <button className="button secondary" autoFocus onClick={onCancel} disabled={pending}>Cancel</button>
          <button className="button primary" onClick={onConfirm} disabled={pending}>{pending ? 'Resetting…' : 'Reset workspace'}</button>
        </div>
      </div>
    </dialog>
  );
}
