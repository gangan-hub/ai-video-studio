// JSON 文件数据库：内存缓存 + 原子落盘。个人创作工具场景下轻量可靠。
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import type { AppDatabase } from './types.js';
import { logger } from './logger.js';

const emptyDb = (): AppDatabase => ({
  projects: [],
  scripts: [],
  assets: [],
  voices: [],
  billing: [],
  providers: [],
  settings: {},
});

let db: AppDatabase = emptyDb();
let writeQueue: Promise<void> = Promise.resolve();

export function initDb() {
  fs.mkdirSync(config.dataDir, { recursive: true });
  fs.mkdirSync(config.uploadDir, { recursive: true });
  if (fs.existsSync(config.dbFile)) {
    try {
      const raw = fs.readFileSync(config.dbFile, 'utf-8');
      db = { ...emptyDb(), ...JSON.parse(raw) };
      logger.info('数据库已加载', { projects: db.projects.length, scripts: db.scripts.length });
    } catch (e) {
      logger.error('数据库读取失败，使用空库', { error: String(e) });
      db = emptyDb();
    }
  } else {
    db = emptyDb();
    // 内置演示模型配置（无密钥，走演示模式），让用户开箱即可跑通全流程
    const now = new Date().toISOString();
    db.providers = [
      { id: 'demo_chat', name: '演示·大语言模型', kind: 'custom', baseUrl: 'https://demo.local/v1', apiKey: '', models: { chat: 'demo-chat' }, enabled: true, createdAt: now },
      { id: 'demo_image', name: '演示·图片生成', kind: 'custom', baseUrl: 'https://demo.local/v1', apiKey: '', models: { image: 'demo-image' }, enabled: true, createdAt: now },
      { id: 'demo_video', name: '演示·视频生成', kind: 'custom', baseUrl: 'https://demo.local/v1', apiKey: '', models: { video: 'demo-video' }, enabled: true, createdAt: now },
      { id: 'demo_tts', name: '演示·语音生成', kind: 'custom', baseUrl: 'https://demo.local/v1', apiKey: '', models: { tts: 'demo-tts' }, enabled: true, createdAt: now },
    ];
    db.settings = { defaultChatProvider: 'demo_chat', defaultImageProvider: 'demo_image', defaultVideoProvider: 'demo_video', defaultTtsProvider: 'demo_tts' };
    persistNow();
    logger.info('数据库已初始化（含演示模型）');
  }
}

function persistNow() {
  const tmp = config.dbFile + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmp, config.dbFile);
}

export function persist() {
  writeQueue = writeQueue.then(() => {
    try { persistNow(); } catch (e) { logger.error('数据库落盘失败', { error: String(e) }); }
  });
  return writeQueue;
}

export function getDb(): AppDatabase {
  return db;
}

// 泛型集合操作
export function all<K extends keyof AppDatabase>(key: K): AppDatabase[K] {
  return db[key];
}

type CollectionKey = 'projects' | 'scripts' | 'assets' | 'voices' | 'billing' | 'providers';
type EntityOf<K extends CollectionKey> = AppDatabase[K][number];

function collection(key: CollectionKey): any[] {
  return db[key] as any[];
}

export function find<K extends CollectionKey>(
  key: K,
  predicate: (item: EntityOf<K>) => boolean
): EntityOf<K> | undefined {
  return collection(key).find(predicate) as EntityOf<K> | undefined;
}

export function insert<K extends CollectionKey>(key: K, item: EntityOf<K>): EntityOf<K> {
  collection(key).push(item);
  persist();
  return item;
}

export function update<K extends CollectionKey>(key: K, id: string, patch: Partial<EntityOf<K>>): EntityOf<K> | undefined {
  const arr = collection(key);
  const idx = arr.findIndex((it: any) => it.id === id);
  if (idx < 0) return undefined;
  arr[idx] = { ...arr[idx], ...patch };
  persist();
  return arr[idx] as EntityOf<K>;
}

export function remove<K extends CollectionKey>(key: K, id: string): boolean {
  const arr = collection(key);
  const idx = arr.findIndex((it: any) => it.id === id);
  if (idx < 0) return false;
  arr.splice(idx, 1);
  persist();
  return true;
}

export function setSettings(patch: AppDatabase['settings']) {
  db.settings = { ...db.settings, ...patch };
  persist();
}

export function uid(prefix = '') {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
