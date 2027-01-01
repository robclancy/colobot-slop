/**
 * Singleton loader for the Pyodide WebAssembly Python runtime.
 * Loads Pyodide from the CDN script tag in index.html (or injects it if missing)
 * and broadcasts status transitions to UI subscribers.
 */

export type PyodideStatus = 'loading' | 'ready' | 'error';

export interface PyProxy {
  toJs(options?: {
    dict_converter?: (entries: Iterable<[unknown, unknown]>) => unknown;
  }): unknown;
  destroy(): void;
  [key: string]: unknown;
}

export interface PyodideInterface {
  runPython(code: string, options?: { globals?: PyProxy }): unknown;
  runPythonAsync(code: string, options?: { globals?: PyProxy }): Promise<unknown>;
  globals: PyProxy;
  toPy(obj: unknown): PyProxy;
  isPyProxy?(obj: unknown): obj is PyProxy;
}

declare global {
  interface Window {
    loadPyodide?: (config: { indexURL: string }) => Promise<PyodideInterface>;
  }
}

export const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
export const PYODIDE_SCRIPT_URL = `${PYODIDE_INDEX_URL}pyodide.js`;

type StatusListener = (status: PyodideStatus, error?: string) => void;

let currentStatus: PyodideStatus = 'loading';
let currentError: string | undefined;
let pyodideInstance: PyodideInterface | null = null;
let loadPromise: Promise<PyodideInterface> | null = null;
const listeners = new Set<StatusListener>();

function setStatus(status: PyodideStatus, error?: string): void {
  currentStatus = status;
  currentError = error;
  for (const listener of listeners) {
    try {
      listener(status, error);
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function getPyodideStatus(): PyodideStatus {
  return currentStatus;
}

export function getPyodideError(): string | undefined {
  return currentError;
}

export function onPyodideStatusChange(cb: StatusListener): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function waitForLoadPyodideFn(timeoutMs = 20000): Promise<NonNullable<Window['loadPyodide']>> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Pyodide requires a browser environment.'));
  }

  if (typeof window.loadPyodide === 'function') {
    return Promise.resolve(window.loadPyodide);
  }

  // Check if a pyodide.js script tag is already present in the DOM
  let scriptEl = Array.from(document.querySelectorAll('script')).find((s) =>
    s.src.includes('pyodide.js')
  );

  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.src = PYODIDE_SCRIPT_URL;
    scriptEl.async = true;
    document.head.appendChild(scriptEl);
  }

  return new Promise((resolve, reject) => {
    const startTime = Date.now();
    let settled = false;

    const cleanup = () => {
      clearInterval(pollTimer);
      scriptEl?.removeEventListener('error', onScriptError);
    };

    const onScriptError = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`Failed to load Pyodide script from ${PYODIDE_SCRIPT_URL}`));
    };

    scriptEl.addEventListener('error', onScriptError, { once: true });

    const pollTimer = window.setInterval(() => {
      if (settled) return;
      if (typeof window.loadPyodide === 'function') {
        settled = true;
        cleanup();
        resolve(window.loadPyodide);
        return;
      }
      if (Date.now() - startTime >= timeoutMs) {
        settled = true;
        cleanup();
        reject(new Error('Timed out waiting for Pyodide loader script to initialize.'));
      }
    }, 50);
  });
}

export function loadPyodideRuntime(): Promise<PyodideInterface> {
  if (pyodideInstance) {
    return Promise.resolve(pyodideInstance);
  }

  if (loadPromise) {
    return loadPromise;
  }

  setStatus('loading');

  loadPromise = (async () => {
    try {
      const loadFn = await waitForLoadPyodideFn();
      const instance = await loadFn({ indexURL: PYODIDE_INDEX_URL });
      pyodideInstance = instance;
      setStatus('ready');
      return instance;
    } catch (err) {
      loadPromise = null;
      const msg = err instanceof Error ? err.message : String(err);
      setStatus('error', msg);
      throw err;
    }
  })();

  return loadPromise;
}
