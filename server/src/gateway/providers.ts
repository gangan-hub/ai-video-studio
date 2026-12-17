// 各 provider 的真实 HTTP 调用实现。
// 统一返回 { data, units, cost, remoteTaskId? }
import type { Capability, ProviderConfig } from '../types.js';
import { ProviderError } from '../errors.js';

export interface CallResult {
  data: any;
  units: number;
  unitLabel: string;
  cost: number;
  remoteTaskId?: string;
}

function authHeaders(p: ProviderConfig): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (p.kind === 'elevenlabs') {
    h['xi-api-key'] = p.apiKey;
  } else if (p.kind === 'jimeng') {
    // 即梦/火山：使用 Bearer token（用户填入 AccessToken）
    h['Authorization'] = `Bearer ${p.apiKey}`;
  } else {
    // openai / kling / custom 通用 Bearer
    h['Authorization'] = `Bearer ${p.apiKey}`;
  }
  return h;
}

async function request(url: string, options: RequestInit, provider: string): Promise<any> {
  let resp: Response;
  try {
    resp = await fetch(url, options);
  } catch (e) {
    throw new ProviderError(provider, '网络请求失败', String(e));
  }
  const text = await resp.text();
  let body: any;
  try { body = text ? JSON.parse(text) : {}; } catch { body = { raw: text }; }
  if (!resp.ok) {
    throw new ProviderError(provider, `HTTP ${resp.status}`, body);
  }
  return body;
}

// ---------- Chat（LLM 剧本生成）OpenAI 兼容协议 ----------
export async function callChat(p: ProviderConfig, messages: { role: string; content: string }[], model?: string): Promise<CallResult> {
  const base = p.baseUrl.replace(/\/$/, '');
  const url = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
  const useModel = model || p.models.chat || 'gpt-4o-mini';
  const body = await request(url, {
    method: 'POST',
    headers: authHeaders(p),
    body: JSON.stringify({ model: useModel, messages, temperature: 0.8 }),
  }, p.name);
  const content = body.choices?.[0]?.message?.content ?? '';
  const usage = body.usage ?? {};
  const units = (usage.total_tokens ?? 0) || Math.ceil(content.length / 2);
  return {
    data: { content, usage },
    units,
    unitLabel: 'tokens',
    cost: +(units * 0.00002).toFixed(6), // 估算，仅用于扣费记录
  };
}

// ---------- Image（图片生成）----------
export async function callImage(p: ProviderConfig, prompt: string, opts: { size?: string; n?: number } = {}): Promise<CallResult> {
  const base = p.baseUrl.replace(/\/$/, '');
  const useModel = p.models.image || 'gpt-image-1';
  const n = opts.n ?? 1;
  const size = opts.size || '1024x1024';

  // OpenAI images/generations 兼容协议
  const url = `${base}/images/generations`;
  const body = await request(url, {
    method: 'POST',
    headers: authHeaders(p),
    body: JSON.stringify({ model: useModel, prompt, n, size }),
  }, p.name);
  const images: string[] = (body.data ?? []).map((d: any) =>
    d.url || (d.b64_json ? `data:image/png;base64,${d.b64_json}` : '')
  ).filter(Boolean);
  return {
    data: { images, revisedPrompt: body.data?.[0]?.revised_prompt },
    units: images.length,
    unitLabel: '张',
    cost: +(images.length * 0.04).toFixed(4),
  };
}

// ---------- Video（视频生成，异步任务）----------
export async function callVideo(p: ProviderConfig, prompt: string, opts: { imageUrl?: string; duration?: number; model?: string } = {}): Promise<CallResult> {
  const base = p.baseUrl.replace(/\/$/, '');
  const useModel = opts.model || p.models.video || '';
  let submitUrl: string;
  let payload: any;

  if (p.kind === 'kling') {
    // 可灵文生视频/图生视频
    submitUrl = `${base}/v1/video/generations`;
    payload = {
      model_name: useModel || 'kling-v1',
      prompt,
      mode: 'std',
      duration: String(opts.duration || 5),
      ...(opts.imageUrl ? { image: opts.imageUrl } : {}),
    };
  } else if (p.kind === 'jimeng') {
    submitUrl = `${base}/video/generate`;
    payload = { model: useModel || 'seedance', prompt, duration: opts.duration || 5, ...(opts.imageUrl ? { image_url: opts.imageUrl } : {}) };
  } else {
    // 通用 OpenAI 风格视频提交
    submitUrl = `${base}/videos/generations`;
    payload = { model: useModel || 'sora-1', prompt, seconds: opts.duration || 5, ...(opts.imageUrl ? { image: opts.imageUrl } : {}) };
  }

  const body = await request(submitUrl, {
    method: 'POST',
    headers: authHeaders(p),
    body: JSON.stringify(payload),
  }, p.name);

  // 不同 provider 任务 id 字段不同
  const remoteTaskId = body.task_id || body.id || body.data?.task_id || body.data?.id;
  return {
    data: body,
    units: 1,
    unitLabel: '次',
    cost: 0.5, // 提交时预估
    remoteTaskId,
  };
}

// 查询视频任务状态，统一成 { status, videoUrl?, progress? }
export async function queryVideoTask(p: ProviderConfig, remoteTaskId: string): Promise<{ status: 'pending' | 'success' | 'failed'; videoUrl?: string; progress?: number; raw?: any }> {
  const base = p.baseUrl.replace(/\/$/, '');
  let url: string;
  if (p.kind === 'kling') url = `${base}/v1/video/generations/${remoteTaskId}`;
  else if (p.kind === 'jimeng') url = `${base}/video/generate/${remoteTaskId}`;
  else url = `${base}/videos/generations/${remoteTaskId}`;

  const body = await request(url, { method: 'GET', headers: authHeaders(p) }, p.name);
  const task = body.data ?? body.task ?? body;
  const rawStatus = String(task.status ?? task.state ?? '').toLowerCase();
  let status: 'pending' | 'success' | 'failed' = 'pending';
  if (['succeed', 'success', 'completed', 'done'].includes(rawStatus)) status = 'success';
  else if (['failed', 'error', 'cancelled'].includes(rawStatus)) status = 'failed';
  const videoUrl =
    task.video_url ||
    task.url ||
    task.videos?.[0]?.url ||
    task.output?.video_url ||
    task.data?.video_url;
  return { status, videoUrl, progress: task.progress, raw: body };
}

// ---------- TTS（语音合成）----------
export async function callTts(p: ProviderConfig, text: string, opts: { voiceId?: string; model?: string } = {}): Promise<CallResult & { audioBase64?: string; contentType?: string }> {
  if (p.kind === 'elevenlabs') {
    const base = p.baseUrl.replace(/\/$/, '');
    const voiceId = opts.voiceId || p.models.tts || '21m00Tcm4TlvDq8ikWAM';
    const url = `${base}/v1/text-to-speech/${voiceId}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'xi-api-key': p.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2' }),
    });
    if (!resp.ok) {
      const t = await resp.text();
      throw new ProviderError(p.name, `HTTP ${resp.status}`, t.slice(0, 500));
    }
    const buf = Buffer.from(await resp.arrayBuffer());
    const units = Math.ceil(text.length / 4);
    return {
      data: { bytes: buf.length },
      audioBase64: buf.toString('base64'),
      contentType: 'audio/mpeg',
      units,
      unitLabel: '字符',
      cost: +(units * 0.000015).toFixed(6),
    };
  }
  // OpenAI 兼容 audio/speech
  const base = p.baseUrl.replace(/\/$/, '');
  const url = `${base}/audio/speech`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: authHeaders(p),
    body: JSON.stringify({ model: p.models.tts || 'tts-1', input: text, voice: opts.voiceId || 'alloy', response_format: 'mp3' }),
  });
  if (!resp.ok) {
    const t = await resp.text();
    throw new ProviderError(p.name, `HTTP ${resp.status}`, t.slice(0, 500));
  }
  const buf = Buffer.from(await resp.arrayBuffer());
  return {
    data: { bytes: buf.length },
    audioBase64: buf.toString('base64'),
    contentType: 'audio/mpeg',
    units: Math.ceil(text.length / 4),
    unitLabel: '字符',
    cost: +(Math.ceil(text.length / 4) * 0.000015).toFixed(6),
  };
}

export const CAPABILITY_LABEL: Record<Capability, string> = {
  chat: '大语言模型',
  image: '图片生成模型',
  video: '视频生成模型',
  tts: '语音生成模型',
};
