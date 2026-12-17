// 图片生成 / 视频生成 / 任务查询 / 配音
import type { Router } from 'express';
import { asyncRouter } from './wrap.js';
import { generateImage, generateVideo, queryVideo, synthesize } from '../gateway/index.js';
import { ValidationError } from '../errors.js';
import { saveDataUri, fullUrl } from './helpers.js';

export const mediaRouter = asyncRouter();

// 生成镜头图片（可选落盘）
mediaRouter.post('/image', async (req, res) => {
  const { prompt, providerId, size, persist, projectId, task } = req.body;
  if (!prompt?.trim()) throw new ValidationError('画面提示词不能为空');
  const result = await generateImage(prompt, { providerId, size, task, projectId });
  let images = (result.images || []) as string[];
  if (persist) {
    images = images.map((img) => (img.startsWith('data:') ? saveDataUri(img, 'images') : img));
  }
  const host = req.headers.host || '';
  images = images.map((img) => (img.startsWith('data:') ? img : (img.startsWith('http') ? img : `http://${host}${img}`)));
  res.json({ images, _demo: result._demo, _cost: result._cost });
});

// 提交视频生成任务
mediaRouter.post('/video', async (req, res) => {
  const { prompt, imageUrl, providerId, duration, projectId, task } = req.body;
  if (!prompt?.trim() && !imageUrl) throw new ValidationError('请输入视频描述或提供图片');
  const result = await generateVideo(prompt || '根据图片生成视频', { imageUrl, providerId, duration, task, projectId });
  res.json({ remoteTaskId: result.remoteTaskId, _demo: result._demo, _cost: result._cost, providerId: result.providerId });
});

// 查询视频任务状态
mediaRouter.post('/video/query', async (req, res) => {
  const { providerId, remoteTaskId } = req.body;
  if (!remoteTaskId) throw new ValidationError('缺少任务ID');
  const result = await queryVideo(providerId, remoteTaskId);
  res.json(result);
});

// 配音 TTS
mediaRouter.post('/tts', async (req, res) => {
  const { text, providerId, voiceId, projectId, task, persist } = req.body;
  if (!text?.trim()) throw new ValidationError('配音文本不能为空');
  const result = await synthesize(text, { providerId, voiceId, task, projectId });
  let audioUrl = `data:${result.contentType};base64,${result.audioBase64}`;
  if (persist) audioUrl = saveDataUri(audioUrl, 'audio', 'mp3');
  audioUrl = fullUrl(req, audioUrl)!;
  res.json({ audioUrl, _demo: result._demo, _cost: result._cost });
});
