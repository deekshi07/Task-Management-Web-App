import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { Workspace } from '../src/workspace.js';
import type { WorkspaceStore } from './workspace.js';

let connection: DatabaseSync | undefined;

export const storeWorkspace: WorkspaceStore = (id, change) => {
  if (!connection) {
    const directory = resolve(process.env.TASKGLITCH_DATA_DIR ?? '.taskglitch');
    mkdirSync(directory, { recursive: true });
    connection = new DatabaseSync(resolve(directory, 'workspaces.sqlite'));
    connection.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 3000;
      CREATE TABLE IF NOT EXISTS workspaces (id TEXT PRIMARY KEY, snapshot TEXT NOT NULL);
    `);
  }

  const database = connection;
  database.exec('BEGIN IMMEDIATE');
  try {
    const row = database.prepare('SELECT snapshot FROM workspaces WHERE id = ?').get(id);
    const current = row ? JSON.parse(row.snapshot as string) as Workspace : undefined;
    const next = change(current);
    if (next !== current) {
      database.prepare(`
        INSERT INTO workspaces (id, snapshot) VALUES (?, ?)
        ON CONFLICT (id) DO UPDATE SET snapshot = excluded.snapshot
      `).run(id, JSON.stringify(next));
    }
    database.exec('COMMIT');
    return next;
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
};
