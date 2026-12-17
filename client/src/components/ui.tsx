import React from 'react';
import { Loader2, Inbox, X, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { useStore } from '../store';

export function Spinner({ label }: { label?: string }) {
  return <div className="flex items-center justify-center gap-3 py-10 text-slate-400">
    <Loader2 className="w-5 h-5 spin text-brand" /> {label || '处理中...'}
  </div>;
}

export function EmptyState({ icon, title, desc, action }: { icon?: React.ReactNode; title: string; desc?: string; action?: React.ReactNode }) {
  return <div className="flex flex-col items-center justify-center py-16 text-center">
    <div className="w-16 h-16 rounded-2xl bg-panel2 border border-line flex items-center justify-center mb-4 text-slate-500">
      {icon || <Inbox className="w-8 h-8" />}
    </div>
    <div className="text-slate-200 font-medium mb-1">{title}</div>
    {desc && <div className="text-sm text-slate-500 max-w-md">{desc}</div>}
    {action && <div className="mt-5">{action}</div>}
  </div>;
}

export function Modal({ open, onClose, title, children, width = 'max-w-2xl' }: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode; width?: string;
}) {
  if (!open) return null;
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onMouseDown={onClose}>
    <div className={`w-full ${width} bg-panel border border-line rounded-2xl shadow-2xl max-h-[90vh] flex flex-col fade-in`} onMouseDown={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between px-6 py-4 border-b border-line">
        <h3 className="font-semibold text-slate-100">{title}</h3>
        <button onClick={onClose} className="text-slate-500 hover:text-slate-200"><X className="w-5 h-5" /></button>
      </div>
      <div className="p-6 overflow-y-auto">{children}</div>
    </div>
  </div>;
}

export function ConfirmDialog({ open, onClose, onConfirm, title, message }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; message: string;
}) {
  return <Modal open={open} onClose={onClose} title={title} width="max-w-md">
    <p className="text-sm text-slate-300 mb-6">{message}</p>
    <div className="flex justify-end gap-3">
      <button className="btn-ghost" onClick={onClose}>取消</button>
      <button className="btn-danger" onClick={() => { onConfirm(); onClose(); }}>确认删除</button>
    </div>
  </Modal>;
}

export function ToastHost() {
  const { toasts, dismiss } = useStore();
  const Icon = { success: CheckCircle2, error: AlertTriangle, info: Info };
  const color = { success: 'text-emerald-400 border-emerald-500/30', error: 'text-red-400 border-red-500/30', info: 'text-cyan border-cyan/30' };
  return <div className="fixed bottom-6 right-6 z-[60] flex flex-col gap-2 w-[340px]">
    {toasts.map((t) => {
      const I = Icon[t.type];
      return <div key={t.id} className={`card px-4 py-3 flex items-start gap-3 fade-in border ${color[t.type]}`}>
        <I className="w-5 h-5 mt-0.5 flex-shrink-0" />
        <span className="text-sm text-slate-200 flex-1">{t.msg}</span>
        <button onClick={() => dismiss(t.id)} className="text-slate-500 hover:text-slate-200"><X className="w-4 h-4" /></button>
      </div>;
    })}
  </div>;
}

export function PageHeader({ title, desc, actions }: { title: string; desc?: string; actions?: React.ReactNode }) {
  return <div className="flex items-start justify-between gap-4 mb-6">
    <div>
      <h1 className="text-2xl font-bold text-slate-50">{title}</h1>
      {desc && <p className="text-sm text-slate-500 mt-1">{desc}</p>}
    </div>
    {actions && <div className="flex gap-2 flex-shrink-0">{actions}</div>}
  </div>;
}

export function Badge({ children, color = 'brand' }: { children: React.ReactNode; color?: 'brand' | 'green' | 'red' | 'yellow' | 'gray' | 'cyan' }) {
  const c = {
    brand: 'bg-brand/15 text-brand border-brand/30',
    green: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    red: 'bg-red-500/15 text-red-400 border-red-500/30',
    yellow: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    gray: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
    cyan: 'bg-cyan/15 text-cyan border-cyan/30',
  }[color];
  return <span className={`tag border ${c}`}>{children}</span>;
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return <div className="mb-4">
    <label className="label">{label}</label>
    {children}
    {hint && <div className="text-xs text-slate-600 mt-1">{hint}</div>}
  </div>;
}
