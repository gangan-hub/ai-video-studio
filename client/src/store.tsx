import React, { createContext, useContext, useState, useCallback } from 'react';
import type { Project } from './api';

interface Toast { id: number; type: 'success' | 'error' | 'info'; msg: string; }

interface Store {
  project: Project | null;
  setProject: (p: Project | null) => void;
  toast: (msg: string, type?: Toast['type']) => void;
  toasts: Toast[];
  dismiss: (id: number) => void;
}

const Ctx = createContext<Store>(null as any);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [project, setProject] = useState<Project | null>(() => {
    try { return JSON.parse(localStorage.getItem('avs-project') || 'null'); } catch { return null; }
  });
  const [toasts, setToasts] = useState<Toast[]>([]);

  const setProjectSafe = useCallback((p: Project | null) => {
    setProject(p);
    if (p) localStorage.setItem('avs-project', JSON.stringify(p));
    else localStorage.removeItem('avs-project');
  }, []);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback((msg: string, type: Toast['type'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, type, msg }]);
    setTimeout(() => dismiss(id), 4000);
  }, [dismiss]);

  return <Ctx.Provider value={{ project, setProject: setProjectSafe, toast, toasts, dismiss }}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);
