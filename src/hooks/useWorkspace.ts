import { useCallback, useEffect, useRef, useState } from 'react';
import type { Workspace, WorkspaceAction, WorkspaceResponse } from '../workspace';

const ID_KEY = 'taskglitch.workspace.id';
const DATA_KEY = 'taskglitch.workspace.data.';
let sessionId: string | undefined;
const session = new Map<string, string>();

function read(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? session.get(key) ?? null;
  } catch {
    return session.get(key) ?? null;
  }
}

function write(key: string, value: string) {
  session.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // A restricted browser can still use the workspace in this tab.
  }
}

function getWorkspaceId(): string {
  const saved = read(ID_KEY);
  if (saved && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(saved)) return saved;
  sessionId ??= crypto.randomUUID();
  write(ID_KEY, sessionId);
  return sessionId;
}

function browserSnapshot(id: string): Workspace | undefined {
  const data = read(DATA_KEY + id);
  if (!data) return;
  try {
    return JSON.parse(data) as Workspace;
  } catch {
    return undefined;
  }
}

async function send(id: string, revision: number | undefined, action: WorkspaceAction, signal?: AbortSignal) {
  const snapshot = browserSnapshot(id);
  const response = await fetch('/api/workspace', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, snapshot, revision: revision ?? snapshot?.revision, action }),
    signal,
  });

  const data = await response.json() as WorkspaceResponse & { error?: string; current?: WorkspaceResponse };
  const saved = response.ok ? data : data.current;
  if (saved?.storage === 'browser') write(DATA_KEY + id, JSON.stringify(saved.workspace));

  return { saved, error: response.ok ? undefined : (data.error ?? 'The workspace could not be saved.') };
}

export function useWorkspace() {
  const [data, setData] = useState<WorkspaceResponse | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saving = useRef(false);
  const current = useRef<WorkspaceResponse | null>(null);

  const accept = useCallback((response: WorkspaceResponse) => {
    current.current = response;
    setData(response);
  }, []);

  const transact = useCallback(async (action: WorkspaceAction, signal?: AbortSignal) => {
    if (saving.current && action.type !== 'load') return null;
    if (signal?.aborted) return null;
    const id = getWorkspaceId();
    const mutates = action.type !== 'load';
    if (mutates) {
      saving.current = true;
      setPending(true);
    }
    setError(null);

    const request = async () => {
      const revision = current.current?.workspace.revision;
      const result = await send(id, revision, action, signal);
      if (!signal?.aborted) {
        if (result.saved) accept(result.saved);
        setError(result.error ?? null);
      }
      return result.error ? null : (result.saved ?? null);
    };

    try {
      return mutates && navigator.locks
        ? await navigator.locks.request(DATA_KEY + id, request)
        : await request();
    } catch {
      if (!signal?.aborted) setError('Could not reach the workspace API. Please try again.');
      return null;
    } finally {
      if (mutates) {
        saving.current = false;
        setPending(false);
      }
    }
  }, [accept]);

  useEffect(() => {
    const controller = new AbortController();
    void transact({ type: 'load' }, controller.signal);
    const sync = (event: StorageEvent) => {
      if (event.key === DATA_KEY + getWorkspaceId() && !saving.current) {
        void transact({ type: 'load' }, controller.signal);
      }
    };
    window.addEventListener('storage', sync);
    return () => {
      controller.abort();
      window.removeEventListener('storage', sync);
    };
  }, [transact]);

  return { data, pending, error, clearError: () => setError(null), transact };
}
