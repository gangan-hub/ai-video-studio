// ===== 核心数据模型 =====

export type ProviderKind = 'openai' | 'kling' | 'jimeng' | 'elevenlabs' | 'custom';
export type Capability = 'chat' | 'image' | 'video' | 'tts';

export interface ProviderConfig {
  id: string;
  name: string;
  kind: ProviderKind;
  baseUrl: string;
  apiKey: string;
  // 各能力使用的模型名，如 gpt-4o / kling-v1 / eleven_multilingual
  models: Partial<Record<Capability, string>>;
  enabled: boolean;
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  cover?: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Shot {
  id: string;
  scriptId: string;
  index: number;
  scene: string;        // 场景/地点
  description: string;  // 画面描述
  dialogue: string;     // 台词/旁白
  duration: number;     // 预计秒数
  imageUrl?: string;    // 生成的镜头图片
  videoUrl?: string;    // 生成的视频
  videoTaskId?: string; // 异步视频任务ID
  videoStatus?: 'idle' | 'pending' | 'success' | 'failed';
  imageTaskId?: string;
}

export interface Script {
  id: string;
  projectId: string;
  title: string;
  source: 'ai' | 'import';  // AI生成 / 小说导入
  originalText?: string;     // 原始小说文本
  synopsis: string;          // 剧情梗概
  style: string;             // 视觉风格
  shots: Shot[];
  createdAt: string;
  updatedAt: string;
}

export type AssetType = 'script' | 'image' | 'character' | 'character-stage' | 'voice' | 'sfx' | 'video';

export interface Asset {
  id: string;
  projectId: string;
  type: AssetType;
  name: string;
  url?: string;
  // 人物三视图相关：character=角色基准三视图，character-stage=某阶段形象三视图
  characterName?: string;
  stage?: string;           // 阶段名，如"少年期""成年期"
  views?: string[];         // 三视图 URL 列表 [正面,侧面,背面]
  voiceText?: string;       // 语音素材对应的文本
  tags: string[];
  note?: string;
  createdAt: string;
}

export interface VoiceTrack {
  id: string;
  projectId: string;
  name: string;
  text: string;
  character?: string;
  providerId?: string;
  voiceId?: string;         // TTS 音色
  audioUrl?: string;
  duration?: number;
  createdAt: string;
}

export interface BillingRecord {
  id: string;
  timestamp: string;
  provider: string;
  capability: Capability;
  model: string;
  task: string;              // 任务描述
  units: number;             // tokens / 张 / 秒 等
  unitLabel: string;         // 单位标签
  cost: number;              // 费用(元)
  status: 'success' | 'failed';
  projectId?: string;
  detail?: string;
}

export interface AppDatabase {
  projects: Project[];
  scripts: Script[];
  assets: Asset[];
  voices: VoiceTrack[];
  billing: BillingRecord[];
  providers: ProviderConfig[];
  settings: { defaultImageProvider?: string; defaultVideoProvider?: string; defaultChatProvider?: string; defaultTtsProvider?: string };
}
