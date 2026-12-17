import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Trash2, ArrowRight, Plus, Save } from 'lucide-react';
import { endpoints, type Script } from '../api';
import { useStore } from '../store';
import { ConfirmDialog, Badge } from '../components/ui';

export default function ScriptStudio() {
  const { project, toast } = useStore();
  const nav = useNavigate();
  const [scripts, setScripts] = useState<Script[]>([]);
  const [tab, setTab] = useState<'ai' | 'import'>('ai');
  const [idea, setIdea] = useState('');
  const [novel, setNovel] = useState('');
  const [style, setStyle] = useState('电影感写实风格，精致光影');
  const [sceneCount, setSceneCount] = useState(6);
  const [generating, setGenerating] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [delId, setDelId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Script | null>(null);

  const load = () => endpoints.scripts.list().then(setScripts).catch((e) => toast(e.message, 'error'));
  useEffect(() => { load(); }, []);

  const needProject = () => { if (!project) { toast('请先在左上角选择或新建项目', 'error'); return false; } return true; };

  const doGenerate = async (source: 'ai' | 'import') => {
    if (!needProject()) return;
    if (source === 'ai' && !idea.trim()) return toast('请输入剧本创意', 'error');
    if (source === 'import' && !novel.trim()) return toast('请输入小说文本', 'error');
    setGenerating(true);
    try {
      const res = source === 'ai'
        ? await endpoints.scripts.generate({ prompt: idea, style, sceneCount, projectId: project!.id })
        : await endpoints.scripts.fromNovel({ novelText: novel, style, sceneCount, projectId: project!.id });
      if (res._demo) toast('当前为演示模式，已生成示例剧本', 'info');
      const parsed = parseResult(res.raw);
      setSelected({
        id: '', projectId: project!.id, title: parsed.title || '未命名剧本', source,
        synopsis: parsed.synopsis || '', style: parsed.style || style,
        shots: (parsed.shots || []).map((s: any, i: number) => ({
          id: `tmp_${i}`, scriptId: '', index: i + 1, scene: s.scene || '', description: s.description || '',
          dialogue: s.dialogue || '', duration: Number(s.duration) || 5,
        })), createdAt: '', updatedAt: '',
      } as Script);
      setEditMode(false);
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setGenerating(false); }
  };

  const parseResult = (raw: string) => {
    try {
      let c = raw.trim();
      const f = c.match(/```(?:json)?\s*([\s\S]*?)```/i);
      if (f) c = f[1].trim();
      try { return JSON.parse(c); } catch { /* */ }
      const s = c.indexOf('{'), e = c.lastIndexOf('}');
      if (s >= 0 && e > s) return JSON.parse(c.slice(s, e + 1));
      throw new Error();
    } catch { throw new Error('AI 返回内容解析失败，请调整创意后重试'); }
  };

  const updateDraftField = (field: string, value: any) => {
    setSelected((s) => s ? { ...s, [field]: value } : s);
  };
  const updateShot = (i: number, field: string, value: any) => {
    setSelected((s) => {
      if (!s) return s;
      const shots = [...s.shots];
      shots[i] = { ...shots[i], [field]: value };
      return { ...s, shots };
    });
  };
  const addShot = () => setSelected((s) => s ? { ...s, shots: [...s.shots, { id: `tmp_${Date.now()}`, scriptId: '', index: s.shots.length + 1, scene: '', description: '', dialogue: '', duration: 5 }] } : s);
  const removeShot = (i: number) => setSelected((s) => s ? { ...s, shots: s.shots.filter((_, idx) => idx !== i).map((sh, idx) => ({ ...sh, index: idx + 1 })) } : s);

  const save = async () => {
    if (!selected) return;
    if (!selected.title.trim()) return toast('请输入剧本标题', 'error');
    if (!selected.shots.length) return toast('至少需要一个镜头', 'error');
    try {
      const saved = await endpoints.scripts.create({
        projectId: project!.id, title: selected.title, synopsis: selected.synopsis,
        style: selected.style, source: selected.source,
        shots: selected.shots.map((s) => ({ scene: s.scene, description: s.description, dialogue: s.dialogue, duration: s.duration })),
      });
      toast('剧本已保存', 'success');
      localStorage.setItem('avs-script', saved.id);
      setSelected(saved); load();
    } catch (e: any) { toast(e.message, 'error'); }
  };

  const remove = async (id: string) => {
    try { await endpoints.scripts.delete(id); if (selected?.id === id) setSelected(null); toast('剧本已删除', 'success'); load(); }
    catch (e: any) { toast(e.message, 'error'); }
  };

  const sourceTabs = [
    { key: 'ai' as const, label: 'AI 创意生成' },
    { key: 'import' as const, label: '小说导入改编' },
  ];

  return <div className="fade-in">
    <div className="flex items-start justify-between gap-4 mb-6">
      <div><h1 className="text-2xl font-bold text-slate-50">剧本工坊</h1><p className="text-sm text-slate-500 mt-1">AI 创作或导入小说，生成结构化分镜剧本</p></div>
      {selected && <button className="btn-ghost" onClick={() => setSelected(null)}>返回剧本列表</button>}
    </div>

    {!selected ? <>
      {/* 创建区 */}
      <div className="card p-5 mb-6">
        <div className="flex gap-2 mb-5 border-b border-line">
          {sourceTabs.map((t) => <button key={t.key} onClick={() => setTab(t.key)} className={`px-4 py-2.5 text-sm font-medium border-b-2 transition ${tab === t.key ? 'text-brand border-brand' : 'text-slate-500 border-transparent hover:text-slate-300'}`}>{t.label}</button>)}
        </div>
        <div className="grid md:grid-cols-3 gap-5">
          <div className="md:col-span-2">
            {tab === 'ai' ? <>
              <label className="label">剧本创意 / 故事梗概</label>
              <textarea className="input min-h-[160px] resize-y" placeholder="例如：赛博朋克城市中，一名记忆工匠发现自己的一段记忆被人篡改，于是踏上追寻真相之路..." value={idea} onChange={(e) => setIdea(e.target.value)} />
            </> : <>
              <label className="label">小说文本</label>
              <textarea className="input min-h-[160px] resize-y" placeholder="在此粘贴小说片段或章节（最多约 12000 字）..." value={novel} onChange={(e) => setNovel(e.target.value)} />
            </>}
          </div>
          <div className="space-y-4">
            <div><label className="label">视觉风格</label>
              <select className="input" value={style} onChange={(e) => setStyle(e.target.value)}>
                <option>电影感写实风格</option><option>动画卡通风格</option><option>水墨国风</option>
                <option>赛博朋克霓虹风</option><option>日系动漫风格</option><option>复古胶片风格</option><option>3D 渲染风格</option>
              </select>
            </div>
            <div><label className="label">分镜数量：{sceneCount}</label>
              <input type="range" min={2} max={20} value={sceneCount} onChange={(e) => setSceneCount(Number(e.target.value))} className="w-full accent-brand" />
            </div>
            <button className="btn-primary w-full" onClick={() => doGenerate(tab)} disabled={generating}>
              {generating ? <><span className="spin w-4 h-4 border-2 border-white/30 border-t-white rounded-full" /> 生成中...</> : <><Sparkles className="w-4 h-4" /> 生成剧本</>}
            </button>
            <p className="text-xs text-slate-600">在「模型配置」中未填密钥时为演示模式，会生成示例剧本。</p>
          </div>
        </div>
      </div>

      {/* 剧本列表 */}
      <h2 className="section-title mb-4">已保存剧本</h2>
      {scripts.length === 0 ? <div className="card p-10 text-center text-slate-500 text-sm">还没有剧本，先在上方生成一个吧</div> :
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {scripts.map((s) => <div key={s.id} className="card p-5 hover:border-brand/40 transition">
            <div className="flex items-start justify-between gap-2 mb-2">
              <h3 className="font-semibold text-slate-100 truncate">{s.title}</h3>
              <button onClick={() => setDelId(s.id)} className="text-slate-600 hover:text-red-400 flex-shrink-0"><Trash2 className="w-4 h-4" /></button>
            </div>
            <div className="flex gap-2 mb-3"><Badge color={s.source === 'ai' ? 'brand' : 'cyan'}>{s.source === 'ai' ? 'AI 生成' : '小说改编'}</Badge><Badge color="gray">{s.shots.length} 镜头</Badge></div>
            <p className="text-sm text-slate-500 line-clamp-2 mb-4 min-h-[40px]">{s.synopsis}</p>
            <button className="btn-ghost w-full text-sm" onClick={() => { localStorage.setItem('avs-script', s.id); setSelected(s); setEditMode(false); }}>查看分镜 <ArrowRight className="w-4 h-4" /></button>
          </div>)}
        </div>}
    </> : (
      /* 分镜详情/编辑 */
      <div>
        <div className="card p-5 mb-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <input className="text-xl font-bold text-slate-50 bg-transparent border-b border-transparent focus:border-brand outline-none w-full" value={selected.title} readOnly={!editMode} onChange={(e) => updateDraftField('title', e.target.value)} />
              <div className="flex gap-2 mt-2"><Badge color={selected.source === 'ai' ? 'brand' : 'cyan'}>{selected.source === 'ai' ? 'AI 生成' : '小说改编'}</Badge><Badge color="gray">{selected.shots.length} 镜头</Badge></div>
            </div>
            <div className="flex gap-2">
              {!editMode ? <><button className="btn-ghost" onClick={() => setEditMode(true)}>编辑</button>
                {!selected.id && <button className="btn-ghost" onClick={save}><Save className="w-4 h-4" /> 保存到项目</button>}
                <button className="btn-primary" onClick={async () => { if (!selected.id) await save(); else localStorage.setItem('avs-script', selected.id); nav('/storyboard'); }}>进入生图 <ArrowRight className="w-4 h-4" /></button></>
                : <button className="btn-primary" onClick={() => setEditMode(false)}>完成编辑</button>}
            </div>
          </div>
          <p className="text-sm text-slate-400 mt-3 leading-relaxed">{selected.synopsis}</p>
          <div className="text-xs text-cyan mt-2">视觉风格：{selected.style}</div>
        </div>

        <div className="space-y-3">
          {selected.shots.map((sh, i) => <div key={sh.id} className="card p-4 flex gap-4">
            <div className="w-9 h-9 rounded-lg bg-brand/15 text-brand flex items-center justify-center font-bold flex-shrink-0">{i + 1}</div>
            <div className="flex-1 grid md:grid-cols-2 gap-3">
              <div><label className="label">场景</label><input className="input" value={sh.scene} readOnly={!editMode} onChange={(e) => updateShot(i, 'scene', e.target.value)} /></div>
              <div><label className="label">时长（秒）：{sh.duration}</label><input type="range" min={2} max={12} value={sh.duration} disabled={!editMode} onChange={(e) => updateShot(i, 'duration', Number(e.target.value))} className="w-full accent-brand mt-2" /></div>
              <div className="md:col-span-2"><label className="label">画面描述</label><textarea className="input resize-y min-h-[60px]" value={sh.description} readOnly={!editMode} onChange={(e) => updateShot(i, 'description', e.target.value)} /></div>
              <div className="md:col-span-2"><label className="label">台词 / 旁白</label><input className="input" value={sh.dialogue} readOnly={!editMode} onChange={(e) => updateShot(i, 'dialogue', e.target.value)} /></div>
            </div>
            {editMode && <button onClick={() => removeShot(i)} className="text-slate-600 hover:text-red-400 flex-shrink-0 self-start"><Trash2 className="w-4 h-4" /></button>}
          </div>)}
          {editMode && <button className="btn-ghost w-full" onClick={addShot}><Plus className="w-4 h-4" /> 添加镜头</button>}
        </div>
      </div>
    )}

    <ConfirmDialog open={!!delId} onClose={() => setDelId(null)} onConfirm={() => remove(delId!)} title="删除剧本" message="删除后该剧本及所有镜头将无法恢复，确认删除？" />
  </div>;
};
