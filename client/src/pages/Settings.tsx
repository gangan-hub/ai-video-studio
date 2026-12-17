import React, { useEffect, useState } from 'react';
import { Settings as SettingsIcon, Plus, Trash2, Key, Check, ShieldCheck, Bot, Image as ImageIcon, Video, Mic2, Puzzle } from 'lucide-react';
import { endpoints, type Provider } from '../api';
import { useStore } from '../store';
import { PageHeader, Modal, Field, Badge } from '../components/ui';

const capList: { key: string; label: string; icon: any }[] = [
  { key: 'chat', label: '大语言模型', icon: Bot },
  { key: 'image', label: '图片生成', icon: ImageIcon },
  { key: 'video', label: '视频生成', icon: Video },
  { key: 'tts', label: '语音生成', icon: Mic2 },
];

const kindLabels: Record<string, string> = {
  openai: 'OpenAI 兼容', kling: '可灵 Kling', jimeng: '即梦/火山', elevenlabs: 'ElevenLabs', custom: '自定义',
};

export default function Settings() {
  const { toast } = useStore();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>({});
  const [showAdd, setShowAdd] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<any>({ name: '', kind: 'openai', baseUrl: '', apiKey: '', models: {}, enabled: true });

  const load = () => {
    endpoints.providers.list().then(setProviders).catch(() => {});
    endpoints.providers.getSettings().then(setSettings).catch(() => {});
  };
  useEffect(() => { load(); endpoints.providers.templates().then(setTemplates).catch(() => {}); }, []);

  const openAdd = (tpl?: any) => {
    setEditId(null);
    setForm({
      name: tpl?.name || '', kind: tpl?.kind || 'openai', baseUrl: tpl?.baseUrl || '',
      apiKey: '', models: { ...(tpl?.defaultModels || {}) }, enabled: true,
    });
    setShowAdd(true);
  };

  const openEdit = (p: Provider) => {
    setEditId(p.id);
    setForm({ name: p.name, kind: p.kind, baseUrl: p.baseUrl, apiKey: '', models: { ...p.models }, enabled: p.enabled });
    setShowAdd(true);
  };

  const save = async () => {
    if (!form.name.trim()) return toast('请输入模型名称', 'error');
    try {
      if (editId) {
        const patch: any = { name: form.name, kind: form.kind, baseUrl: form.baseUrl, models: form.models, enabled: form.enabled };
        if (form.apiKey) patch.apiKey = form.apiKey;
        await endpoints.providers.update(editId, patch);
        toast('模型配置已更新', 'success');
      } else {
        await endpoints.providers.create(form);
        toast('模型配置已添加', 'success');
      }
      setShowAdd(false); load();
    } catch (e: any) { toast(e.message, 'error'); }
  };

  const remove = async (id: string) => {
    try { await endpoints.providers.delete(id); toast('配置已删除', 'success'); load(); }
    catch (e: any) { toast(e.message, 'error'); }
  };

  const toggle = async (p: Provider) => {
    await endpoints.providers.update(p.id, { enabled: !p.enabled }); load();
  };

  const setDefault = async (cap: string, providerId: string) => {
    const map: Record<string, string> = { chat: 'defaultChatProvider', image: 'defaultImageProvider', video: 'defaultVideoProvider', tts: 'defaultTtsProvider' };
    const next = { ...settings, [map[cap]]: providerId };
    await endpoints.providers.setSettings(next); setSettings(next); toast('默认模型已更新', 'success');
  };

  const defaultKeys: Record<string, string> = { chat: 'defaultChatProvider', image: 'defaultImageProvider', video: 'defaultVideoProvider', tts: 'defaultTtsProvider' };
  const capable = (cap: string) => providers.filter((p) => p.models[cap]);

  return <div className="fade-in">
    <PageHeader title="模型配置" desc="接入你自己的大模型 API 密钥，配置各能力使用的模型"
      actions={<button className="btn-primary" onClick={() => openAdd()}><Plus className="w-4 h-4" /> 添加模型</button>} />

    {/* 安全提示 */}
    <div className="flex items-start gap-3 bg-brand/10 border border-brand/30 rounded-xl p-4 mb-6">
      <ShieldCheck className="w-5 h-5 text-brand flex-shrink-0 mt-0.5" />
      <div className="text-sm text-slate-300">
        <div className="font-medium text-slate-100 mb-1">密钥安全说明</div>
        <div className="text-slate-400">API 密钥保存在本机后端（server/data/db.json），由后端代理调用模型，不会下发到浏览器。演示模式（无密钥）下会生成模拟内容，填入真实密钥后即调用真实模型。</div>
      </div>
    </div>

    {/* 默认模型分配 */}
    <div className="card p-5 mb-6">
      <h3 className="font-semibold text-slate-100 mb-4">默认模型分配</h3>
      <div className="grid md:grid-cols-2 gap-4">
        {capList.map((c) => { const I = c.icon; return <div key={c.key} className="flex items-center gap-3">
          <I className="w-4 h-4 text-slate-500 flex-shrink-0" />
          <label className="text-sm text-slate-300 w-24 flex-shrink-0">{c.label}</label>
          <select className="input py-1.5 flex-1" value={settings[defaultKeys[c.key]] || ''} onChange={(e) => setDefault(c.key, e.target.value)}>
            <option value="">自动选择</option>
            {capable(c.key).map((p) => <option key={p.id} value={p.id}>{p.name} · {p.models[c.key]}</option>)}
          </select>
        </div>; })}
      </div>
    </div>

    {/* 快速添加模板 */}
    <div className="mb-6">
      <div className="text-sm text-slate-400 mb-3 flex items-center gap-2"><Puzzle className="w-4 h-4" /> 快速添加（点击展开配置）</div>
      <div className="flex flex-wrap gap-2">
        {templates.map((t) => <button key={t.kind} className="btn-ghost text-sm" onClick={() => openAdd(t)}><Plus className="w-3.5 h-3.5" /> {t.name}</button>)}
      </div>
    </div>

    {/* 配置列表 */}
    <h3 className="font-semibold text-slate-100 mb-3">已配置模型 · {providers.length}</h3>
    {providers.length === 0 ? <div className="card p-10 text-center text-slate-500 text-sm">还没有模型配置，点击「添加模型」开始</div> :
      <div className="space-y-3">{providers.map((p) => <div key={p.id} className="card p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-semibold text-slate-100">{p.name}</span>
              <Badge color={p.enabled ? 'green' : 'gray'}>{p.enabled ? '已启用' : '已禁用'}</Badge>
              <Badge color="gray">{kindLabels[p.kind] || p.kind}</Badge>
              {p.apiKeySet ? <Badge color="green"><Key className="w-3 h-3" /> 密钥已配置 ····{p.apiKeyTail}</Badge> : <Badge color="yellow">演示模式</Badge>}
            </div>
            <div className="text-xs text-slate-600 mb-3">{p.baseUrl || '未设置 Base URL'}</div>
            <div className="flex flex-wrap gap-2">
              {capList.filter((c) => p.models[c.key]).map((c) => <span key={c.key} className="tag bg-panel2 border border-line text-slate-400">{c.label}: <span className="text-cyan">{p.models[c.key]}</span></span>)}
            </div>
          </div>
          <div className="flex gap-2">
            <button className="btn-ghost text-xs" onClick={() => toggle(p)}>{p.enabled ? '禁用' : '启用'}</button>
            <button className="btn-ghost text-xs" onClick={() => openEdit(p)}>编辑</button>
            <button className="btn-danger text-xs" onClick={() => remove(p.id)}><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      </div>)}</div>}

    {/* 添加/编辑弹窗 */}
    <Modal open={showAdd} onClose={() => setShowAdd(false)} title={editId ? '编辑模型配置' : '添加模型配置'}>
      <Field label="配置名称"><input className="input" placeholder="如：我的 OpenAI / 可灵账号" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
      <div className="grid md:grid-cols-2 gap-3">
        <Field label="服务商类型">
          <select className="input" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
            {templates.length ? templates.map((t) => <option key={t.kind} value={t.kind}>{t.name}</option>) :
              ['openai', 'kling', 'jimeng', 'elevenlabs', 'custom'].map((k) => <option key={k} value={k}>{kindLabels[k]}</option>)}
          </select>
        </Field>
        <Field label="Base URL" hint="OpenAI 兼容接口通常以 /v1 结尾"><input className="input" placeholder="https://api.openai.com/v1" value={form.baseUrl} onChange={(e) => setForm({ ...form, baseUrl: e.target.value })} /></Field>
      </div>
      <Field label="API Key" hint={editId ? '留空表示不修改现有密钥' : '密钥仅保存在本机后端'}>
        <input className="input" type="password" placeholder="sk-..." value={form.apiKey} onChange={(e) => setForm({ ...form, apiKey: e.target.value })} />
      </Field>
      <div className="border-t border-line pt-4 mt-2">
        <div className="text-xs text-slate-400 mb-3">各能力使用的模型名称（填了才启用该能力）</div>
        <div className="grid md:grid-cols-2 gap-3">
          {capList.map((c) => { const Icon = c.icon; return <div key={c.key}><label className="label flex items-center gap-1.5"><Icon className="w-3.5 h-3.5" /> {c.label}</label>
            <input className="input" placeholder={c.key === 'chat' ? 'gpt-4o-mini' : c.key === 'image' ? 'gpt-image-1' : c.key === 'video' ? 'kling-v1' : 'tts-1'} value={form.models[c.key] || ''} onChange={(e) => setForm({ ...form, models: { ...form.models, [c.key]: e.target.value } })} />
          </div>; })}
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm text-slate-300 mt-4 cursor-pointer">
        <input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} className="accent-brand" /> 启用此配置
      </label>
      <div className="flex justify-end gap-3 mt-6">
        <button className="btn-ghost" onClick={() => setShowAdd(false)}>取消</button>
        <button className="btn-primary" onClick={save}><Check className="w-4 h-4" /> 保存配置</button>
      </div>
    </Modal>
  </div>;
}
