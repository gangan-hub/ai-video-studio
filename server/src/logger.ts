// 结构化 JSON 日志 + request ID
import { randomUUID } from 'node:crypto';

type Level = 'info' | 'warn' | 'error' | 'debug';

function log(level: Level, msg: string, meta: Record<string, unknown> = {}) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    msg,
    rid: meta.rid ?? 'system',
    ...meta,
  };
  const line = JSON.stringify(entry);
  if (level === 'error') process.stderr.write(line + '\n');
  else process.stdout.write(line + '\n');
}

export const logger = {
  info: (msg: string, meta?: Record<string, unknown>) => log('info', msg, meta),
  warn: (msg: string, meta?: Record<string, unknown>) => log('warn', msg, meta),
  error: (msg: string, meta?: Record<string, unknown>) => log('error', msg, meta),
  debug: (msg: string, meta?: Record<string, unknown>) => log('debug', msg, meta),
  newRid: () => randomUUID().slice(0, 8),
};

export const requestId = (req: any, res: any, next: any) => {
  const rid = (req.headers['x-request-id'] as string) || logger.newRid();
  req.rid = rid;
  res.setHeader('X-Request-Id', rid);
  next();
};
