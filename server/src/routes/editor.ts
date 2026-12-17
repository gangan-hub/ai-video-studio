// 视频剪辑：裁剪、拼接、加字幕、转码导出，基于 ffmpeg-static
import type { Router } from 'express';
import { asyncRouter } from './wrap.js';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
import { config } from '../config.js';
import { uid } from '../db.js';
import { ValidationError } from '../errors.js';
import { absoluteUploadPath } from './helpers.js';

export const editorRouter = asyncRouter();

let ffmpegPath: string | null = null;
try {
  // ffmpeg-static 导出的是路径字符串（CJS 模块）
  const mod = require('ffmpeg-static');
  ffmpegPath = typeof mod === 'string' ? mod : (mod as any)?.default || null;
} catch {
  ffmpegPath = null;
}

function getFfmpeg(): string {
  if (ffmpegPath && fs.existsSync(ffmpegPath)) return ffmpegPath;
  // 降级：系统 ffmpeg
  return 'ffmpeg';
}

function runFfmpeg(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(getFfmpeg(), args);
    let err = '';
    proc.stderr.on('data', (d) => (err += d.toString()));
    proc.on('error', (e) => reject(new Error(`ffmpeg 启动失败: ${e.message}\n${err.slice(-500)}`)));
    proc.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`ffmpeg 退出码 ${code}\n${err.slice(-800)}`));
    });
  });
}

function resolveInput(url: string): string {
  const abs = absoluteUploadPath(url);
  if (abs && fs.existsSync(abs)) return abs;
  if (/^https?:/.test(url)) return url;
  throw new ValidationError(`视频文件不存在: ${url}`);
}

// 单段裁剪
editorRouter.post('/trim', async (req, res) => {
  const { videoUrl, startTime, endTime, projectId } = req.body;
  if (!videoUrl || startTime == null) throw new ValidationError('缺少视频或起始时间');
  const input = resolveInput(videoUrl);
  const outName = `${uid('clip_')}.mp4`;
  const outPath = path.join(config.uploadDir, 'videos', outName);
  const args = ['-y', '-ss', String(startTime)];
  if (endTime != null) args.push('-to', String(endTime));
  args.push('-i', input, '-c:v', 'libx264', '-c:a', 'aac', '-movflags', '+faststart', outPath);
  await runFfmpeg(args);
  res.json({ url: `/uploads/videos/${outName}`, projectId });
});

// 多段拼接：segments = [{url, startTime?, endTime?}]
editorRouter.post('/concat', async (req, res) => {
  let { segments, projectId } = req.body;
  if (!Array.isArray(segments) || segments.length === 0) throw new ValidationError('缺少视频片段');
  const tmpDir = path.join(config.uploadDir, 'videos', `_tmp_${uid()}`);
  fs.mkdirSync(tmpDir, { recursive: true });
  const listFile = path.join(tmpDir, 'list.txt');
  const lines: string[] = [];
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const input = resolveInput(seg.url);
    let segPath = input;
    if (seg.startTime != null || seg.endTime != null) {
      segPath = path.join(tmpDir, `seg_${i}.mp4`);
      const args = ['-y'];
      if (seg.startTime != null) args.push('-ss', String(seg.startTime));
      if (seg.endTime != null) args.push('-to', String(seg.endTime));
      args.push('-i', input, '-c:v', 'libx264', '-c:a', 'aac', segPath);
      await runFfmpeg(args);
    }
    lines.push(`file '${segPath.replace(/'/g, "'\\''")}'`);
  }
  fs.writeFileSync(listFile, lines.join('\n'), 'utf-8');
  const outName = `${uid('merged_')}.mp4`;
  const outPath = path.join(config.uploadDir, 'videos', outName);
  await runFfmpeg(['-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', '-movflags', '+faststart', outPath]);
  fs.rmSync(tmpDir, { recursive: true, force: true });
  res.json({ url: `/uploads/videos/${outName}`, projectId });
});

// 叠加字幕（SRT 内容或字幕数组）
editorRouter.post('/subtitle', async (req, res) => {
  const { videoUrl, subtitles, srt, projectId } = req.body;
  if (!videoUrl) throw new ValidationError('缺少视频');
  const input = resolveInput(videoUrl);
  let srtContent = srt as string | undefined;
  if (!srtContent && Array.isArray(subtitles)) {
    const fmt = (t: number) => {
      const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${Math.floor(s).toString().padStart(2, '0')},${Math.floor((s % 1) * 1000).toString().padStart(3, '0')}`;
    };
    srtContent = subtitles.map((sub: any, i: number) => `${i + 1}\n${fmt(sub.start)} --> ${fmt(sub.end)}\n${sub.text}\n`).join('\n');
  }
  if (!srtContent) throw new ValidationError('缺少字幕内容');
  const srtPath = path.join(config.uploadDir, `sub_${uid()}.srt`);
  // ffmpeg subtitles 滤镜对路径中的冒号敏感，here 用相对路径规避
  fs.writeFileSync(srtPath, srtContent, 'utf-8');
  const outName = `${uid('subbed_')}.mp4`;
  const outPath = path.join(config.uploadDir, 'videos', outName);
  const srtRel = path.basename(srtPath);
  try {
    await runFfmpeg(['-y', '-i', input, '-vf', `subtitles=${srtRel}:force_style='FontSize=24,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1'`, '-c:a', 'copy', outPath]);
  } finally {
    fs.rmSync(srtPath, { force: true });
  }
  res.json({ url: `/uploads/videos/${outName}`, projectId });
});

// 合成：视频 + 配音音轨
editorRouter.post('/mux', async (req, res) => {
  const { videoUrl, audioUrl, projectId } = req.body;
  if (!videoUrl) throw new ValidationError('缺少视频');
  const input = resolveInput(videoUrl);
  const outName = `${uid('final_')}.mp4`;
  const outPath = path.join(config.uploadDir, 'videos', outName);
  if (audioUrl) {
    const audio = resolveInput(audioUrl);
    await runFfmpeg(['-y', '-i', input, '-i', audio, '-c:v', 'copy', '-c:a', 'aac', '-shortest', '-map', '0:v:0', '-map', '1:a:0', '-movflags', '+faststart', outPath]);
  } else {
    await runFfmpeg(['-y', '-i', input, '-c', 'copy', '-movflags', '+faststart', outPath]);
  }
  res.json({ url: `/uploads/videos/${outName}`, projectId });
});

editorRouter.get('/health', (_req, res) => {
  res.json({ ffmpeg: getFfmpeg(), available: !!ffmpegPath });
});
