import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { config, validateConfig } from './config.js';
import { initDb } from './db.js';
import { logger, requestId } from './logger.js';
import { AppError } from './errors.js';
import { projectsRouter } from './routes/projects.js';
import { scriptsRouter } from './routes/scripts.js';
import { mediaRouter } from './routes/media.js';
import { assetsRouter } from './routes/assets.js';
import { voicesRouter } from './routes/voices.js';
import { billingRouter } from './routes/billing.js';
import { editorRouter } from './routes/editor.js';
import { providersRouter } from './routes/providers.js';

validateConfig();
initDb();

const app = express();

app.use(cors());
app.use(express.json({ limit: '30mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(requestId);

// 上传文件静态托管
app.use('/uploads', express.static(config.uploadDir, { fallthrough: true }));

// 健康检查
app.get('/health', (_req, res) => res.json({ status: 'ok', ts: new Date().toISOString() }));
app.get('/ready', (_req, res) => res.json({ status: 'ready' }));

// API 路由
app.use('/api/projects', projectsRouter);
app.use('/api/scripts', scriptsRouter);
app.use('/api/media', mediaRouter);
app.use('/api/assets', assetsRouter);
app.use('/api/voices', voicesRouter);
app.use('/api/billing', billingRouter);
app.use('/api/editor', editorRouter);
app.use('/api/providers', providersRouter);

// 生产环境托管前端构建产物（单端口）
if (fs.existsSync(config.clientDist)) {
  app.use(express.static(config.clientDist));
  app.get('*', (_req, res) => res.sendFile(path.join(config.clientDist, 'index.html')));
  logger.info('静态托管已启用', { dir: config.clientDist });
}

// 统一错误处理
app.use((err: any, req: any, res: any, _next: any) => {
  const rid = req.rid || 'system';
  if (err instanceof AppError) {
    logger.warn(err.message, { rid, code: err.code, status: err.statusCode });
    res.status(err.statusCode).json({ error: { code: err.code, message: err.message, detail: err.detail } });
  } else if (err?.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ error: { code: 'FILE_TOO_LARGE', message: '文件大小超出限制' } });
  } else {
    logger.error('未处理异常', { rid, error: String(err?.stack || err) });
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: err?.message || '服务器内部错误' } });
  }
});

const server = app.listen(config.port, config.host, () => {
  logger.info('AI视频工坊服务已启动', { url: `http://localhost:${config.port}`, host: config.host });
});

// 优雅关闭
function shutdown(signal: string) {
  logger.info('收到关闭信号，正在退出', { signal });
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
