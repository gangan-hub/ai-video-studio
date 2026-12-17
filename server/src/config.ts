import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(ROOT, 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
export const DB_FILE = path.join(DATA_DIR, 'db.json');

export const config = {
  port: Number(process.env.PORT) || 3001,
  host: process.env.HOST || '0.0.0.0',
  dataDir: DATA_DIR,
  uploadDir: UPLOAD_DIR,
  dbFile: DB_FILE,
  // 生产时前端构建产物目录
  clientDist: path.resolve(ROOT, '../client/dist'),
  maxUploadMB: Number(process.env.MAX_UPLOAD_MB) || 200,
};

export function validateConfig() {
  const required = [config.port];
  if (required.some((v) => !v)) throw new Error('配置校验失败：缺少必要配置');
}
