import React, { useEffect, useState } from 'react';
import { Video, Sparkles, Loader2, Play, RefreshCw, ChevronDown, Image as ImageIcon, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { endpoints } from '../api';
import { useStore } from '../store';
import { useScript } from '../useScript';
import { PageHeader, EmptyState, Badge, Modal, Field } from '../components/ui';

interface Task { remoteTaskId: string; providerId: string; shotId: string; shotIndex: number; scene: string; status: 'pending' | 'success' | 'failed'; videoUrl?: string; progress?: number; }

export default function VideoGen() {
  const { toast } = useStore();
  const { script, setScript, scripts, loading, refresh } = useScript();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [submitting, setSubmitting] = useState<number | null>(null);
  const [pickScript, setPickScript] = useState(false);
  const [duration, setDuration] = useState(5);
  const [customPrompt, setCustomPrompt] = useState<{ idx: number; value: string } | null>(null);
  const pollRef = React.useRef<any>(null);

  // 轮询所有 pending 任务
  useEffect(() => {
    const poll = async () => {
      const pending = tasks.filter((t) => t.status === 'pending');
      if (!pending.length) return;
      for (const t of pending) {
        try {
          const r = await endpoints.media.queryVideo({ providerId: t.providerId, remoteTaskId: t.remoteTaskId });
          if (r.status === 'success' && r.videoUrl) {
            setTasks((prev) => prev.map((x) => x.remoteTaskId === t.remoteTaskId ? { ...x, status: 'success', videoUrl: r.videoUrl, progress: 100 } : x));
            // 回填视频到镜头
            const cur = await refresh();
            const shot = cur?.shots.find((s) => s.id === t.shotId);
            if (shot && cur) await endpoints.scripts.updateShot(cur.id, t.shotId, { videoUrl: r.videoUrl, videoStatus: 'success' });
          } else if (r.status === 'failed') {
            setTasks((prev) => prev.map((x) => x.remoteTaskId === t.remoteTaskId ? { ...x, status: 'failed' } : x));
          } else if (r.progress != null) {
            setTasks((prev) => prev.map((x) => x.remoteTaskId === t.remoteTaskId ? { ...x, progress: r.progress } : x));
          }
        } catch { /* 单次轮询失败忽略 */ }
      }
    };
    pollRef.current = poll;
    const timer = setInterval(() => pollRef.current?.(), 2000);
    return () => clearInterval(timer);
  }, [tasks.length, refresh]);

  const submit = async (idx: number, promptOverride?: string) => {
    if (!script) return toast('请先选择剧本', 'error');
    const sh = script.shots[idx];
    if (!sh.imageUrl && !promptOverride) return toast('请先为该镜头生成画面，或使用自定义提示词文生视频', 'error');
    setSubmitting(idx);
    try {
      const prompt = promptOverride || `镜头画面动态化：${sh.description}。${sh.dialogue || ''}`;
      const res = await endpoints.media.video({
        prompt, imageUrl: sh.imageUrl, duration, projectId: script.projectId, task: `镜头${idx + 1}视频`,
      });
      setTasks((prev) => [...prev, {
        remoteTaskId: res.remoteTaskId, providerId: res.providerId, shotId: sh.id, shotIndex: idx,
        scene: sh.scene || `镜头 ${idx + 1}`, status: 'pending', progress: 0,
      }]);
      await endpoints.scripts.updateShot(script.id, sh.id, { videoTaskId: res.remoteTaskId, videoStatus: 'pending' });
      toast(res._demo ? '演示视频任务已提交，约 3 秒完成' : '视频生成任务已提交', 'success');
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setSubmitting(null); }
  };

  const submitAll = async () => {
    if (!script) return toast('请先选择剧本', 'error');
    const candidates = script.shots.filter((s) => s.imageUrl && !s.videoUrl);
    if (!candidates.length) return toast('没有可生成的镜头（需先生图且未生成视频）', 'info');
    for (const sh of candidates) {
      const idx = script.shots.findIndex((s) => s.id === sh.id);
      await submit(idx);
    }
  };

  const stats = { total: tasks.length, success: tasks.filter((t) => t.status === 'success').length, pending: tasks.filter((t) => t.status === 'pending').length, failed: tasks.filter((t) => t.status === 'failed').length };

  if (loading) return <div className="text-slate-500 py-20 text-center">加载中...</div>;

  return <div className="fade-in">
    <PageHeader title="视频生成" desc="将镜头画面推送到视频生成模型，让分镜动起来"
      actions={<>
        <button className="btn-ghost" onClick={() => setPickScript(true)}><ChevronDown className="w-4 h-4" /> {script ? script.title : '选择剧本'}</button>
        <button className="btn-primary" onClick={submitAll} disabled={!script}><Sparkles className="w-4 h-4" /> 批量生成视频</button>
      </>} />

    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
      {[
        { label: '总任务', value: stats.total, color: 'text-slate-100' },
        { label: '生成中', value: stats.pending, color: 'text-amber-400' },
        { label: '已完成', value: stats.success, color: 'text-emerald-400' },
        { label: '失败', value: stats.failed, color: 'text-red-400' },
      ].map((s) => <div key={s.label} className="card p-4"><div className={`text-2xl font-bold ${s.color}`}>{s.value}</div><div className="text-xs text-slate-500 mt-1">{s.label}</div></div>)}
    </div>

    <div className="card p-4 mb-5 flex items-center gap-4">
      <label className="text-xs text-slate-500">视频时长</label>
      <select className="input w-auto py-1.5" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
        {[3, 5, 8, 10].map((d) => <option key={d} value={d}>{d} 秒</option>)}
      </select>
      <span className="text-xs text-slate-600 ml-auto">视频生成为异步任务，提交后自动轮询状态</span>
    </div>

    {!script ? <EmptyState icon={<Video className="w-8 h-8" />} title="还没有剧本" desc="请先在「剧本工坊」创建剧本并生成镜头画面" /> :
      <>
        <h2 className="section-title mb-4">镜头列表 <span className="text-sm text-slate-500 font-normal">· {script.shots.length} 个镜头</span></h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {script.shots.map((sh, i) => {
            const task = tasks.find((t) => t.shotId === sh.id);
            return <div key={sh.id} className="card overflow-hidden flex">
              <div className="w-40 flex-shrink-0 bg-ink relative flex items-center justify-center">
                {sh.imageUrl ? <img src={sh.imageUrl} className="w-full h-full object-cover" alt="" /> : <ImageIcon className="w-8 h-8 text-slate-700" />}
                <span className="absolute top-2 left-2 bg-black/60 text-white text-xs px-2 py-0.5 rounded">{i + 1}</span>
              </div>
              <div className="p-4 flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="font-medium text-slate-100 truncate">{sh.scene || `镜头 ${i + 1}`}</div>
                  {task?.status === 'success' ? <Badge color="green"><CheckCircle2 className="w-3 h-3" /> 完成</Badge> :
                   task?.status === 'failed' ? <Badge color="red"><XCircle className="w-3 h-3" /> 失败</Badge> :
                   task?.status === 'pending' ? <Badge color="yellow"><Loader2 className="w-3 h-3 spin" /> {task.progress ?? 0}%</Badge> :
                   sh.videoUrl ? <Badge color="green">已有视频</Badge> : <Badge color="gray">待生成</Badge>}
                </div>
                <p className="text-xs text-slate-500 line-clamp-2 mb-3">{sh.description}</p>
                {(sh.videoUrl || task?.videoUrl) && <video src={sh.videoUrl || task?.videoUrl} className="w-full h-24 object-cover rounded-lg bg-black mb-3" controls />}
                {task?.status === 'pending' && <div className="h-1.5 bg-line rounded-full overflow-hidden mb-3"><div className="h-full bg-brand transition-all" style={{ width: `${task.progress ?? 5}%` }} /></div>}
                <div className="flex gap-2">
                  <button className="btn-primary text-xs flex-1" onClick={() => submit(i)} disabled={submitting === i}>
                    {submitting === i ? <Loader2 className="w-3.5 h-3.5 spin" /> : <Video className="w-3.5 h-3.5" />} {sh.imageUrl ? '生成视频' : '文生视频'}
                  </button>
                  <button className="btn-ghost text-xs" onClick={() => setCustomPrompt({ idx: i, value: sh.description })} title="自定义提示词">自定义</button>
                </div>
              </div>
            </div>;
          })}
        </div>
      </>}

    <Modal open={pickScript} onClose={() => setPickScript(false)} title="选择剧本" width="max-w-lg">
      {scripts.length === 0 ? <div className="text-slate-500 text-sm py-6 text-center">还没有剧本</div> :
        <div className="space-y-2">{scripts.map((s) => <button key={s.id} className={`w-full text-left card p-4 hover:border-brand/50 ${script?.id === s.id ? 'border-brand' : ''}`} onClick={() => { setScript(s); setPickScript(false); setTasks([]); }}>
          <div className="font-medium text-slate-100">{s.title}</div><div className="text-xs text-slate-500 mt-1">{s.shots.length} 镜头 · {s.shots.filter((x) => x.videoUrl).length} 已生视频</div>
        </button>)}</div>}
    </Modal>

    <Modal open={!!customPrompt} onClose={() => setCustomPrompt(null)} title="自定义视频提示词" width="max-w-lg">
      <Field label="视频生成提示词（文生视频，无需画面）"><textarea className="input min-h-[120px]" value={customPrompt?.value || ''} onChange={(e) => setCustomPrompt((p) => p ? { ...p, value: e.target.value } : p)} /></Field>
      <div className="flex justify-end gap-3 mt-4"><button className="btn-ghost" onClick={() => setCustomPrompt(null)}>取消</button><button className="btn-primary" onClick={() => { if (customPrompt) submit(customPrompt.idx, customPrompt.value); setCustomPrompt(null); }}>提交生成</button></div>
    </Modal>
  </div>;
}
