import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Film, ScrollText, Image as ImageIcon, Video, Scissors, Mic2,
  FolderOpen, Receipt, Settings as SettingsIcon, ChevronDown, Sparkles, Cloud, CloudOff, Menu, X,
} from 'lucide-react';
import { endpoints, type Project } from '../api';
import { useStore } from '../store';
import { ToastHost } from './ui';

const nav = [
  { to: '/', label: '工作台', icon: LayoutDashboard, group: '创作' },
  { to: '/script', label: '剧本工坊', icon: ScrollText, group: '创作' },
  { to: '/storyboard', label: '分镜生图', icon: ImageIcon, group: '创作' },
  { to: '/video', label: '视频生成', icon: Video, group: '创作' },
  { to: '/editor', label: '视频剪辑', icon: Scissors, group: '创作' },
  { to: '/dubbing', label: 'AI 配音', icon: Mic2, group: '创作' },
  { to: '/assets', label: '素材库', icon: FolderOpen, group: '资源' },
  { to: '/preview', label: '成片预览', icon: Film, group: '资源' },
  { to: '/billing', label: '扣费记录', icon: Receipt, group: '系统' },
  { to: '/settings', label: '模型配置', icon: SettingsIcon, group: '系统' },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const { project, setProject, toast } = useStore();
  const [projects, setProjects] = useState<Project[]>([]);
  const [projOpen, setProjOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [online, setOnline] = useState(true);
  const loc = useLocation();
  const navigate = useNavigate();

  useEffect(() => { loadProjects(); checkHealth(); }, []);
  useEffect(() => { setMobileOpen(false); }, [loc.pathname]);

  const loadProjects = () => endpoints.projects.list().then(setProjects).catch(() => {});
  const checkHealth = () => {
    fetch('/health').then((r) => r.ok).then(setOnline).catch(() => setOnline(false));
  };

  const switchProject = (p: Project | null) => {
    setProject(p); setProjOpen(false);
    toast(p ? `已切换到「${p.name}」` : '已取消项目选择', 'info');
  };

  const groups = ['创作', '资源', '系统'];

  return <div className="h-screen flex bg-ink overflow-hidden">
    {/* 侧边栏 */}
    <aside className={`${mobileOpen ? 'block' : 'hidden'} md:flex w-[230px] flex-shrink-0 bg-panel border-r border-line flex-col z-40 absolute md:relative h-full`}>
      <div className="h-16 flex items-center gap-2.5 px-5 border-b border-line">
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand to-cyan flex items-center justify-center">
          <Sparkles className="w-5 h-5 text-white" />
        </div>
        <div>
          <div className="font-bold text-slate-50 tracking-wide">AI 视频工坊</div>
          <div className="text-[10px] text-slate-600">AI Video Studio</div>
        </div>
        <button className="md:hidden ml-auto text-slate-400" onClick={() => setMobileOpen(false)}><X className="w-5 h-5" /></button>
      </div>

      {/* 项目切换 */}
      <div className="p-3 relative">
        <button onClick={() => setProjOpen(!projOpen)} className="w-full flex items-center justify-between bg-panel2 border border-line rounded-lg px-3 py-2.5 text-sm hover:border-brand/50 transition">
          <span className="flex items-center gap-2 truncate">
            <Film className="w-4 h-4 text-brand flex-shrink-0" />
            <span className="truncate text-slate-200">{project ? project.name : '选择项目'}</span>
          </span>
          <ChevronDown className={`w-4 h-4 text-slate-500 transition ${projOpen ? 'rotate-180' : ''}`} />
        </button>
        {projOpen && <div className="absolute left-3 right-3 top-full mt-1 bg-panel2 border border-line rounded-lg shadow-xl z-50 max-h-64 overflow-y-auto p-1">
          <button className="w-full text-left px-3 py-2 text-sm rounded hover:bg-line/60 text-slate-400" onClick={() => switchProject(null)}>不选择项目</button>
          {projects.map((p) => <button key={p.id} className={`w-full text-left px-3 py-2 text-sm rounded hover:bg-line/60 truncate ${project?.id === p.id ? 'text-brand' : 'text-slate-200'}`} onClick={() => switchProject(p)}>{p.name}</button>)}
          <div className="border-t border-line mt-1 pt-1">
            <button className="w-full text-left px-3 py-2 text-sm rounded hover:bg-line/60 text-cyan flex items-center gap-2" onClick={() => { setProjOpen(false); navigate('/'); }}>
              <span>＋ 管理项目</span>
            </button>
          </div>
        </div>}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        {groups.map((g) => <div key={g} className="mb-5">
          <div className="text-[10px] uppercase tracking-widest text-slate-600 px-3 mb-2">{g}</div>
          <div className="space-y-0.5">
            {nav.filter((n) => n.group === g).map((n) => {
              const I = n.icon;
              return <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition ${isActive ? 'bg-brand/15 text-brand font-medium' : 'text-slate-400 hover:bg-panel2 hover:text-slate-200'}`}>
                <I className="w-[18px] h-[18px]" />{n.label}
              </NavLink>;
            })}
          </div>
        </div>)}
      </nav>

      <div className="p-3 border-t border-line">
        <div className={`flex items-center gap-2 text-xs px-2 py-1.5 ${online ? 'text-emerald-400' : 'text-red-400'}`}>
          {online ? <Cloud className="w-4 h-4" /> : <CloudOff className="w-4 h-4" />}
          {online ? '服务已连接' : '服务离线'}
        </div>
      </div>
    </aside>

    {/* 主区 */}
    <div className="flex-1 flex flex-col min-w-0">
      <header className="h-14 border-b border-line flex items-center px-5 gap-3 bg-ink/80 backdrop-blur flex-shrink-0">
        <button className="md:hidden text-slate-300" onClick={() => setMobileOpen(true)}><Menu className="w-5 h-5" /></button>
        <div className="text-sm text-slate-500">
          {project ? <>当前项目 <span className="text-slate-200">{project.name}</span></> : 'AI 视频创作全流程工作流'}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-600 bg-panel2 border border-line rounded-full px-3 py-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> 本地运行
          </div>
        </div>
      </header>
      <main className="flex-1 overflow-y-auto p-5 md:p-7">{children}</main>
    </div>
    <ToastHost />
  </div>;
}
