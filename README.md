# TaskGlitch

TaskGlitch is an interactive sales workspace with a task board, revenue insights, and a task activity history. Try it with sample data on [the public demo](https://task-management-web-app-doea.vercel.app/).

## Run locally

Use Node.js 22 and npm.

```bash
npm ci
npm run dev
```

Vite serves the UI and the workspace API. Local workspace data is stored in `.taskglitch/workspaces.sqlite`. Set `TASKGLITCH_DATA_DIR` to use another directory. The "Reset demo" action restores the original sample tasks for the current workspace.

```bash
npm run type-check
npm test
npm run build
npm run preview
```

## Workspace behavior

- Switch between a drag-and-drop board and a sortable list. Each task also has a status menu that works with a keyboard or touch.
- Create, edit, move, and delete tasks. A deleted task can be restored from the confirmation toast.
- Filter by name, notes, priority, or status and export the filtered tasks as CSV.
- The API validates writes, tracks task changes and completion dates, calculates workspace analytics, and detects stale revisions. SQLite wraps each read-modify-write operation in a transaction.
- The Vercel demo runs the same API rules in a serverless function. Each visitor's snapshot is stored in that browser, so the demo needs no database credentials. The demo workspace does not sync across devices or users.

The frontend uses React, TypeScript, and Vite. The backend uses Node.js and the built-in SQLite module locally. The API endpoint is `POST /api/workspace`.
