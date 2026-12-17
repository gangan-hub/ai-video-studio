import React, { useEffect, useState } from 'react';
import { FolderOpen, Image as ImageIcon, ScrollText, Users, Mic2, Music2, Video, Plus, Upload, Trash2, UploadCloud, Eye, Layers } from 'lucide-react';
import { endpoints, type Asset } from '../api';
import { useStore } from '../store';
import { useScript } from '../useScript';
import { PageHeader, Modal, Field, EmptyState, Badge } from '../components/ui';

type Filter = 'all' | 'image' | 'script' | 'character' | 'character-stage' | 'voice' | 'sfx' | 'video';

const typeMeta: Record<string, { label: string; icon: any; color: string }> = {
  image: { label: '图片', icon: ImageIcon, color: 'text-cyan' },
  script: { label: '剧本', icon: ScrollText, color: 'text-brand' },
  character: { label: '人物三视图', icon: Users, color: 'text-pink' },
  'character-stage': { label: '人物形象阶段', icon: Layers, color: 'text-violet-400' },
  voice: { label: '语音素材', icon: Mic2, color: 'text-emerald-400' },
  sfx: { label: '特效音', icon: Music2, color: 'text-amber-400' },
  video: { label: '视频', icon: Video, color: 'text-rose-400' },
};

export default function Assets() {
  const { toast } = useStore();
  const { project } = useStore();
  const { script } = useScript();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [addType, setAddType] = useState<string>('character');
  const [form, setForm] = useState<any>({ name: '', characterName: '', stage: '', views: [], note: '', tags: '' });
  const [preview, setPreview] = useState<Asset | null>(null);
  const [uploading, setUploading] = useState(false);

  const load = () => {
    const params: any = {};
    if (project) params.projectId = project.id;
    endpoints.assets.list(params).then(setAssets).catch(() => {});
  };
  useEffect(() => { load(); }, [project]);

  const filtered = filter === 'all' ? assets : assets.filter((a) => a.type === filter);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    if (!project) return toast('请先选择项目', 'error');
    setUploading(true);
    let ok = 0;
    for (const file of Array.from(files)) {
      try {
        const fd = new FormData();
        fd.append('file', file); fd.append('projectId', project.id);
        await endpoints.assets.upload(fd); ok++;
      } catch { /* 单文件失败继续 */ }
    }
    setUploading(false); toast(`已上传 ${ok} 个文件`, 'success'); load();
  };

  const saveAsset = async () => {
    if (!form.name?.trim()) return toast('请输入名称', 'error');
    try {
      await endpoints.assets.create({
        projectId: project?.id || '', type: addType, name: form.name,
        characterName: form.characterName || undefined, stage: form.stage || undefined,
        views: form.views.filter(Boolean), note: form.note,
        tags: form.tags ? form.tags.split(',').map((x: string) => x.trim()).filter(Boolean) : [],
      });
      toast('素材已保存', 'success'); setShowAdd(false);
      setForm({ name: '', characterName: '', stage: '', views: [], note: '', tags: '' }); load();
    } catch (e: any) { toast(e.message, 'error'); }
  };

  const remove = async (id: string) => {
    try { await endpoints.assets.delete(id); toast('素材已删除', 'success'); setPreview(null); load(); }
    catch (e: any) { toast(e.message, 'error'); }
  };

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: '全部' }, { key: 'image', label: '图片' }, { key: 'script', label: '剧本' },
    { key: 'character', label: '人物三视图' }, { key: 'character-stage', label: '形象阶段' },
    { key: 'voice', label: '语音' }, { key: 'sfx', label: '特效音' }, { key: 'video', label: '视频' },
  ];

  const isCharacterType = addType === 'character' || addType === 'character-stage';

  return <div className="fade-in">
    <PageHeader title="素材库" desc="集中管理剧本、镜头图、人物三视图、形象变化、语音与特效音素材"
      actions={<>
        <label className="btn-ghost cursor-pointer">
          {uploading ? <UploadCloud className="w-4 h-4 animate-pulse" /> : <Upload className="w-4 h-4" />} 上传文件
          <input type="file" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
        </label>
        <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus className="w-4 h-4" /> 新增素材</button>
      </>} />

    {/* 筛选 */}
    <div className="flex flex-wrap gap-2 mb-5">
      {filters.map((f) => <button key={f.key} onClick={() => setFilter(f.key)} className={`px-3.5 py-1.5 rounded-lg text-sm transition ${filter === f.key ? 'bg-brand text-white' : 'bg-panel2 text-slate-400 hover:text-slate-200 border border-line'}`}>{f.label}</button>)}
    </div>

    {filtered.length === 0 ? <div className="card p-12 text-center">
      <FolderOpen className="w-10 h-10 text-slate-600 mx-auto mb-3" />
      <div className="text-slate-300 mb-1">该分类暂无素材</div>
      <div className="text-sm text-slate-500 mb-5">上传文件，或新增人物三视图 / 形象阶段等结构化素材</div>
      <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus className="w-4 h-4" /> 新增素材</button>
    </div> : <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {filtered.map((a) => { const meta = typeMeta[a.type] || { label: a.type, icon: FolderOpen, color: 'text-slate-400' }; const I = meta.icon; return (
        <div key={a.id} className="card overflow-hidden hover:border-brand/40 transition cursor-pointer group" onClick={() => setPreview(a)}>
          <div className="aspect-video bg-ink flex items-center justify-center overflow-hidden relative">
            {a.url && /\.(png|jpg|jpeg|gif|webp|svg)/i.test(a.url) ? <img src={a.url} className="w-full h-full object-cover" alt="" /> :
             a.views?.[0] ? <img src={a.views[0]} className="w-full h-full object-cover" alt="" /> :
             a.audioUrl ? <Music2 className={`w-10 h-10 ${meta.color}`} /> : <I className={`w-10 h-10 ${meta.color}`} />}
            <span className={`absolute top-2 left-2 tag bg-black/60 text-xs border border-white/10 ${meta.color}`}>{meta.label}</span>
          </div>
          <div className="p-3">
            <div className="font-medium text-slate-100 truncate text-sm">{a.name}</div>
            {a.characterName && <div className="text-xs text-pink mt-1">角色：{a.characterName}</div>}
            {a.stage && <div className="text-xs text-violet-400 mt-1">阶段：{a.stage}</div>}
            {a.views && a.views.length > 0 && <div className="text-xs text-slate-600 mt-1">{a.views.length} 张视图</div>}
          </div>
        </div>
      ); })}
    </div>}

    {/* 新增素材弹窗 */}
    <Modal open={showAdd} onClose={() => setShowAdd(false)} title="新增素材">
      <Field label="素材类型">
        <select className="input" value={addType} onChange={(e) => setAddType(e.target.value)}>
          {Object.entries(typeMeta).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </Field>
      <Field label="名称"><input className="input" placeholder="素材名称" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
      {isCharacterType && <>
        <div className="grid grid-cols-2 gap-3">
          <Field label="角色名"><input className="input" placeholder="如：林雨" value={form.characterName} onChange={(e) => setForm({ ...form, characterName: e.target.value })} /></Field>
          <Field label={addType === 'character-stage' ? '阶段名' : '备注'}><input className="input" placeholder={addType === 'character-stage' ? '如：成年期 / 战后' : '可选'} value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })} /></Field>
        </div>
        <Field label="三视图 URL（正面/侧面/背面，每行一个）" hint="可先上传图片到素材库，再粘贴其 URL 到这里关联">
          <textarea className="input min-h-[80px]" placeholder="https://...&#10;https://...&#10;https://..." value={form.views.join('\n')} onChange={(e) => setForm({ ...form, views: e.target.value.split('\n').map((x) => x.trim()) })} />
        </Field>
      </>}
      {!isCharacterType && <Field label="素材 URL 或 base64"><input className="input" placeholder="图片/音频/视频链接" value={form.views[0] || ''} onChange={(e) => setForm({ ...form, views: [e.target.value] })} /></Field>}
      <Field label="标签（逗号分隔）"><input className="input" placeholder="主角, 冷色调, 雨夜" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} /></Field>
      <Field label="备注"><textarea className="input min-h-[60px]" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></Field>
      <div className="flex justify-end gap-3 mt-4"><button className="btn-ghost" onClick={() => setShowAdd(false)}>取消</button><button className="btn-primary" onClick={saveAsset}>保存素材</button></div>
    </Modal>

    {/* 预览弹窗 */}
    <Modal open={!!preview} onClose={() => setPreview(null)} title={preview?.name || '素材详情'} width="max-w-3xl">
      {preview && <div>
        {preview.views && preview.views.length > 0 && <div className="grid grid-cols-3 gap-2 mb-4">
          {preview.views.map((v, i) => <img key={i} src={v} className="w-full aspect-square object-cover rounded-lg bg-ink" alt={`视图${i + 1}`} />)}
        </div>}
        {preview.url && /\.(png|jpg|jpeg|gif|webp|svg)/i.test(preview.url) && <img src={preview.url} className="w-full rounded-lg bg-ink mb-4" alt="" />}
        {preview.url && /\.(mp3|wav|m4a|aac|ogg)/i.test(preview.url) && <audio src={preview.url} controls className="w-full mb-4" />}
        {preview.url && /\.(mp4|webm|mov)/i.test(preview.url) && <video src={preview.url} controls className="w-full rounded-lg mb-4" />}
        <div className="space-y-2 text-sm">
          <div><span className="text-slate-500">类型：</span><span className="text-slate-200">{typeMeta[preview.type]?.label || preview.type}</span></div>
          {preview.characterName && <div><span className="text-slate-500">角色：</span><span className="text-slate-200">{preview.characterName}</span></div>}
          {preview.stage && <div><span className="text-slate-500">阶段：</span><span className="text-slate-200">{preview.stage}</span></div>}
          {preview.note && <div><span className="text-slate-500">备注：</span><span className="text-slate-200">{preview.note}</span></div>}
          <div className="flex gap-1.5 flex-wrap pt-1">{preview.tags.map((t) => <Badge key={t} color="gray">{t}</Badge>)}</div>
        </div>
        <div className="flex justify-end gap-3 mt-6"><button className="btn-danger" onClick={() => remove(preview.id)}><Trash2 className="w-4 h-4" /> 删除</button></div>
      </div>}
    </Modal>
  </div>;
}
