import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Image as ImageIcon, Sparkles, Wand2, Download, Eye, Loader2, Video, ChevronDown, RefreshCw, Save, Plus } from 'lucide-react';
import { endpoints } from '../api';
import { useStore } from '../store';
import { useScript } from '../useScript';
import { PageHeader, EmptyState, Badge, Modal, Field } from '../components/ui';

export default function Storyboard() {
  const { toast } = useStore();
  const nav = useNavigate();
  const { scripts, script, setScript, loading, refresh } = useScript();
  const [genIdx, setGenIdx] = useState<number | null>(null);
  const [batchGen, setBatchGen] = useState(false);
  const [pickScript, setPickScript] = useState(false);
  const [promptEdit, setPromptEdit] = useState<{ idx: number; value: string } | null>(null);
  const [size, setSize] = useState('1024x1024');

  const needScript = () => { if (!script) { toast('请先在剧本工坊创建并选择剧本', 'error'); return false; } return true; };

  const buildPrompt = (sh: any) => {
    const style = script?.style ? `，${script.style}` : '';
    return `影视分镜画面：${sh.scene ? `场景【${sh.scene}】，` : ''}${sh.description}${style}。电影级构图，画面清晰，无文字水印。`;
  };

  const genOne = async (idx: number, useCustom?: string) => {
    if (!needScript()) return;
    const sh = script!.shots[idx];
    const prompt = useCustom ?? buildPrompt(sh);
    setGenIdx(idx);
    try {
      const res = await endpoints.media.image({ prompt, persist: true, size, projectId: script!.projectId, task: `镜头${idx + 1}画面` });
      const imageUrl = res.images[0];
      await endpoints.scripts.updateShot(script!.id, sh.id, { imageUrl });
      if (res._demo) toast(`镜头 ${idx + 1}：演示画面已生成`, 'info');
      await refresh();
    } catch (e: any) { toast(`镜头 ${idx + 1} 生成失败: ${e.message}`, 'error'); }
    finally { setGenIdx(null); }
  };

  const genAll = async () => {
    if (!needScript()) return;
    const missing = script!.shots.map((s, i) => ({ s, i })).filter(({ s }) => !s.imageUrl);
    if (!missing.length) return toast('所有镜头都已有画面', 'info');
    setBatchGen(true);
    let ok = 0;
    for (const { s, i } of missing) {
      setGenIdx(i);
      try {
        const res = await endpoints.media.image({ prompt: buildPrompt(s), persist: true, size, projectId: script!.projectId, task: `镜头${i + 1}画面` });
        await endpoints.scripts.updateShot(script!.id, s.id, { imageUrl: res.images[0] });
        ok++;
      } catch { /* 单镜头失败不影响批量 */ }
    }
    setBatchGen(false); setGenIdx(null);
    await refresh();
    toast(`批量生成完成，成功 ${ok}/${missing.length} 张`, 'success');
  };

  const pushToVideo = async (idx: number) => {
    if (!needScript()) return;
    const sh = script!.shots[idx];
    if (!sh.imageUrl) return toast('请先生成该镜头的画面', 'error');
    nav('/video');
  };

  const savePrompt = async () => {
    if (!promptEdit || !script) return;
    const sh = script.shots[promptEdit.idx];
    await endpoints.scripts.updateShot(script.id, sh.id, { description: promptEdit.value });
    setPromptEdit(null); await refresh(); toast('提示词已更新', 'success');
  };

  if (loading) return <div className="text-slate-500 py-20 text-center">加载中...</div>;

  return <div className="fade-in">
    <PageHeader title="分镜生图" desc="根据剧本分镜生成镜头画面，为视频生成做准备"
      actions={<>
        <button className="btn-ghost" onClick={() => setPickScript(true)}><ChevronDown className="w-4 h-4" /> {script ? script.title : '选择剧本'}</button>
        <button className="btn-primary" onClick={genAll} disabled={batchGen || !script}>
          {batchGen ? <Loader2 className="w-4 h-4 spin" /> : <Wand2 className="w-4 h-4" />} 批量生成画面
        </button>
      </>} />

    <div className="card p-4 mb-5 flex flex-wrap items-center gap-4">
      <div className="flex items-center gap-2">
        <label className="text-xs text-slate-500">画面尺寸</label>
        <select className="input w-auto py-1.5" value={size} onChange={(e) => setSize(e.target.value)}>
          <option value="1024x1024">1:1 方形</option><option value="1536x1024">16:9 横屏</option><option value="1024x1536">9:16 竖屏</option>
        </select>
      </div>
      {script && <>
        <Badge color="brand">{script.title}</Badge>
        <Badge color="gray">{script.shots.filter((s) => s.imageUrl).length}/{script.shots.length} 已生图</Badge>
        <span className="text-xs text-slate-600 ml-auto">风格：{script.style}</span>
      </>}
    </div>

    {!script ? <EmptyState icon={<ImageIcon className="w-8 h-8" />} title="还没有剧本" desc="请先在「剧本工坊」创建剧本，再回来生成分镜画面" /> :
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {script.shots.map((sh, i) => <div key={sh.id} className="card overflow-hidden">
          <div className="aspect-video bg-ink relative overflow-hidden flex items-center justify-center">
            {sh.imageUrl ? <img src={sh.imageUrl} alt={sh.scene} className="w-full h-full object-cover" /> : <div className="text-center text-slate-600">
              <ImageIcon className="w-10 h-10 mx-auto mb-2" /><div className="text-xs">尚未生成画面</div>
            </div>}
            {genIdx === i && <div className="absolute inset-0 bg-black/70 flex items-center justify-center"><Loader2 className="w-8 h-8 spin text-brand" /></div>}
            <div className="absolute top-3 left-3"><span className="bg-black/60 backdrop-blur text-white text-xs px-2.5 py-1 rounded-md border border-white/10">镜头 {i + 1}</span></div>
          </div>
          <div className="p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="font-medium text-slate-100">{sh.scene || `镜头 ${i + 1}`}</div>
              <Badge color={sh.imageUrl ? 'green' : 'gray'}>{sh.imageUrl ? '已生图' : '待生成'}</Badge>
            </div>
            <p className="text-sm text-slate-500 line-clamp-2 mb-1">{sh.description}</p>
            {sh.dialogue && <p className="text-xs text-cyan/80 mb-3">🎙 {sh.dialogue}</p>}
            <div className="flex flex-wrap gap-2 mt-3">
              <button className="btn-primary text-xs flex-1" onClick={() => genOne(i)} disabled={genIdx === i}>
                <Sparkles className="w-3.5 h-3.5" /> {sh.imageUrl ? '重新生成' : '生成画面'}
              </button>
              <button className="btn-ghost text-xs" onClick={() => setPromptEdit({ idx: i, value: sh.description })} title="编辑提示词"><Wand2 className="w-3.5 h-3.5" /></button>
              {sh.imageUrl && <button className="btn-ghost text-xs" onClick={() => pushToVideo(i)}><Video className="w-3.5 h-3.5" /> 生视频</button>}
              {sh.imageUrl && <a className="btn-ghost text-xs" href={sh.imageUrl} target="_blank" rel="noreferrer" title="查看大图"><Eye className="w-3.5 h-3.5" /></a>}
            </div>
          </div>
        </div>)}
      </div>}

    <Modal open={pickScript} onClose={() => setPickScript(false)} title="选择剧本" width="max-w-lg">
      {scripts.length === 0 ? <div className="text-slate-500 text-sm py-6 text-center">还没有剧本</div> :
        <div className="space-y-2">{scripts.map((s) => <button key={s.id} className={`w-full text-left card p-4 hover:border-brand/50 ${script?.id === s.id ? 'border-brand' : ''}`} onClick={() => { setScript(s); setPickScript(false); }}>
          <div className="font-medium text-slate-100">{s.title}</div><div className="text-xs text-slate-500 mt-1 line-clamp-1">{s.synopsis}</div>
        </button>)}</div>}
    </Modal>

    <Modal open={!!promptEdit} onClose={() => setPromptEdit(null)} title="编辑画面提示词" width="max-w-lg">
      <Field label="画面描述（将用于图片生成）"><textarea className="input min-h-[140px]" value={promptEdit?.value || ''} onChange={(e) => setPromptEdit((p) => p ? { ...p, value: e.target.value } : p)} /></Field>
      <div className="flex justify-end gap-3 mt-4"><button className="btn-ghost" onClick={() => setPromptEdit(null)}>取消</button><button className="btn-primary" onClick={savePrompt}>保存</button></div>
    </Modal>
  </div>;
}
