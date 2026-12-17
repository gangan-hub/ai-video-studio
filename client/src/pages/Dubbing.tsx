import React, { useEffect, useState } from 'react';
import { Mic2, Sparkles, Trash2, Play, Plus, Loader2, Volume2 } from 'lucide-react';
import { endpoints } from '../api';
import { useStore } from '../store';
import { useScript } from '../useScript';
import { PageHeader, Field, EmptyState } from '../components/ui';

export default function Dubbing() {
  const { toast } = useStore();
  const { script } = useScript();
  const [voices, setVoices] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [character, setCharacter] = useState('');
  const [voiceId, setVoiceId] = useState('');
  const [generating, setGenerating] = useState(false);
  const [providers, setProviders] = useState<any[]>([]);

  const load = () => {
    endpoints.voices.list().then(setVoices).catch(() => {});
  };
  useEffect(() => { load(); endpoints.providers.list().then((ps) => setProviders(ps.filter((p) => p.enabled && p.models.tts))).catch(() => {}); }, []);

  // 填充当前剧本的台词
  const fillFromScript = () => {
    if (!script) return toast('请先选择剧本', 'error');
    const lines = script.shots.filter((s) => s.dialogue).map((s) => `${s.scene}：${s.dialogue}`).join('\n');
    setText(lines || script.synopsis);
    toast('已载入剧本台词', 'success');
  };

  const generate = async () => {
    if (!text.trim()) return toast('请输入配音文本', 'error');
    setGenerating(true);
    try {
      await endpoints.voices.generate({
        projectId: script?.projectId || '', name: name?.trim() || character || '配音',
        text, character, voiceId: voiceId || undefined,
      });
      toast('配音已生成', 'success');
      setName(''); setText(''); load();
    } catch (e: any) { toast(e.message, 'error'); }
    finally { setGenerating(false); }
  };

  const remove = async (id: string) => {
    try { await endpoints.voices.delete(id); toast('配音已删除', 'success'); load(); }
    catch (e: any) { toast(e.message, 'error'); }
  };

  // 单镜头台词快速配音
  const dubShot = async (dialogue: string, scene: string) => {
    setText(dialogue); setName(scene); setCharacter(scene);
    toast('台词已填入，点击生成配音', 'info');
  };

  return <div className="fade-in">
    <PageHeader title="AI 配音" desc="接入语音生成模型，为旁白和角色台词配音" />

    <div className="grid lg:grid-cols-3 gap-5">
      {/* 生成区 */}
      <div className="card p-5 lg:col-span-1">
        <h3 className="font-semibold text-slate-100 mb-4 flex items-center gap-2"><Sparkles className="w-4 h-4 text-brand" /> 新建配音</h3>
        <div className="flex justify-end mb-3"><button className="text-xs text-cyan hover:underline" onClick={fillFromScript}>从剧本载入台词</button></div>
        <Field label="配音名称"><input className="input" placeholder="如：旁白、男主台词" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="角色名（可选）"><input className="input" placeholder="如：男主角" value={character} onChange={(e) => setCharacter(e.target.value)} /></Field>
        <Field label="音色 Voice ID（可选）">
          <select className="input" value={voiceId} onChange={(e) => setVoiceId(e.target.value)}>
            <option value="">使用默认音色</option>
            {providers.flatMap((p) => Object.entries(p.models || {}).filter(([k]) => k === 'tts').map(([k, v]) => <option key={`${p.id}-${k}`} value={String(v)}>{p.name} · {String(v)}</option>))}
          </select>
        </Field>
        <Field label="配音文本" hint="输入要转换为语音的文字，支持多句">
          <textarea className="input min-h-[160px] resize-y" placeholder="输入旁白或台词..." value={text} onChange={(e) => setText(e.target.value)} />
        </Field>
        <button className="btn-primary w-full" onClick={generate} disabled={generating}>
          {generating ? <Loader2 className="w-4 h-4 spin" /> : <Mic2 className="w-4 h-4" />} 生成配音
        </button>
        {providers.length === 0 && <p className="text-xs text-amber-500/80 mt-3">未检测到语音模型，请在「模型配置」中添加（如 ElevenLabs 或 OpenAI 兼容 TTS）。演示模式下会生成静音占位音频。</p>}
      </div>

      {/* 剧本台词 */}
      {script && <div className="card p-5 lg:col-span-1">
        <h3 className="font-semibold text-slate-100 mb-4">剧本台词 · {script.title}</h3>
        <div className="space-y-2 max-h-[520px] overflow-y-auto">
          {script.shots.filter((s) => s.dialogue).length === 0 ? <div className="text-sm text-slate-500">剧本中没有台词</div> :
            script.shots.filter((s) => s.dialogue).map((s) => <button key={s.id} onClick={() => dubShot(s.dialogue, s.scene || `镜头${s.index}`)} className="w-full text-left p-3 rounded-lg bg-panel2 hover:border-brand/50 border border-transparent transition">
              <div className="text-xs text-cyan mb-1">镜头 {s.index} · {s.scene}</div>
              <div className="text-sm text-slate-300">{s.dialogue}</div>
            </button>)}
        </div>
      </div>}

      {/* 配音列表 */}
      <div className="lg:col-span-1">
        <h3 className="font-semibold text-slate-100 mb-4">已生成配音 · {voices.length}</h3>
        {voices.length === 0 ? <div className="card p-8 text-center"><Volume2 className="w-8 h-8 text-slate-600 mx-auto mb-2" /><div className="text-sm text-slate-500">还没有配音</div></div> :
          <div className="space-y-3">{voices.map((v) => <div key={v.id} className="card p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="font-medium text-slate-200 truncate">{v.name}</div>
              <button className="text-slate-600 hover:text-red-400" onClick={() => remove(v.id)}><Trash2 className="w-4 h-4" /></button>
            </div>
            {v.character && <div className="text-xs text-cyan mb-2">角色：{v.character}</div>}
            <div className="text-xs text-slate-500 line-clamp-2 mb-3">{v.text}</div>
            {v.audioUrl && <audio src={v.audioUrl} controls className="w-full" />}
          </div>)}</div>}
      </div>
    </div>
  </div>;
}
