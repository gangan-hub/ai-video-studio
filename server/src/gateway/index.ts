// 统一模型网关：按能力路由到 provider，含演示模式与自动扣费记账。
import type { Capability, ProviderConfig, BillingRecord } from '../types.js';
import { getDb, insert, uid, find } from '../db.js';
import { ConfigError } from '../errors.js';
import { logger } from '../logger.js';
import * as P from './providers.js';

export function resolveProvider(cap: Capability, explicitId?: string): ProviderConfig | undefined {
  const db = getDb();
  if (explicitId) {
    const p = find('providers', (x) => x.id === explicitId && x.enabled);
    if (!p) throw new ConfigError(`模型配置 ${explicitId} 不存在或未启用`);
    return p;
  }
  const settingsKey = ({
    chat: 'defaultChatProvider', image: 'defaultImageProvider',
    video: 'defaultVideoProvider', tts: 'defaultTtsProvider',
  } as const)[cap];
  const prefId = db.settings[settingsKey];
  if (prefId) {
    const p = find('providers', (x) => x.id === prefId && x.enabled && !!x.models[cap]);
    if (p) return p;
  }
  return db.providers.find((p) => p.enabled && p.models[cap]);
}

function isDemo(p: ProviderConfig) {
  return !p.apiKey || p.apiKey.trim() === '' || p.baseUrl.includes('demo');
}

function bill(rec: Omit<BillingRecord, 'id' | 'timestamp'>) {
  return insert('billing', { id: uid('bill_'), timestamp: new Date().toISOString(), ...rec });
}

// ---------- Chat ----------
export async function chat(messages: { role: string; content: string }[], opts: { providerId?: string; model?: string; task?: string; projectId?: string } = {}) {
  const p = resolveProvider('chat', opts.providerId);
  if (!p) throw new ConfigError('未配置大语言模型，请在「模型配置」中添加');
  if (isDemo(p)) return demoChat(messages, opts);
  const result = await P.callChat(p, messages, opts.model);
  bill({ provider: p.name, capability: 'chat', model: opts.model || p.models.chat || '', task: opts.task || 'LLM 生成', units: result.units, unitLabel: result.unitLabel, cost: result.cost, status: 'success', projectId: opts.projectId });
  return { ...result.data, _demo: false, _cost: result.cost };
}

function demoChat(messages: { role: string; content: string }[], opts: any) {
  const last = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
  // system 提示词里包含"分镜剧本/JSON格式"即为剧本生成任务
  const allText = messages.map((m) => m.content).join('\n');
  const isToScript = /分镜剧本|改编成分镜|输出 JSON|严格输出 JSON/.test(allText) || /分镜|剧本|镜头|脚本/.test(last);
  let content: string;
  if (isToScript) {
    content = JSON.stringify({
      title: '示例剧本：雨夜的重逢',
      synopsis: '都市爱情题材。分手三年后，男女主角在同一场暴雨中于旧地铁站重逢，压抑的情感再度被唤醒。',
      style: '电影感写实风格，冷色调，霓虹光影',
      shots: [
        { scene: '旧地铁站入口', description: '雨夜，霓虹灯倒映在积水中，男主撑黑伞伫立', dialogue: '（旁白）这座城市，总在雨天显得格外温柔。', duration: 5 },
        { scene: '站台', description: '列车进站，女主走出，抬头与男主视线交汇', dialogue: '女：好久不见。', duration: 6 },
        { scene: '台阶', description: '两人沉默相对，雨水顺着伞沿滴落，特写眼神', dialogue: '男：你，还是老样子。', duration: 5 },
        { scene: '站外', description: '两人并肩走入雨中，背影渐远，镜头拉高', dialogue: '（旁白）有些重逢，是故事的另一场开始。', duration: 6 },
      ],
    }, null, 2);
  } else {
    content = '【演示模式】这是大语言模型的模拟返回。在「模型配置」中填入真实 API Key 后即可调用真实大模型。\n\n您的输入长度：' + last.length + ' 字。';
  }
  const cost = 0;
  bill({ provider: '演示模式', capability: 'chat', model: 'demo', task: opts.task || 'LLM 生成', units: 0, unitLabel: 'tokens', cost, status: 'success', projectId: opts.projectId });
  return { content, usage: {}, _demo: true, _cost: cost };
}

// ---------- Image ----------
export async function generateImage(prompt: string, opts: { providerId?: string; size?: string; n?: number; task?: string; projectId?: string } = {}) {
  const p = resolveProvider('image', opts.providerId);
  if (!p) throw new ConfigError('未配置图片生成模型，请在「模型配置」中添加');
  if (isDemo(p)) return demoImage(prompt, opts);
  const result = await P.callImage(p, prompt, { size: opts.size, n: opts.n });
  bill({ provider: p.name, capability: 'image', model: p.models.image || '', task: opts.task || '镜头画面生成', units: result.units, unitLabel: result.unitLabel, cost: result.cost, status: 'success', projectId: opts.projectId });
  return { ...result.data, _demo: false, _cost: result.cost };
}

function demoImage(prompt: string, opts: any) {
  // 演示图：用 SVG data URI 生成带提示词的占位画面
  const safe = prompt.replace(/[<>&"]/g, '').slice(0, 60);
  const hue = Math.abs(hashCode(prompt)) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="288"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},60%,35%)"/><stop offset="1" stop-color="hsl(${(hue + 60) % 360},55%,18%)"/></linearGradient></defs><rect width="512" height="288" fill="url(#g)"/><circle cx="400" cy="70" r="40" fill="rgba(255,255,255,.15)"/><text x="26" y="150" fill="#fff" font-family="sans-serif" font-size="20" opacity=".9">镜头画面</text><text x="26" y="182" fill="#fff" font-family="sans-serif" font-size="14" opacity=".75">${safe}</text><text x="26" y="265" fill="#fff" font-family="sans-serif" font-size="12" opacity=".55">演示模式 · 配置真实模型后生成实际画面</text></svg>`;
  const dataUri = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  const cost = 0;
  bill({ provider: '演示模式', capability: 'image', model: 'demo', task: opts.task || '镜头画面生成', units: 1, unitLabel: '张', cost, status: 'success', projectId: opts.projectId });
  return { images: [dataUri], _demo: true, _cost: cost };
}

// ---------- Video ----------
export async function generateVideo(prompt: string, opts: { providerId?: string; imageUrl?: string; duration?: number; task?: string; projectId?: string } = {}) {
  const p = resolveProvider('video', opts.providerId);
  if (!p) throw new ConfigError('未配置视频生成模型，请在「模型配置」中添加');
  if (isDemo(p)) return demoVideo(prompt, opts);
  const result = await P.callVideo(p, prompt, { imageUrl: opts.imageUrl, duration: opts.duration });
  bill({ provider: p.name, capability: 'video', model: p.models.video || '', task: opts.task || '视频生成', units: 1, unitLabel: '次', cost: result.cost, status: 'success', projectId: opts.projectId });
  return { remoteTaskId: result.remoteTaskId, raw: result.data, _demo: false, _cost: result.cost, providerId: p.id };
}

function demoVideo(prompt: string, opts: any) {
  const id = uid('demovid_');
  const taskId = `demo_${id}`;
  // 记录一个模拟的异步任务
  getDb(); // ensure loaded
  demoTaskStore.set(taskId, { prompt, createdAt: Date.now(), imageUrl: opts.imageUrl });
  const cost = 0;
  bill({ provider: '演示模式', capability: 'video', model: 'demo', task: opts.task || '视频生成', units: 1, unitLabel: '次', cost, status: 'success', projectId: opts.projectId });
  return { remoteTaskId: taskId, _demo: true, _cost: cost, providerId: 'demo' };
}

export const demoTaskStore = new Map<string, { prompt: string; createdAt: number; imageUrl?: string }>();

export async function queryVideo(providerId: string | undefined, remoteTaskId: string) {
  if (!providerId || providerId === 'demo' || remoteTaskId.startsWith('demo_')) {
    const info = demoTaskStore.get(remoteTaskId);
    const elapsed = info ? Date.now() - info.createdAt : 99999;
    // 演示任务 3 秒后完成
    if (elapsed > 3000) {
      return { status: 'success' as const, videoUrl: demoVideoDataUri(info?.prompt || ''), progress: 100, _demo: true };
    }
    return { status: 'pending' as const, progress: Math.min(95, Math.floor(elapsed / 30)), _demo: true };
  }
  const p = find('providers', (x) => x.id === providerId);
  if (!p) throw new ConfigError('视频任务对应的模型配置不存在');
  return P.queryVideoTask(p, remoteTaskId);
}

function demoVideoDataUri(prompt: string) {
  // 返回一个可播放的演示视频占位（用 SVG 动画近似，实际为图片形式的 data URI）
  const safe = prompt.replace(/[<>&"]/g, '').slice(0, 40);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#0f172a"/><text x="320" y="170" fill="#38bdf8" font-family="sans-serif" font-size="22" text-anchor="middle">▶ 演示视频</text><text x="320" y="205" fill="#94a3b8" font-family="sans-serif" font-size="14" text-anchor="middle">${safe}</text><text x="320" y="330" fill="#64748b" font-family="sans-serif" font-size="12" text-anchor="middle">配置真实视频模型后生成实际视频文件</text></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

// ---------- TTS ----------
export async function synthesize(text: string, opts: { providerId?: string; voiceId?: string; task?: string; projectId?: string } = {}) {
  const p = resolveProvider('tts', opts.providerId);
  if (!p) throw new ConfigError('未配置语音生成模型，请在「模型配置」中添加');
  if (isDemo(p)) {
    // 生成 1 秒静音 WAV，保证演示模式配音流程可跑通
    const sampleRate = 8000, seconds = 1;
    const dataLen = sampleRate * seconds * 2;
    const header = Buffer.alloc(44);
    header.write('RIFF', 0); header.writeUInt32LE(36 + dataLen, 4); header.write('WAVE', 8);
    header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20);
    header.writeUInt16LE(1, 22); header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(sampleRate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
    header.write('data', 36); header.writeUInt32LE(dataLen, 40);
    const wav = Buffer.concat([header, Buffer.alloc(dataLen)]);
    bill({ provider: '演示模式', capability: 'tts', model: 'demo', task: opts.task || '配音生成', units: 0, unitLabel: '字符', cost: 0, status: 'success', projectId: opts.projectId });
    return { audioBase64: wav.toString('base64'), contentType: 'audio/wav', _demo: true, _cost: 0 };
  }
  const result = await P.callTts(p, text, { voiceId: opts.voiceId });
  bill({ provider: p.name, capability: 'tts', model: p.models.tts || '', task: opts.task || '配音生成', units: result.units, unitLabel: result.unitLabel, cost: result.cost, status: 'success', projectId: opts.projectId });
  return { audioBase64: result.audioBase64, contentType: result.contentType, _demo: false, _cost: result.cost };
}

export function recordBilling(rec: Omit<BillingRecord, 'id' | 'timestamp'>) {
  return bill(rec);
}

function hashCode(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h;
}

export const providerTemplates = [
  { kind: 'openai', name: 'OpenAI 兼容', baseUrl: 'https://api.openai.com/v1', capabilities: ['chat', 'image', 'tts', 'video'] as Capability[], defaultModels: { chat: 'gpt-4o-mini', image: 'gpt-image-1', tts: 'tts-1' } },
  { kind: 'kling', name: '可灵 Kling', baseUrl: 'https://api-beijing.klingai.com', capabilities: ['video'] as Capability[], defaultModels: { video: 'kling-v1' } },
  { kind: 'jimeng', name: '即梦/火山', baseUrl: 'https://opensight.cn', capabilities: ['image', 'video'] as Capability[], defaultModels: {} },
  { kind: 'elevenlabs', name: 'ElevenLabs', baseUrl: 'https://api.elevenlabs.io', capabilities: ['tts'] as Capability[], defaultModels: { tts: '21m00Tcm4TlvDq8ikWAM' } },
  { kind: 'custom', name: '自定义 OpenAI 兼容', baseUrl: '', capabilities: ['chat', 'image', 'video', 'tts'] as Capability[], defaultModels: {} },
];
