import type { Router } from 'express';
import { asyncRouter } from './wrap.js';
import { all, insert, update, remove, find, uid } from '../db.js';
import { NotFoundError, ValidationError } from '../errors.js';
import { synthesize, recordBilling } from '../gateway/index.js';
import { saveDataUri, fullUrl } from './helpers.js';
import { config } from '../config.js';

export const voicesRouter = asyncRouter();

function decorate(req: any, v: any) {
  return { ...v, audioUrl: fullUrl(req, v.audioUrl) };
}

voicesRouter.get('/', (req, res) => {
  const projectId = req.query.projectId as string | undefined;
  let list = [...all('voices')];
  if (projectId) list = list.filter((v) => v.projectId === projectId);
  list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(list.map((v) => decorate(req, v)));
});

// 生成配音并保存为语音轨道
voicesRouter.post('/generate', async (req, res) => {
  const { projectId, name, text, character, providerId, voiceId } = req.body;
  if (!text?.trim()) throw new ValidationError('配音文本不能为空');
  const result = await synthesize(text, { providerId, voiceId, task: `配音-${character || name || '旁白'}`, projectId });
  let audioUrl = `data:${result.contentType};base64,${result.audioBase64}`;
  // 真实音频落盘；演示模式抛错不会走到这里
  audioUrl = saveDataUri(audioUrl, 'audio', 'mp3');
  const track = {
    id: uid('voice_'), projectId: projectId || '', name: name?.trim() || character || '配音',
    text, character, providerId, voiceId, audioUrl, createdAt: new Date().toISOString(),
  };
  insert('voices', track);
  res.status(201).json(decorate(req, track));
});

// 手动登记语音素材（上传的音频）
voicesRouter.post('/', (req, res) => {
  const track = { id: uid('voice_'), createdAt: new Date().toISOString(), ...req.body };
  insert('voices', track);
  res.status(201).json(decorate(req, track));
});

voicesRouter.patch('/:id', (req, res) => {
  const updated = update('voices', req.params.id, req.body);
  if (!updated) throw new NotFoundError('语音');
  res.json(decorate(req, updated));
});

voicesRouter.delete('/:id', (req, res) => {
  if (!remove('voices', req.params.id)) throw new NotFoundError('语音');
  res.json({ ok: true });
});
