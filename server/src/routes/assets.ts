import type { Router } from 'express';
import { asyncRouter } from './wrap.js';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { config } from '../config.js';
import { all, insert, update, remove, find, uid } from '../db.js';
import { NotFoundError } from '../errors.js';
import { fullUrl } from './helpers.js';
import type { Asset } from '../types.js';

export const assetsRouter = asyncRouter();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, config.uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).slice(0, 10) || '.bin';
    cb(null, `${uid('file_')}${ext}`);
  },
});
const upload = multer({ storage, limits: { fileSize: config.maxUploadMB * 1024 * 1024 } });
export { upload };

function decorate(req: any, a: Asset) {
  return { ...a, url: fullUrl(req, a.url), views: a.views?.map((v) => fullUrl(req, v)) };
}

assetsRouter.get('/', (req, res) => {
  const { projectId, type } = req.query as Record<string, string | undefined>;
  let list = [...all('assets')];
  if (projectId) list = list.filter((a) => a.projectId === projectId);
  if (type) list = list.filter((a) => a.type === type);
  list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(list.map((a) => decorate(req, a)));
});

assetsRouter.post('/', (req, res) => {
  const data = req.body;
  if (!data.name?.trim()) throw new Error('素材名称不能为空');
  const asset: Asset = {
    id: uid('asset_'), projectId: data.projectId || '', type: data.type || 'image',
    name: data.name.trim(), url: data.url, characterName: data.characterName,
    stage: data.stage, views: data.views, voiceText: data.voiceText,
    tags: Array.isArray(data.tags) ? data.tags : [], note: data.note,
    createdAt: new Date().toISOString(),
  };
  insert('assets', asset);
  res.status(201).json(decorate(req, asset));
});

// 上传文件并登记为素材
assetsRouter.post('/upload', upload.single('file'), (req, res) => {
  const file = req.file;
  if (!file) throw new Error('未上传文件');
  const relUrl = `/uploads/${path.basename(file.path)}`;
  const ext = path.extname(file.originalname).toLowerCase();
  let type = 'image';
  if (/\.(mp4|mov|webm|mkv)$/.test(ext)) type = 'video';
  else if (/\.(mp3|wav|m4a|aac|ogg)$/.test(ext)) type = 'voice';
  const asset: Asset = {
    id: uid('asset_'), projectId: (req.body.projectId as string) || '',
    type: (req.body.type as any) || type,
    name: (req.body.name as string) || file.originalname,
    url: relUrl, tags: (req.body.tags ? String(req.body.tags).split(',') : []),
    createdAt: new Date().toISOString(),
  };
  insert('assets', asset);
  res.status(201).json(decorate(req, asset));
});

assetsRouter.patch('/:id', (req, res) => {
  const a = find('assets', (x) => x.id === req.params.id);
  if (!a) throw new NotFoundError('素材');
  const updated = update('assets', a.id, req.body) as Asset | undefined;
  res.json(decorate(req, updated || a));
});

assetsRouter.delete('/:id', (req, res) => {
  if (!remove('assets', req.params.id)) throw new NotFoundError('素材');
  res.json({ ok: true });
});
