import React, { useEffect, useState } from 'react';
import { Scissors, Film, Plus, Trash2, Play, Layers, Type, Music2, Download, Loader2, CheckCircle2 } from 'lucide-react';
import { endpoints } from '../api';
import { useStore } from '../store';
import { useScript } from '../useScript';
import { PageHeader, Badge, Field, Modal } from '../components/ui';

interface Segment { id: string; url: string; label: string; start: number; end: number; }

export default function Editor() {
  const { toast } = useStore();
  const { script } = useScript();
  const [segments, setSegments] = useState<Segment[]>([]);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [showSub, setShowSub] = useState(false);
  const [subLines, setSubLines] = useState<{ text: string; start: number; end: number }[]>([]);
  const [showMux, setShowMux] = useState(false);
  const [audioUrl, setAudioUrl] = useState('');
  const [voices, setVoices] = useState<any[]>([]);
  const [ffmpegOk, setFfmpegOk] = useState(false);

  useEffect(() => { endpoints.editor.health().then((r) => setFfmpegOk(r.available)).catch(() => {}); }, []);
  useEffect(() => { if (script) endpoints.voices.list(script.projectId).then(setVoices).catch(() => {}); }, [script]);

  // 从当前剧本的视频镜头加载片段
  const loadFromScript = () => {
    if (!script) return toast('请先选择剧本并生成视频', 'error');
    const vids = script.shots.filter((s) => s.videoUrl);
    if (!vids.length) return toast('当前剧本还没有生成视频', 'error');
    setSegments(vids.map((s) => ({ id: s.id, url: s.videoUrl!, label: s.scene || `镜头 ${s.index}`, start: 0, end: 0 })));
    setResult(null);
    toast(`已加载 ${vids.length} 个视频片段`, 'success');
  };

  const addManual = () => {
    const url = prompt('输入视频文件 URL（需为本系统上传的视频）：');
    if (url) setSegments((s) => [...s, { id: `m_${Date.now()}`, url, label: `片段 ${s.length + 1}`, start: 0, end: 0 }]);
  };

  const update = (id: string, patch: Partial<Segment>) => setSegments((s) => s.map((x) => x.id === id ? { ...x, ...patch } : x));

  const trim = async (seg: Segment) => {
    if (seg.end <= seg.start) return toast('结束时间需大于起始时间', 'error');
    setBusy(seg.id);
    try {
      const r = await endpoints.editor.trim({ videoUrl: seg.url, startTime: seg.start, endTime: seg.end, projectId: script?.projectId });
      update(seg.id, { url: r.url, start: 0, end: 0 });
      toast('裁剪完成', 'success');
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setBusy(null); }
  };

  const concat = async () => {
    if (segments.length < 2) return toast('至少需要 2 个片段才能拼接', 'error');
    setBusy('concat');
    try {
      const r = await endpoints.editor.concat({ segments: segments.map((s) => ({ url: s.url, startTime: s.start || undefined, endTime: s.end || undefined })), projectId: script?.projectId });
      setResult(r.url); toast('视频拼接完成', 'success');
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setBusy(null); }
  };

  const addSubtitle = async () => {
    if (!result) return toast('请先拼接或选择成片', 'error');
    if (!subLines.length) return toast('请添加至少一条字幕', 'error');
    setBusy('sub');
    try {
      const r = await endpoints.editor.subtitle({ videoUrl: result, subtitles: subLines, projectId: script?.projectId });
      setResult(r.url); setShowSub(false); toast('字幕已叠加', 'success');
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setBusy(null); }
  };

  const mux = async () => {
    if (!result || !audioUrl) return toast('请选择成片和配音', 'error');
    setBusy('mux');
    try {
      const r = await endpoints.editor.mux({ videoUrl: result, audioUrl, projectId: script?.projectId });
      setResult(r.url); setShowMux(false); toast('配音已合成到视频', 'success');
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setBusy(null); }
  };

  return <div className="fade-in">
    <div className="flex items-start justify-between gap-4 mb-6">
      <div><h1 className="text-2xl font-bold text-slate-50">视频剪辑</h1><p className="text-sm text-slate-500 mt-1">裁剪片段、拼接镜头、叠加字幕、合成配音</p></div>
      <div className="flex gap-2">
        <button className="btn-ghost" onClick={loadFromScript}><Film className="w-4 h-4" /> 从剧本加载</button>
        <button className="btn-ghost" onClick={addManual}><Plus className="w-4 h-4" /> 添加视频</button>
      </div>
    </div>

    <div className={`text-xs px-4 py-2.5 rounded-lg border mb-5 ${ffmpegOk ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' : 'bg-red-500/10 border-red-500/30 text-red-400'}`}>
      {ffmpegOk ? '✓ FFmpeg 已就绪，剪辑功能可用' : '✗ FFmpeg 未就绪，剪辑功能不可用'}
    </div>

    <div className="grid lg:grid-cols-3 gap-5">
      {/* 时间轴 */}
      <div className="lg:col-span-2 space-y-3">
        <div className="flex items-center justify-between"><h2 className="section-title">时间轴 · {segments.length} 个片段</h2>{segments.length > 0 && <button className="btn-ghost text-xs" onClick={concat} disabled={busy === 'concat'}>{busy === 'concat' ? <Loader2 className="w-3.5 h-3.5 spin" /> : <Layers className="w-3.5 h-3.5" />} 拼接成片</button>}</div>
        {segments.length === 0 ? <div className="card p-12 text-center"><Film className="w-10 h-10 text-slate-600 mx-auto mb-3" /><div className="text-slate-300 mb-1">时间轴为空</div><div className="text-sm text-slate-500">从剧本加载已生成的视频，或手动添加视频片段</div></div> :
          segments.map((seg, i) => <div key={seg.id} className="card p-4">
            <div className="flex items-center gap-3 mb-3">
              <span className="text-xs text-slate-600 w-6">{i + 1}</span>
              <div className="flex-1 font-medium text-slate-200 truncate">{seg.label}</div>
              <button className="text-slate-600 hover:text-red-400" onClick={() => setSegments((s) => s.filter((x) => x.id !== seg.id))}><Trash2 className="w-4 h-4" /></button>
            </div>
            <div className="flex gap-4 items-center">
              <video src={seg.url} className="w-32 h-20 object-cover rounded bg-black" controls />
              <div className="flex-1 grid grid-cols-2 gap-3">
                <div><label className="label">起始（秒）</label><input type="number" min={0} step={0.5} className="input" value={seg.start} onChange={(e) => update(seg.id, { start: Number(e.target.value) })} /></div>
                <div><label className="label">结束（秒，0=全部）</label><input type="number" min={0} step={0.5} className="input" value={seg.end} onChange={(e) => update(seg.id, { end: Number(e.target.value) })} /></div>
                <button className="btn-ghost text-xs col-span-2" onClick={() => trim(seg)} disabled={busy === seg.id}>{busy === seg.id ? <Loader2 className="w-3.5 h-3.5 spin" /> : <Scissors className="w-3.5 h-3.5" />} 裁剪此片段</button>
              </div>
            </div>
          </div>)}
      </div>

      {/* 右侧工具 */}
      <div className="space-y-4">
        <div className="card p-5">
          <h3 className="font-semibold text-slate-100 mb-3 flex items-center gap-2"><Play className="w-4 h-4 text-brand" /> 成片预览</h3>
          {result ? <>
            <video src={result} className="w-full aspect-video bg-black rounded-lg mb-3" controls />
            <div className="text-xs text-emerald-400 mb-3 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> 剪辑完成</div>
            <a href={result} download className="btn-primary w-full text-sm"><Download className="w-4 h-4" /> 下载成片</a>
            <div className="flex gap-2 mt-2">
              <button className="btn-ghost text-xs flex-1" onClick={() => setShowSub(true)}><Type className="w-3.5 h-3.5" /> 加字幕</button>
              <button className="btn-ghost text-xs flex-1" onClick={() => setShowMux(true)}><Music2 className="w-3.5 h-3.5" /> 配音</button>
            </div>
          </> : <div className="text-sm text-slate-500 py-8 text-center">拼接视频后成片将显示在这里</div>}
        </div>
        <div className="card p-5 text-xs text-slate-500 leading-relaxed">
          <div className="font-medium text-slate-300 mb-2">剪辑流程</div>
          <ol className="list-decimal list-inside space-y-1.5">
            <li>从剧本加载已生成的视频镜头</li>
            <li>按需裁剪每个片段的起止时间</li>
            <li>点击「拼接成片」合并所有片段</li>
            <li>为成片叠加字幕、合成配音</li>
            <li>预览并下载最终视频</li>
          </ol>
        </div>
      </div>
    </div>

    <Modal open={showSub} onClose={() => setShowSub(false)} title="叠加字幕">
      <div className="space-y-3 mb-4">
        {subLines.map((l, i) => <div key={i} className="flex gap-2 items-center">
          <input className="input w-20" type="number" placeholder="开始" value={l.start} onChange={(e) => setSubLines((a) => a.map((x, j) => j === i ? { ...x, start: Number(e.target.value) } : x))} />
          <input className="input w-20" type="number" placeholder="结束" value={l.end} onChange={(e) => setSubLines((a) => a.map((x, j) => j === i ? { ...x, end: Number(e.target.value) } : x))} />
          <input className="input flex-1" placeholder="字幕文本" value={l.text} onChange={(e) => setSubLines((a) => a.map((x, j) => j === i ? { ...x, text: e.target.value } : x))} />
          <button className="text-slate-500 hover:text-red-400" onClick={() => setSubLines((a) => a.filter((_, j) => j !== i))}><Trash2 className="w-4 h-4" /></button>
        </div>)}
        <button className="btn-ghost text-sm" onClick={() => setSubLines((a) => [...a, { text: '', start: 0, end: 3 }])}><Plus className="w-4 h-4" /> 添加字幕</button>
      </div>
      <div className="flex justify-end gap-3"><button className="btn-ghost" onClick={() => setShowSub(false)}>取消</button><button className="btn-primary" onClick={addSubtitle} disabled={busy === 'sub'}>{busy === 'sub' ? <Loader2 className="w-4 h-4 spin" /> : null} 应用字幕</button></div>
    </Modal>

    <Modal open={showMux} onClose={() => setShowMux(false)} title="合成配音">
      <Field label="选择配音音轨">
        <select className="input" value={audioUrl} onChange={(e) => setAudioUrl(e.target.value)}>
          <option value="">-- 选择配音 --</option>
          {voices.map((v) => <option key={v.id} value={v.audioUrl}>{v.name} {v.character ? `(${v.character})` : ''}</option>)}
        </select>
      </Field>
      <Field label="或输入音频 URL"><input className="input" placeholder="https://... 或 /uploads/audio/..." value={audioUrl} onChange={(e) => setAudioUrl(e.target.value)} /></Field>
      {audioUrl && <audio src={audioUrl} controls className="w-full mb-4" />}
      <div className="flex justify-end gap-3"><button className="btn-ghost" onClick={() => setShowMux(false)}>取消</button><button className="btn-primary" onClick={mux} disabled={busy === 'mux' || !audioUrl}>{busy === 'mux' ? <Loader2 className="w-4 h-4 spin" /> : <Music2 className="w-4 h-4" />} 合成配音</button></div>
    </Modal>
  </div>;
}
