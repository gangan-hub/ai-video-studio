import type { Router } from 'express';
import { asyncRouter } from './wrap.js';
import { all, insert, update, remove, find, setSettings, getDb, uid } from '../db.js';
import { ValidationError } from '../errors.js';
import { providerTemplates } from '../gateway/index.js';
import type { ProviderConfig } from '../types.js';

export const providersRouter = asyncRouter();

// 不返回完整 apiKey，仅返回是否已配置 + 后4位
function mask(p: ProviderConfig) {
  return { ...p, apiKeySet: !!p.apiKey, apiKeyTail: p.apiKey ? p.apiKey.slice(-4) : '', apiKey: undefined };
}

providersRouter.get('/', (_req, res) => {
  res.json(all('providers').map(mask));
});

providersRouter.get('/templates', (_req, res) => {
  res.json(providerTemplates);
});

providersRouter.post('/', (req, res) => {
  const { name, kind, baseUrl, apiKey, models, enabled } = req.body;
  if (!name?.trim()) throw new ValidationError('模型名称不能为空');
  const p: ProviderConfig = {
    id: uid('prov_'), name: name.trim(), kind: kind || 'custom',
    baseUrl: baseUrl || '', apiKey: apiKey || '', models: models || {},
    enabled: enabled !== false, createdAt: new Date().toISOString(),
  };
  insert('providers', p);
  res.status(201).json(mask(p));
});

providersRouter.patch('/:id', (req, res) => {
  const patch = { ...req.body };
  // apiKey 传空字符串表示不修改
  if ('apiKey' in patch && (!patch.apiKey || patch.apiKey === '****')) delete patch.apiKey;
  const updated = update('providers', req.params.id, patch);
  if (!updated) throw new ValidationError('模型配置不存在');
  res.json(mask(updated as ProviderConfig));
});

providersRouter.delete('/:id', (req, res) => {
  remove('providers', req.params.id);
  res.json({ ok: true });
});

providersRouter.get('/settings', (_req, res) => {
  res.json(getDb().settings);
});

providersRouter.post('/settings', (req, res) => {
  setSettings(req.body);
  res.json(getDb().settings);
});
