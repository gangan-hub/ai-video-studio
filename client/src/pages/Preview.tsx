import React, { useEffect, useState } from 'react';
import { Film, Play, Loader2, Layers, Download, CheckCircle2, ChevronDown, Sparkles } from 'lucide-react';
import { endpoints } from '../api';
import { useStore } from '../store';
import { useScript } from '../useScript';
import { PageHeader, EmptyState, Badge, Modal } from '../components/ui';

export default function Preview() {
  const { toast } = useStore();
  const { scripts, script, setScript } = useScript();
  const [finalUrl, setFinalUrl] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const [pickScript, setPickScript] = useState(false);
  const [mode, setMode] = useState<'playlist' | 'merged'>('playlist');
  const [currentShot, setCurrentShot] = useState(0);

  const videoShots = script?.shots.filter((s) => s.videoUrl) || [];

  useEffect(() => {
    setFinalUrl(null); setCurrentShot(0);
  }, [script?.id]);

  const buildFinal = async () => {
    if (!videoShots.length) return toast('当前剧本没有可拼接的视频', 'error');
    setBuilding(true);
    try {
      const r = await endpoints.editor.concat({
        segments: videoShots.map((s) => ({ url: s.videoUrl })),
        projectId: script?.projectId,
      });
      setFinalUrl(r.url); setMode('merged');
      toast('成片已合成', 'success');
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setBuilding(false); }
  };

  const current = videoShots[currentShot];

  return <div className="fade-in">
    <PageHeader title="成片预览" desc="按顺序播放镜头视频，或一键合并为完整成片"
      actions={<>
        <button className="btn-ghost" onClick={() => setPickScript(true)}><ChevronDown className="w-4 h-4" /> {script ? script.title : '选择剧本'}</button>
        <button className="btn-primary" onClick={buildFinal} disabled={building || !videoShots.length}>
          {building ? <Loader2 className="w-4 h-4 spin" /> : <Layers className="w-4 h-4" />} 合成完整成片
        </button>
      </>} />

    {!script || videoShots.length === 0 ? <EmptyState icon={<Film className="w-8 h-8" />} title="暂无可预览的视频"
      desc="请先在「视频生成」模块为剧本镜头生成视频，再回来预览成片" /> : <>
      {/* 模式切换 */}
      <div className="flex gap-2 mb-5">
        <button className={`btn text-sm ${mode === 'playlist' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setMode('playlist')}><Play className="w-4 h-4" /> 镜头连播</button>
        <button className={`btn text-sm ${mode === 'merged' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setMode('merged')} disabled={!finalUrl}><Film className="w-4 h-4" /> 完整成片</button>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <div className="card p-4">
            {mode === 'merged' && finalUrl ? <>
              <video key={finalUrl} src={finalUrl} className="w-full aspect-video bg-black rounded-lg" controls autoPlay />
              <div className="flex items-center justify-between mt-4">
                <div className="text-sm text-emerald-400 flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4" /> 完整成片已合成（{videoShots.length} 个镜头）</div>
                <a href={finalUrl} download className="btn-primary text-sm"><Download className="w-4 h-4" /> 下载</a>
              </div>
            </> : current ? <>
              <video key={current.id} src={current.videoUrl} className="w-full aspect-video bg-black rounded-lg" controls autoPlay onEnded={() => setCurrentShot((i) => Math.min(i + 1, videoShots.length - 1))} />
              <div className="flex items-center justify-between mt-4">
                <div>
                  <div className="font-medium text-slate-100">{current.scene || `镜头 ${current.index}`}</div>
                  <div className="text-xs text-slate-500 mt-1">{current.dialogue}</div>
                </div>
                <div className="flex gap-2">
                  <button className="btn-ghost text-sm" onClick={() => setCurrentShot((i) => Math.max(0, i - 1))} disabled={currentShot === 0}>上一个</button>
                  <button className="btn-primary text-sm" onClick={() => setCurrentShot((i) => Math.min(i + 1, videoShots.length - 1))} disabled={currentShot >= videoShots.length - 1}>下一个</button>
                </div>
              </div>
            </> : null}
          </div>
        </div>

        {/* 镜头列表 */}
        <div>
          <h3 className="font-semibold text-slate-100 mb-3">镜头序列 · {videoShots.length}</h3>
          <div className="space-y-2 max-h-[600px] overflow-y-auto">
            {videoShots.map((s, i) => <button key={s.id} onClick={() => { setCurrentShot(i); setMode('playlist'); }} className={`w-full flex items-center gap-3 p-2.5 rounded-lg border text-left transition ${mode === 'playlist' && currentShot === i ? 'border-brand bg-brand/10' : 'bg-panel2 border-transparent hover:border-line'}`}>
              <video src={s.videoUrl} className="w-20 h-14 object-cover rounded bg-black flex-shrink-0" muted />
              <div className="min-w-0 flex-1">
                <div className="text-sm text-slate-200 truncate">{s.scene || `镜头 ${s.index}`}</div>
                <div className="text-xs text-slate-500 mt-0.5">镜头 {i + 1} · {s.duration}s</div>
              </div>
              {mode === 'playlist' && currentShot === i && <Badge color="brand">播放中</Badge>}
            </button>)}
          </div>
          <div className="card p-4 mt-4 text-xs text-slate-500 leading-relaxed">
            <div className="font-medium text-slate-300 mb-2 flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" /> 提示</div>
            「镜头连播」按剧本顺序逐个播放；「合成完整成片」用 FFmpeg 将所有镜头视频拼接为一个文件，可下载。
          </div>
        </div>
      </div>
    </>}

    <Modal open={pickScript} onClose={() => setPickScript(false)} title="选择剧本" width="max-w-lg">
      {scripts.length === 0 ? <div className="text-slate-500 text-sm py-6 text-center">还没有剧本</div> :
        <div className="space-y-2">{scripts.map((s) => <button key={s.id} className={`w-full text-left card p-4 hover:border-brand/50 ${script?.id === s.id ? 'border-brand' : ''}`} onClick={() => { setScript(s); setPickScript(false); }}>
          <div className="font-medium text-slate-100">{s.title}</div>
          <div className="text-xs text-slate-500 mt-1">{s.shots.filter((x) => x.videoUrl).length}/{s.shots.length} 镜头已生成视频</div>
        </button>)}</div>}
    </Modal>
  </div>;
}
