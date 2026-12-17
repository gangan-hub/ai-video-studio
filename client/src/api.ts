import axios from 'axios';

const http = axios.create({ baseURL: '/api', timeout: 120000 });

http.interceptors.response.use(
  (r) => r.data,
  (e) => {
    const msg = e.response?.data?.error?.message || e.message || '请求失败';
    return Promise.reject(new Error(msg));
  }
);

// 类型化包装：拦截器已在运行时解包 r.data，这里让 TS 也认知解包后的类型
function req<T>(method: 'get' | 'post' | 'patch' | 'delete', url: string, data?: any, config?: any): Promise<T> {
  return (http as any)[method](url, data, config);
}
const api = {
  get: <T>(url: string, config?: any) => req<T>('get', url, undefined, config),
  post: <T>(url: string, data?: any, config?: any) => req<T>('post', url, data, config),
  patch: <T>(url: string, data?: any, config?: any) => req<T>('patch', url, data, config),
  delete: <T>(url: string, config?: any) => req<T>('delete', url, undefined, config),
};

export default api;

// 类型
export interface Project { id: string; name: string; description?: string; cover?: string; createdAt: string; updatedAt: string; }
export interface Shot {
  id: string; scriptId: string; index: number; scene: string; description: string; dialogue: string; duration: number;
  imageUrl?: string; videoUrl?: string; videoTaskId?: string; videoStatus?: 'idle' | 'pending' | 'success' | 'failed'; imageTaskId?: string;
}
export interface Script { id: string; projectId: string; title: string; source: 'ai' | 'import'; synopsis: string; style: string; shots: Shot[]; createdAt: string; updatedAt: string; }
export interface Asset {
  id: string; projectId: string; type: string; name: string; url?: string; audioUrl?: string; characterName?: string; stage?: string;
  views?: string[]; voiceText?: string; tags: string[]; note?: string; createdAt: string;
}
export interface Voice { id: string; projectId: string; name: string; text: string; character?: string; providerId?: string; voiceId?: string; audioUrl?: string; createdAt: string; }
export interface Provider {
  id: string; name: string; kind: string; baseUrl: string; models: Record<string, string>; enabled: boolean;
  createdAt: string; apiKeySet: boolean; apiKeyTail: string; apiKey?: string;
}
export interface Billing {
  id: string; timestamp: string; provider: string; capability: string; model: string; task: string;
  units: number; unitLabel: string; cost: number; status: string; projectId?: string; detail?: string;
}

export const endpoints = {
  projects: {
    list: () => api.get<Project[]>('/projects'),
    create: (data: any) => api.post<Project>('/projects', data),
    update: (id: string, data: any) => api.patch<Project>(`/projects/${id}`, data),
    delete: (id: string) => api.delete(`/projects/${id}`),
  },
  scripts: {
    list: (projectId?: string) => api.get<Script[]>(`/scripts${projectId ? `?projectId=${projectId}` : ''}`),
    get: (id: string) => api.get<Script>(`/scripts/${id}`),
    generate: (data: any) => api.post<{ raw: string; _demo: boolean }>('/scripts/generate', data),
    fromNovel: (data: any) => api.post<{ raw: string; _demo: boolean }>('/scripts/from-novel', data),
    create: (data: any) => api.post<Script>('/scripts', data),
    update: (id: string, data: any) => api.patch<Script>(`/scripts/${id}`, data),
    updateShot: (id: string, shotId: string, data: any) => api.patch<Script>(`/scripts/${id}/shots/${shotId}`, data),
    delete: (id: string) => api.delete(`/scripts/${id}`),
  },
  media: {
    image: (data: any) => api.post<{ images: string[]; _demo: boolean }>('/media/image', data),
    video: (data: any) => api.post<{ remoteTaskId: string; _demo: boolean; providerId: string }>('/media/video', data),
    queryVideo: (data: any) => api.post<{ status: string; videoUrl?: string; progress?: number }>('/media/video/query', data),
    tts: (data: any) => api.post<{ audioUrl: string; _demo: boolean }>('/media/tts', data),
  },
  assets: {
    list: (params?: any) => api.get<Asset[]>(`/assets${params ? '?' + new URLSearchParams(params) : ''}`),
    create: (data: any) => api.post<Asset>('/assets', data),
    update: (id: string, data: any) => api.patch<Asset>(`/assets/${id}`, data),
    delete: (id: string) => api.delete(`/assets/${id}`),
    upload: (form: FormData) => api.post<Asset>('/assets/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } }),
  },
  voices: {
    list: (projectId?: string) => api.get<Voice[]>(`/voices${projectId ? `?projectId=${projectId}` : ''}`),
    generate: (data: any) => api.post<Voice>('/voices/generate', data),
    create: (data: any) => api.post<Voice>('/voices', data),
    delete: (id: string) => api.delete(`/voices/${id}`),
  },
  billing: {
    list: () => api.get<Billing[]>('/billing'),
    summary: () => api.get<any>('/billing/summary'),
  },
  providers: {
    list: () => api.get<Provider[]>('/providers'),
    templates: () => api.get<any[]>('/providers/templates'),
    create: (data: any) => api.post<Provider>('/providers', data),
    update: (id: string, data: any) => api.patch<Provider>(`/providers/${id}`, data),
    delete: (id: string) => api.delete(`/providers/${id}`),
    getSettings: () => api.get<any>('/providers/settings'),
    setSettings: (data: any) => api.post<any>('/providers/settings', data),
  },
  editor: {
    trim: (data: any) => api.post<{ url: string }>('/editor/trim', data),
    concat: (data: any) => api.post<{ url: string }>('/editor/concat', data),
    subtitle: (data: any) => api.post<{ url: string }>('/editor/subtitle', data),
    mux: (data: any) => api.post<{ url: string }>('/editor/mux', data),
    health: () => api.get<any>('/editor/health'),
  },
};

// 从 AI 返回的文本中稳健解析 JSON
export function parseJson(text: string): any {
  if (!text) throw new Error('空内容');
  let cleaned = text.trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) cleaned = fence[1].trim();
  try { return JSON.parse(cleaned); } catch { /* continue */ }
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { /* continue */ }
  }
  throw new Error('AI 返回内容不是有效的 JSON，请重试');
}
