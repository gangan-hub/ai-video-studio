import type { Request } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { config } from '../config.js';
import { uid } from '../db.js';

// 保存 base64 或 data URI 到上传目录，返回可访问的 URL
export function saveDataUri(dataUri: string, sub: 'images' | 'videos' | 'audio' | 'assets', ext = 'png'): string {
  let base64 = dataUri;
  let mime = `image/${ext}`;
  const m = dataUri.match(/^data:([^;]+);base64,(.*)$/s);
  if (m) { mime = m[1]; base64 = m[2]; }
  const extMap: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'video/mp4': 'mp4' };
  const finalExt = extMap[mime] || ext;
  const dir = path.join(config.uploadDir, sub);
  fs.mkdirSync(dir, { recursive: true });
  const filename = `${uid()}.${finalExt}`;
  fs.writeFileSync(path.join(dir, filename), Buffer.from(base64, 'base64'));
  return `/uploads/${sub}/${filename}`;
}

export function absoluteUploadPath(url: string): string | null {
  const m = url.match(/^\/uploads\/(.*)$/);
  if (!m) return null;
  return path.join(config.uploadDir, m[1]);
}

export function fullUrl(req: Request, url?: string): string | undefined {
  if (!url) return undefined;
  if (/^data:|^https?:|^http:/.test(url)) return url;
  const host = req.headers.host || `localhost:${config.port}`;
  return `http://${host}${url}`;
}
