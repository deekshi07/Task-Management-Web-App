import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowDownToLine, ArrowLeft, ChartNoAxesCombined, Check, CircleAlert, Columns3,
  LayoutDashboard, List, LoaderCircle, Plus, RotateCcw, Search, X, Zap,
} from 'lucide-react';
import { OverviewHero, PriorityInsights, RecentTasks, RevenueForecast, RevenueTrend, StatusBreakdown, SummaryCards } from './components/Dashboard';
import { ResetDialog, TaskEditor } from './components/TaskEditor';
import { TaskBoard, TaskList } from './components/TaskViews';
import { useWorkspace } from './hooks/useWorkspace';
import { downloadCSV, toCSV } from './utils/csv';
import { dateTime, statusLabel } from './utils/format';
import { computePriorityWeight, sortTasksStable, withDerived } from './utils/logic';
import type { Priority, Status, Task } from './types';
import { PRIORITIES, STATUSES, type ActivityEntry, type TaskInput } from './workspace';

const navigation = [
  { view: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { view: 'tasks', label: 'Tasks', Icon: Columns3 },
  { view: 'insights', label: 'Insights', Icon: ChartNoAxesCombined },
  { view: 'activity', label: 'Activity', Icon: Activity },
] as const;

type View = typeof navigation[number]['view'];
type Notice = { message: string; undo?: string };

function ActivityView({ entries }: { entries: ActivityEntry[] }) {
  return (
    <section className="panel activity-panel" aria-label="Workspace activity">
      {entries.length === 0 && <p className="empty-state">Task changes will appear here.</p>}
      {entries.map(entry => (
        <div className="activity-row" key={entry.id}>
          <span className={`activity-icon ${entry.kind}`} aria-hidden="true">
            {entry.kind === 'delete' ? <X size={16} /> : entry.kind === 'undo' ? <RotateCcw size={16} /> : <Check size={16} />}
          </span>
          <div><strong>{entry.title}</strong><p>{entry.detail}</p></div>
          <time dateTime={entry.at}>{dateTime(entry.at)}</time>
        </div>
      ))}
    </section>
  );
}

export default function App() {
  const { data, pending, error, clearError, transact } = useWorkspace();
  const [view, setView] = useState<View>('overview');
  const [taskView, setTaskView] = useState<'board' | 'list'>('board');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<Status | 'all'>('all');
  const [priority, setPriority] = useState<Priority | 'all'>('all');
  const [sort, setSort] = useState<'priority' | 'value'>('priority');
  const [draft, setDraft] = useState<Task | null>();
  const [initialStatus, setInitialStatus] = useState<Status>('Todo');
  const [resetOpen, setResetOpen] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);

  const goTo = useCallback((next: View) => {
    setView(next);
    window.scrollTo({ top: 0 });
  }, []);

  const focusSearch = useCallback(() => {
    goTo('tasks');
    requestAnimationFrame(() => searchInput.current?.focus());
  }, [goTo]);

  useEffect(() => {
    const keyboardSearch = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' &&
          !document.querySelector('dialog[open]')) {
        event.preventDefault();
        focusSearch();
      }
    };
    window.addEventListener('keydown', keyboardSearch);
    return () => window.removeEventListener('keydown', keyboardSearch);
  }, [focusSearch]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), notice.undo ? 9000 : 3800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const queue = useMemo(() => {
    return (data?.workspace.tasks ?? []).filter(task => task.status !== 'Done')
      .sort((a, b) => computePriorityWeight(b.priority) - computePriorityWeight(a.priority) ||
        (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || b.revenue - a.revenue);
  }, [data]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const tasks = (data?.workspace.tasks ?? []).filter(task =>
      (status === 'all' || task.status === status) &&
      (priority === 'all' || task.priority === priority) &&
      (!query || task.title.toLowerCase().includes(query) || task.notes?.toLowerCase().includes(query)),
    );
    return sort === 'value'
      ? sortTasksStable(tasks.map(withDerived))
      : tasks.sort((a, b) => computePriorityWeight(b.priority) - computePriorityWeight(a.priority) ||
        (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || a.title.localeCompare(b.title));
  }, [data, priority, search, sort, status]);

  const clearFilters = () => {
    setSearch('');
    setStatus('all');
    setPriority('all');
  };

  const add = (next: Status = 'Todo') => {
    clearError();
    setInitialStatus(next);
    setDraft(null);
  };
  const edit = (task: Task) => {
    clearError();
    setDraft(task);
  };
  const closeEditor = () => {
    setDraft(undefined);
    clearError();
  };
  const save = async (task: TaskInput) => {
    const result = await transact(draft ? { type: 'update', id: draft.id, task } : { type: 'create', task });
    if (result) {
      setDraft(undefined);
      setNotice({ message: draft ? 'Task updated' : 'Task created' });
    }
  };
  const remove = async (task: Task) => {
    const result = await transact({ type: 'delete', id: task.id });
    if (result) {
      setDraft(undefined);
      setNotice({ message: 'Task deleted', undo: result.workspace.deleted?.activityId });
    }
  };
  const move = async (id: string, next: Status) => {
    const result = await transact({ type: 'move', id, status: next });
    if (result) setNotice({ message: `Moved to ${statusLabel[next].toLowerCase()}` });
    return result;
  };
  const undo = async (activityId: string) => {
    const result = await transact({ type: 'undo', activityId });
    if (result) setNotice({ message: 'Task restored' });
  };
  const reset = async () => {
    const result = await transact({ type: 'reset' });
    setResetOpen(false);
    if (result) {
      clearFilters();
      setNotice({ message: 'Demo workspace reset' });
      goTo('overview');
    }
  };

  const currentLabel = navigation.find(item => item.view === view)?.label ?? 'Overview';

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">Skip to dashboard</a>
      <aside className="sidebar">
        <button className="brand" onClick={() => goTo('overview')} aria-label="TaskGlitch overview">
          <span className="brand-icon"><Zap size={22} strokeWidth={2.75} aria-hidden="true" /></span>
          <span>Task<span>Glitch</span></span>
        </button>
        <nav className="navigation" aria-label="Workspace views">
          {navigation.map(({ view: key, label, Icon }) => (
            <button className={view === key ? 'active' : ''} key={key} onClick={() => goTo(key)} aria-current={view === key ? 'page' : undefined}>
              <Icon size={19} aria-hidden="true" /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {data && (
            <>
              <div className="workspace-status">
                <span className="live-dot" aria-hidden="true" />
                <div><strong>Demo workspace</strong><small>{data.storage === 'sqlite' ? 'Saved to SQLite' : 'Saved in this browser'}</small></div>
              </div>
              <button className="text-button reset-link" onClick={() => setResetOpen(true)} disabled={pending}>
                <RotateCcw size={15} aria-hidden="true" /> Reset demo
              </button>
            </>
          )}
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><strong>{currentLabel}</strong></div>
          <div className="topbar-actions">
            <button className="button search-trigger" onClick={focusSearch} disabled={!data} aria-label="Search tasks" aria-keyshortcuts="Control+K Meta+K">
              <Search size={17} aria-hidden="true" /> <span>Search tasks</span><kbd>Ctrl K</kbd>
            </button>
            <button className="button primary" disabled={!data || pending} onClick={() => add()}>
              <Plus size={18} aria-hidden="true" /> New task
            </button>
          </div>
        </header>

        <main className="main-content" id="main" tabIndex={-1}>
          {error && draft === undefined && (
            <div className="error-banner" role="alert">
              <CircleAlert size={19} aria-hidden="true" /><span>{error}</span>
              {!data && <button className="button secondary" onClick={() => void transact({ type: 'load' })}>Retry</button>}
              {data && <button className="icon-button" onClick={clearError} aria-label="Dismiss error"><X size={18} aria-hidden="true" /></button>}
            </div>
          )}
          {!data && !error && <div className="loading-workspace" role="status"><LoaderCircle size={20} aria-hidden="true" /> Loading workspace</div>}

          {data && view === 'overview' && (
            <>
              <OverviewHero insights={data.insights} focus={queue[0]} onBoard={() => goTo('tasks')} onEdit={edit} />
              <SummaryCards insights={data.insights} />
              <div className="analytics-grid">
                <RevenueTrend insights={data.insights} />
                <StatusBreakdown insights={data.insights} />
              </div>
              <RecentTasks tasks={queue.slice(0, 4)} onEdit={edit} onBoard={() => goTo('tasks')} />
            </>
          )}

          {data && view === 'tasks' && (
            <>
              <div className="page-heading">
                <div><h1>Task board</h1><p>{data.workspace.tasks.length} tasks in this workspace</p></div>
                <button className="button secondary" onClick={() => downloadCSV('taskglitch-tasks.csv', toCSV(filtered))}><ArrowDownToLine size={17} aria-hidden="true" /> Export CSV</button>
              </div>
              <div className="task-toolbar">
                <label className="filter-search">
                  <Search size={17} aria-hidden="true" />
                  <input ref={searchInput} type="search" aria-label="Filter tasks by name or notes" placeholder="Find a task…" value={search} onChange={event => setSearch(event.target.value)} />
                </label>
                <select aria-label="Filter by status" value={status} onChange={event => setStatus(event.target.value as Status | 'all')}>
                  <option value="all">All statuses</option>
                  {STATUSES.map(item => <option key={item} value={item}>{statusLabel[item]}</option>)}
                </select>
                <select aria-label="Filter by priority" value={priority} onChange={event => setPriority(event.target.value as Priority | 'all')}>
                  <option value="all">All priorities</option>
                  {PRIORITIES.map(item => <option key={item}>{item}</option>)}
                </select>
                <select aria-label="Sort tasks" value={sort} onChange={event => setSort(event.target.value as typeof sort)}>
                  <option value="priority">By priority</option>
                  <option value="value">By revenue/hour</option>
                </select>
                <div className="view-switch" role="group" aria-label="Task view">
                  <button aria-pressed={taskView === 'board'} onClick={() => setTaskView('board')}><Columns3 size={16} aria-hidden="true" /> Board</button>
                  <button aria-pressed={taskView === 'list'} onClick={() => setTaskView('list')}><List size={17} aria-hidden="true" /> List</button>
                </div>
              </div>
              {taskView === 'board'
                ? <TaskBoard tasks={filtered} statuses={status === 'all' ? STATUSES : [status]} pending={pending} onEdit={edit} onAdd={add} onMove={move} />
                : <TaskList tasks={filtered} pending={pending} onEdit={edit} onMove={move} />}
            </>
          )}

          {data && view === 'insights' && (
            <>
              <div className="page-heading"><div><h1>Pipeline insights</h1><p>Revenue, workload, and time to completion</p></div></div>
              <SummaryCards insights={data.insights} />
              <div className="analytics-grid"><RevenueTrend insights={data.insights} /><StatusBreakdown insights={data.insights} /></div>
              <PriorityInsights insights={data.insights} />
              <RevenueForecast insights={data.insights} />
            </>
          )}

          {data && view === 'activity' && (
            <>
              <div className="page-heading"><div><h1>Activity</h1><p>Recent changes to this workspace</p></div></div>
              <ActivityView entries={data.workspace.activity} />
            </>
          )}
        </main>

        {data && (
          <footer className="mobile-footer">
            <span>{data.storage === 'sqlite' ? 'Saved to SQLite' : 'Saved in this browser'}</span>
            <button className="text-button" disabled={pending} onClick={() => setResetOpen(true)}><RotateCcw size={14} aria-hidden="true" /> Reset demo</button>
          </footer>
        )}
      </div>

      {draft !== undefined && (
        <TaskEditor key={draft?.id ?? 'new'} task={draft} initialStatus={initialStatus} pending={pending} error={error}
          onClose={closeEditor} onSave={fields => void save(fields)} onDelete={task => void remove(task)} />
      )}
      {resetOpen && <ResetDialog pending={pending} onCancel={() => setResetOpen(false)} onConfirm={() => void reset()} />}
      {notice && (
        <div className="toast" role="status">
          <Check size={18} aria-hidden="true" /><span>{notice.message}</span>
          {notice.undo && <button className="text-button" disabled={pending} onClick={() => void undo(notice.undo!)}><ArrowLeft size={15} aria-hidden="true" /> Undo</button>}
          <button className="icon-button" aria-label="Dismiss notification" onClick={() => setNotice(null)}><X size={16} aria-hidden="true" /></button>
        </div>
      )}
    </div>
  );
}
