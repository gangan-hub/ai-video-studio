import type { Router } from 'express';
import { asyncRouter } from './wrap.js';
import { all, insert, update, remove, find, uid } from '../db.js';
import { NotFoundError, ValidationError } from '../errors.js';
import type { Script, Shot } from '../types.js';
import { chat } from '../gateway/index.js';
import { fullUrl } from './helpers.js';

export const scriptsRouter = asyncRouter();

function decorate(req: any, s: Script) {
  return {
    ...s,
    shots: s.shots.map((sh) => ({
      ...sh,
      imageUrl: fullUrl(req, sh.imageUrl),
      videoUrl: fullUrl(req, sh.videoUrl),
    })),
  };
}

scriptsRouter.get('/', (req, res) => {
  const projectId = req.query.projectId as string | undefined;
  let list = [...all('scripts')];
  if (projectId) list = list.filter((s) => s.projectId === projectId);
  list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  res.json(list.map((s) => decorate(req, s)));
});

scriptsRouter.get('/:id', (req, res) => {
  const s = find('scripts', (x) => x.id === req.params.id);
  if (!s) throw new NotFoundError('剧本');
  res.json(decorate(req, s));
});

// AI 生成剧本
scriptsRouter.post('/generate', async (req, res) => {
  const { projectId, prompt, style, sceneCount, providerId } = req.body;
  if (!prompt?.trim()) throw new ValidationError('请输入剧本创意');
  const count = Math.min(30, Math.max(2, Number(sceneCount) || 6));
  const systemPrompt = `你是一名专业的影视编剧和分镜师。请根据用户创意创作一个分镜剧本。
严格输出 JSON 格式（不要 markdown 代码块），结构如下：
{
  "title": "剧本标题",
  "synopsis": "100字以内剧情梗概",
  "style": "视觉风格描述",
  "shots": [
    { "scene": "场景/地点", "description": "画面描述，适合AI绘图，具体描述人物、环境、光线、镜头", "dialogue": "台词或旁白", "duration": 5 }
  ]
}
必须生成恰好 ${count} 个镜头。duration 为整数秒数(3-8)。只输出 JSON。`;
  const userContent = `创意：${prompt}\n视觉风格偏好：${style || '电影感写实'}`;
  const result = await chat(
    [{ role: 'system', content: systemPrompt }, { role: 'user', content: userContent }],
    { providerId, task: 'AI 生成剧本', projectId }
  );
  res.json({ raw: result.content, _demo: result._demo, _cost: result._cost });
});

// 小说导入转剧本
scriptsRouter.post('/from-novel', async (req, res) => {
  const { projectId, novelText, style, sceneCount, providerId } = req.body;
  if (!novelText?.trim()) throw new ValidationError('请输入小说文本');
  const count = Math.min(30, Math.max(2, Number(sceneCount) || 8));
  const systemPrompt = `你是一名专业影视改编编剧。将下面的小说文本改编成分镜剧本。
严格输出 JSON 格式（不要 markdown 代码块），结构如下：
{
  "title": "剧本标题",
  "synopsis": "100字以内剧情梗概",
  "style": "视觉风格描述",
  "shots": [
    { "scene": "场景/地点", "description": "画面描述，适合AI绘图", "dialogue": "台词或旁白", "duration": 5 }
  ]
}
必须生成恰好 ${count} 个镜头，覆盖小说主要情节。duration 为整数秒数(3-8)。只输出 JSON。`;
  const result = await chat(
    [{ role: 'system', content: systemPrompt }, { role: 'user', content: `小说文本：\n${novelText.slice(0, 12000)}` }],
    { providerId, task: '小说转剧本', projectId }
  );
  res.json({ raw: result.content, _demo: result._demo, _cost: result._cost });
});

// 保存剧本（前端解析 AI 返回的 JSON 后提交保存）
scriptsRouter.post('/', (req, res) => {
  const { projectId, title, synopsis, style, source, originalText, shots } = req.body;
  if (!projectId) throw new ValidationError('缺少项目');
  if (!title?.trim()) throw new ValidationError('剧本标题不能为空');
  const now = new Date().toISOString();
  const normalizedShots: Shot[] = (shots || []).map((sh: any, i: number) => ({
    id: uid('shot_'),
    scriptId: '',
    index: i + 1,
    scene: sh.scene || '',
    description: sh.description || '',
    dialogue: sh.dialogue || '',
    duration: Number(sh.duration) || 5,
    imageUrl: sh.imageUrl,
    videoUrl: sh.videoUrl,
    videoStatus: 'idle',
  }));
  const script: Script = {
    id: uid('scr_'), projectId, title: title.trim(), synopsis: synopsis || '',
    style: style || '', source: source || 'ai', originalText,
    shots: normalizedShots, createdAt: now, updatedAt: now,
  };
  script.shots.forEach((s) => (s.scriptId = script.id));
  insert('scripts', script);
  res.status(201).json(decorate(req, script));
});

scriptsRouter.patch('/:id', (req, res) => {
  const patch = { ...req.body, updatedAt: new Date().toISOString() };
  const updated = update('scripts', req.params.id, patch);
  if (!updated) throw new NotFoundError('剧本');
  res.json(decorate(req, updated as Script));
});

// 更新单个镜头（图片/视频结果回填）
scriptsRouter.patch('/:id/shots/:shotId', (req, res) => {
  const s = find('scripts', (x) => x.id === req.params.id);
  if (!s) throw new NotFoundError('剧本');
  const idx = s.shots.findIndex((sh) => sh.id === req.params.shotId);
  if (idx < 0) throw new NotFoundError('镜头');
  s.shots[idx] = { ...s.shots[idx], ...req.body };
  s.updatedAt = new Date().toISOString();
  update('scripts', s.id, { shots: s.shots, updatedAt: s.updatedAt });
  res.json(decorate(req, s));
});

scriptsRouter.delete('/:id', (req, res) => {
  if (!remove('scripts', req.params.id)) throw new NotFoundError('剧本');
  res.json({ ok: true });
});
