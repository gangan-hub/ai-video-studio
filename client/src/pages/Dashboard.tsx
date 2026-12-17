import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Film, ScrollText, Image as ImageIcon, Video, FolderOpen, Trash2, Sparkles, ArrowRight, Receipt } from 'lucide-react';
import { endpoints, type Project, type Script, type Billing } from '../api';
import { useStore } from '../store';
import { Modal, Field, ConfirmDialog, Badge } from '../components/ui';

export default function Dashboard() {
  const { setProject, toast } = useStore();
  const nav = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [billing, setBilling] = useState<Billing[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [delId, setDelId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    Promise.all([endpoints.projects.list(), endpoints.scripts.list(), endpoints.billing.list()])
      .then(([p, s, b]) => { setProjects(p); setScripts(s); setBilling(b); })
      .catch((e) => toast(e.message, 'error'))
      .finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (!newName.trim()) return toast('请输入项目名称', 'error');
    try {
      const p = await endpoints.projects.create({ name: newName, description: newDesc });
      toast('项目已创建', 'success');
      setShowNew(false); setNewName(''); setNewDesc('');
      load();
      setProject(p);
      nav('/script');
    } catch (e: any) { toast(e.message, 'error'); }
  };

  const remove = async (id: string) => {
    try { await endpoints.projects.delete(id); toast('项目已删除', 'success'); load(); }
    catch (e: any) { toast(e.message, 'error'); }
  };

  const openProject = (p: Project) => { setProject(p); nav('/script'); };

  const flow = [
    { label: '剧本工坊', desc: 'AI 创作 / 小说改编', icon: ScrollText, to: '/script', color: 'from-violet-500 to-purple-600' },
    { label: '分镜生图', desc: '镜头画面生成', icon: ImageIcon, to: '/storyboard', color: 'from-cyan-500 to-blue-600' },
    { label: '视频生成', desc: '图生视频 / 文生视频', icon: Video, to: '/video', color: 'from-pink-500 to-rose-600' },
    { label: '剪辑配音', desc: '剪辑 / 配音 / 成片', icon: Film, to: '/editor', color: 'from-amber-500 to-orange-600' },
  ];

  const totalCost = billing.reduce((s, b) => s + (b.cost || 0), 0);

  return <div className="fade-in">
    {/* Hero */}
    <div className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-panel via-panel to-panel2 p-7 mb-7">
      <div className="absolute -top-20 -right-20 w-72 h-72 bg-brand/20 rounded-full blur-3xl" />
      <div className="relative">
        <div className="inline-flex items-center gap-2 text-xs text-brand bg-brand/10 border border-brand/30 rounded-full px-3 py-1 mb-4">
          <Sparkles className="w-3.5 h-3.5" /> 全流程 AI 视频创作
        </div>
        <h1 className="text-3xl font-bold text-slate-50 mb-2">从一句话创意，到一部完整影片</h1>
        <p className="text-slate-400 max-w-2xl">剧本文案 → 分镜画面 → AI 视频 → 智能剪辑 → AI 配音 → 成片预览，一站式工作流。接入你自己的大模型密钥，全流程真实可跑。</p>
        <div className="flex gap-3 mt-5">
          <button className="btn-primary" onClick={() => setShowNew(true)}><Plus className="w-4 h-4" /> 新建项目</button>
          <button className="btn-ghost" onClick={() => nav('/settings')}>配置模型 <ArrowRight className="w-4 h-4" /></button>
        </div>
      </div>
    </div>

    {/* 统计 */}
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-7">
      {[
        { label: '项目', value: projects.length, icon: FolderOpen, color: 'text-brand' },
        { label: '剧本', value: scripts.length, icon: ScrollText, color: 'text-cyan' },
        { label: '镜头总数', value: scripts.reduce((s, x) => s + x.shots.length, 0), icon: Video, color: 'text-pink' },
        { label: '累计费用', value: `¥${totalCost.toFixed(2)}`, icon: Receipt, color: 'text-amber-400' },
      ].map((s) => { const I = s.icon; return <div key={s.label} className="card p-4 flex items-center gap-4">
        <div className="w-11 h-11 rounded-xl bg-panel2 flex items-center justify-center"><I className={`w-5 h-5 ${s.color}`} /></div>
        <div><div className="text-2xl font-bold text-slate-50">{s.value}</div><div className="text-xs text-slate-500">{s.label}</div></div>
      </div>; })}
    </div>

    {/* 工作流 */}
    <div className="mb-7">
      <h2 className="section-title mb-4">创作流程</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {flow.map((f, i) => { const I = f.icon; return <button key={f.label} onClick={() => nav(f.to)} className="card p-5 text-left hover:border-brand/50 transition group">
          <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${f.color} flex items-center justify-center mb-4`}><I className="w-5 h-5 text-white" /></div>
          <div className="flex items-center gap-2"><span className="font-semibold text-slate-100">{f.label}</span><span className="text-[10px] text-slate-600">STEP {i + 1}</span></div>
          <div className="text-xs text-slate-500 mt-1">{f.desc}</div>
        </button>; })}
      </div>
    </div>

    {/* 项目列表 */}
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="section-title">我的项目</h2>
        <button className="btn-ghost text-sm" onClick={() => setShowNew(true)}><Plus className="w-4 h-4" /> 新建</button>
      </div>
      {loading ? <div className="text-slate-500 py-10 text-center">加载中...</div> : projects.length === 0 ? <div className="card p-10 text-center">
        <FolderOpen className="w-10 h-10 text-slate-600 mx-auto mb-3" />
        <div className="text-slate-300 mb-1">还没有项目</div>
        <div className="text-sm text-slate-500 mb-5">创建一个项目，开启你的 AI 视频创作</div>
        <button className="btn-primary" onClick={() => setShowNew(true)}><Plus className="w-4 h-4" /> 新建项目</button>
      </div> : <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {projects.map((p) => {
          const cnt = scripts.filter((s) => s.projectId === p.id).length;
          return <div key={p.id} className="card p-5 hover:border-brand/50 transition group">
            <div className="flex items-start justify-between">
              <button onClick={() => openProject(p)} className="flex-1 text-left">
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-brand/40 to-cyan/30 flex items-center justify-center mb-3"><Film className="w-5 h-5 text-brand" /></div>
                <div className="font-semibold text-slate-100 truncate">{p.name}</div>
                <div className="text-xs text-slate-500 mt-1 truncate">{p.description || '暂无描述'}</div>
              </button>
              <button onClick={() => setDelId(p.id)} className="text-slate-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition"><Trash2 className="w-4 h-4" /></button>
            </div>
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-line">
              <Badge color="gray">{cnt} 个剧本</Badge>
              <button onClick={() => openProject(p)} className="text-xs text-brand flex items-center gap-1">进入 <ArrowRight className="w-3 h-3" /></button>
            </div>
          </div>;
        })}
      </div>}
    </div>

    <Modal open={showNew} onClose={() => setShowNew(false)} title="新建项目" width="max-w-md">
      <Field label="项目名称"><input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="例如：都市爱情短片" autoFocus onKeyDown={(e) => e.key === 'Enter' && create()} /></Field>
      <Field label="项目描述（选填）"><textarea className="input" rows={3} value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="简单描述这个项目..." /></Field>
      <div className="flex justify-end gap-3 mt-6">
        <button className="btn-ghost" onClick={() => setShowNew(false)}>取消</button>
        <button className="btn-primary" onClick={create}>创建项目</button>
      </div>
    </Modal>

    <ConfirmDialog open={!!delId} onClose={() => setDelId(null)} title="删除项目" message="删除项目会同时删除其下所有剧本、素材和语音，此操作不可恢复。确认继续？" onConfirm={() => delId && remove(delId)} />
  </div>;
}
