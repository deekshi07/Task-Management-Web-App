import { Activity, ArrowDownRight, ArrowUpRight, CircleCheck, Clock3, Layers3, MoveRight, TrendingUp, Zap } from 'lucide-react';
import type { Task } from '../types';
import { STATUSES, type Insights } from '../workspace';
import { money, shortDate, shortMoney, statusClass, statusLabel } from '../utils/format';

export function OverviewHero({ insights, focus, onBoard, onEdit }: {
  insights: Insights;
  focus?: Task;
  onBoard: () => void;
  onEdit: (task: Task) => void;
}) {
  const active = insights.counts.Todo + insights.counts['In Progress'];
  return (
    <section className="overview-hero" aria-labelledby="overview-title">
      <div className="hero-copy">
        <div className="hero-label"><Zap size={14} aria-hidden="true" /> Sales workspace</div>
        <h1 id="overview-title">Pipeline overview</h1>
        <p>{active ? `You have ${active} open ${active === 1 ? 'task' : 'tasks'} worth ${money(insights.pipeline)} in potential revenue.` : 'Your pipeline is clear. Add a task to track your next opportunity.'}</p>
        <button className="hero-button" onClick={onBoard}>
          Open task board <ArrowDownRight size={16} aria-hidden="true" />
        </button>
      </div>
      {focus && (
        <button className="hero-focus" onClick={() => onEdit(focus)}>
          <span className="focus-icon"><TrendingUp size={18} aria-hidden="true" /></span>
          <span className="focus-text">
            <span className="focus-label">Up next</span>
            <strong>{focus.title}</strong>
            <span>{focus.dueDate ? `Due ${shortDate(focus.dueDate)}` : statusLabel[focus.status]} <span aria-hidden="true">·</span> {money(focus.revenue)}</span>
          </span>
          <ArrowUpRight className="focus-arrow" size={17} aria-hidden="true" />
        </button>
      )}
    </section>
  );
}

export function SummaryCards({ insights }: { insights: Insights }) {
  const cards = [
    { label: 'Booked revenue', value: money(insights.booked), foot: 'From completed tasks', Icon: TrendingUp, color: 'violet' },
    { label: 'Open pipeline', value: money(insights.pipeline), foot: `${insights.counts.Todo + insights.counts['In Progress']} open tasks`, Icon: Layers3, color: 'blue' },
    { label: 'Completion rate', value: `${insights.completion}%`, foot: `${insights.counts.Done} tasks completed`, Icon: CircleCheck, color: 'mint' },
    { label: 'Revenue per hour', value: money(insights.revenuePerHour), foot: 'Booked revenue ÷ hours logged', Icon: Clock3, color: 'gold' },
  ];
  return (
    <section className="metric-grid" aria-label="Workspace metrics">
      {cards.map(({ label, value, foot, Icon, color }) => (
        <article className="panel metric" key={label}>
          <div className="metric-top">
            <div className={`metric-icon ${color}`}><Icon size={17} aria-hidden="true" /></div>
            <h2>{label}</h2>
          </div>
          <div className="metric-value">{value}</div>
          <p>{foot}</p>
        </article>
      ))}
    </section>
  );
}

export function RevenueTrend({ insights }: { insights: Insights }) {
  const peak = Math.max(...insights.weeks.map(week => week.revenue), 1000);
  const scale = Math.ceil(peak / 1000) * 1000;
  return (
    <section className="panel chart-panel" aria-labelledby="revenue-title">
      <div className="panel-head">
        <div>
          <h2 id="revenue-title">Revenue trend</h2>
          <p>Booked revenue by week</p>
        </div>
        <span className="chart-period">Last 7 weeks</span>
      </div>
      <div className="revenue-chart">
        <div className="chart-axis" aria-hidden="true">
          {[scale, scale * .75, scale * .5, scale * .25, 0].map(value => <span key={value}>{shortMoney(value)}</span>)}
        </div>
        <div className="chart-columns">
          {insights.weeks.map((week, index) => (
            <div className="chart-column" key={week.date}>
              <div className="chart-track">
                <span
                  tabIndex={0}
                  role="img"
                  aria-label={`Week of ${shortDate(week.date)}: ${money(week.revenue)} across ${week.completed} completed tasks`}
                  className={`chart-bar${index === insights.weeks.length - 1 ? ' current' : ''}`}
                  style={{ height: `max(3px, ${week.revenue / scale * 100}%)` }}
                >
                  <span className="chart-tooltip" aria-hidden="true">{money(week.revenue)}</span>
                </span>
              </div>
              <span className="chart-date">{shortDate(week.date)}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function StatusBreakdown({ insights }: { insights: Insights }) {
  const { counts } = insights;
  const total = counts.Todo + counts['In Progress'] + counts.Done;
  const progressAngle = total ? counts['In Progress'] / total * 360 : 0;
  const doneAngle = total ? progressAngle + counts.Done / total * 360 : 0;
  const ring = total
    ? `conic-gradient(var(--progress) 0deg ${progressAngle}deg, var(--done) ${progressAngle}deg ${doneAngle}deg, var(--todo) ${doneAngle}deg 360deg)`
    : 'var(--line)';

  return (
    <section className="panel chart-panel" aria-labelledby="status-title">
      <div className="panel-head">
        <div><h2 id="status-title">Task breakdown</h2><p>Work by current status</p></div>
        <Activity className="panel-icon" size={19} aria-hidden="true" />
      </div>
      <div className="breakdown">
        <div className="status-ring" style={{ background: ring }} aria-hidden="true">
          <div><strong>{total}</strong><span>Total tasks</span></div>
        </div>
        <ul className="status-legend">
          {STATUSES.map(status => (
            <li key={status}>
              <span className={`status-dot ${statusClass[status]}`} aria-hidden="true" />
              <span>{statusLabel[status]}</span>
              <strong>{counts[status]}</strong>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function PriorityInsights({ insights }: { insights: Insights }) {
  const peak = Math.max(1, ...insights.priority.map(item => item.revenue));
  return (
    <div className="analytics-grid">
      <section className="panel chart-panel">
        <div className="panel-head">
          <div><h2>Revenue by priority</h2><p>Booked revenue from completed work</p></div>
        </div>
        <div className="priority-bars">
          {insights.priority.map(({ priority, revenue }) => (
            <div className="priority-bar-row" key={priority}>
              <div><span>{priority}</span><strong>{money(revenue)}</strong></div>
              <div className="priority-track"><span style={{ width: `${revenue / peak * 100}%` }} /></div>
            </div>
          ))}
        </div>
      </section>
      <section className="panel chart-panel">
        <div className="panel-head">
          <div><h2>Time to completion</h2><p>Average days from creation to completion</p></div>
        </div>
        <dl className="cycle-times">
          {insights.priority.map(({ priority }) => (
            <div key={priority}><dt>{priority} priority</dt><dd>{insights.cycleTime[priority].toFixed(1)} days</dd></div>
          ))}
        </dl>
        <div className="weighted-pipeline">
          <div><span>Weighted open pipeline</span><strong>{money(insights.weightedPipeline)}</strong></div>
          <p>10% of to-do revenue plus 50% of in-progress revenue</p>
        </div>
      </section>
    </div>
  );
}

export function RevenueForecast({ insights }: { insights: Insights }) {
  return (
    <section className="panel chart-panel forecast-panel" aria-labelledby="forecast-title">
      <div className="panel-head">
        <div>
          <h2 id="forecast-title">Revenue forecast</h2>
          <p>Four-week estimate based on the six previous weeks of booked revenue</p>
        </div>
      </div>
      <dl className="forecast-grid">
        {insights.forecast.map(week => (
          <div key={week.date}><dt>Week of {shortDate(week.date)}</dt><dd>{money(week.revenue)}</dd></div>
        ))}
      </dl>
    </section>
  );
}

export function RecentTasks({ tasks, onEdit, onBoard }: { tasks: Task[]; onEdit: (task: Task) => void; onBoard: () => void }) {
  if (!tasks.length) return null;
  return (
    <section className="panel recent-panel">
      <div className="panel-head">
        <div><h2>Priority queue</h2><p>Open work ordered by priority and due date</p></div>
        <button className="text-button" onClick={onBoard}>View all <MoveRight size={16} aria-hidden="true" /></button>
      </div>
      <div className="recent-rows">
        {tasks.map(task => (
          <button className="recent-row" key={task.id} onClick={() => onEdit(task)}>
            <span className={`status-dot ${statusClass[task.status]}`} aria-hidden="true" />
            <strong>{task.title}</strong>
            <span>{task.dueDate ? shortDate(task.dueDate) : statusLabel[task.status]}</span>
            <span>{money(task.revenue)}</span>
            <ArrowUpRight size={16} aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  );
}
