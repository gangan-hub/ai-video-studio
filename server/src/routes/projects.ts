import type { Router } from 'express';
import { asyncRouter } from './wrap.js';
import { all, insert, update, remove, find, uid } from '../db.js';
import { NotFoundError, ValidationError } from '../errors.js';
import type { Project, Script } from '../types.js';

export const projectsRouter = asyncRouter();

projectsRouter.get('/', (_req, res) => {
  const list = [...all('projects')].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  res.json(list);
});

projectsRouter.get('/:id', (req, res) => {
  const p = find('projects', (x) => x.id === req.params.id);
  if (!p) throw new NotFoundError('项目');
  res.json(p);
});

projectsRouter.post('/', (req, res) => {
  const { name, description } = req.body;
  if (!name?.trim()) throw new ValidationError('项目名称不能为空');
  const now = new Date().toISOString();
  const project: Project = { id: uid('proj_'), name: name.trim(), description, createdAt: now, updatedAt: now };
  insert('projects', project);
  res.status(201).json(project);
});

projectsRouter.patch('/:id', (req, res) => {
  const updated = update('projects', req.params.id, { ...req.body, updatedAt: new Date().toISOString() });
  if (!updated) throw new NotFoundError('项目');
  res.json(updated);
});

projectsRouter.delete('/:id', (req, res) => {
  const id = req.params.id;
  // 级联删除关联数据
  const scriptIds = new Set(all('scripts').filter((s) => s.projectId === id).map((s) => s.id));
  (all('scripts') as Script[]).filter((s) => s.projectId === id).forEach((s) => remove('scripts', s.id));
  all('assets').filter((a) => a.projectId === id).forEach((a) => remove('assets', a.id));
  all('voices').filter((v) => v.projectId === id).forEach((v) => remove('voices', v.id));
  remove('projects', id);
  res.json({ ok: true });
});
