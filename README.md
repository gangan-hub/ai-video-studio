# AI 视频工坊 · AI Video Studio

> 一个本地运行的 AI 视频创作全流程工作流软件。从一句话创意到一部完整影片，覆盖剧本、分镜、生图、生视频、剪辑、配音、素材管理与成片预览，接入你自己的大模型 API 密钥。

[![Node.js](https://img.shields.io/badge/Node.js-22+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

---

## 📸 界面预览

**工作台** — 项目总览、创作流程入口与数据统计

![工作台](docs/screenshots/01-dashboard.png)

**剧本工坊** — AI 创意生成 / 小说导入改编，输出结构化分镜剧本

![剧本工坊](docs/screenshots/02-script.png)

**分镜生图** — 根据分镜批量生成镜头画面，一键推送视频生成

![分镜生图](docs/screenshots/03-storyboard.png)

**素材库** — 剧本 / 图片 / 人物三视图 / 形象阶段 / 语音 / 特效音分类管理

![素材库](docs/screenshots/04-assets.png)

**模型配置** — 接入自有 API 密钥，分配各能力默认模型

![模型配置](docs/screenshots/05-settings.png)

**扣费记录** — 每次模型调用的用量与费用追踪

![扣费记录](docs/screenshots/06-billing.png)

---

## ✨ 核心功能

| 模块 | 说明 |
|------|------|
| 🎬 工作台 | 项目创建 / 切换 / 删除，创作流程导航与数据统计 |
| 📝 剧本工坊 | 大语言模型从零创作剧本；导入小说文本改编为分镜剧本；分镜可编辑（场景、画面、台词、时长） |
| 🖼️ 分镜生图 | 单镜头 / 批量生成画面，自定义提示词与画幅，一键推送至视频生成 |
| 🎞️ 视频生成 | 图生视频 / 文生视频，异步任务提交 + 自动轮询状态 |
| ✂️ 视频剪辑 | 基于内置 FFmpeg 的片段裁剪、多段拼接、字幕叠加、配音合成与导出 |
| 🎙️ AI 配音 | 语音合成模型生成旁白与角色台词，支持快速套用剧本台词 |
| 📦 素材库 | 剧本、镜头图、人物三视图、角色不同阶段形象三视图、语音与特效音素材的分类管理 |
| 💰 扣费记录 | 每次调用的用量与费用追踪，按能力 / 服务商统计 |
| ▶️ 成片预览 | 镜头连播 + 一键合并完整成片，支持下载 |

## 🏗️ 技术架构

- **前端**：React 18 + Vite + TypeScript + Tailwind CSS
- **后端**：Node.js + Express + TypeScript（tsx 运行）
- **存储**：本地 JSON 文件（`server/data/db.json`）+ 本地文件存储（`server/data/uploads/`）
- **剪辑**：ffmpeg-static（内置二进制，无需系统安装 ffmpeg）
- **模型接入**：统一网关后端代理调用，密钥仅存本机、不下发浏览器

**设计决策**：本项目采用本地全栈架构，而非托管云服务——因为需求涉及自有 API 密钥 + 视频/图片/语音多模态生成 + 大文件素材库，`server/src/gateway/` 提供统一的模型适配层。

| 能力 | 协议 | 支持的模型 |
|------|------|-----------|
| 大语言模型 (chat) | OpenAI `/chat/completions` 兼容 | GPT、DeepSeek、通义、Kimi 等 |
| 图片生成 (image) | OpenAI `/images/generations` 兼容 | GPT-Image、返回 url/b64 的接口 |
| 视频生成 (video) | 可灵 / 即梦 / OpenAI 风格 | Kling、Seedance、Sora 风格接口 |
| 语音生成 (tts) | ElevenLabs / OpenAI `/audio/speech` | ElevenLabs、OpenAI TTS |

## 🚀 快速开始

**前置要求**：Node.js 22+

```bash
# 克隆项目
git clone <your-repo-url>
cd ai-video-studio

# 安装依赖
npm install
cd server && npm install && cd ..
cd client && npm install && cd ..

# 启动（生产模式：单端口托管前端，前端已构建）
npm start
# 打开 http://localhost:3001

# 或开发模式（前后端热更新）
npm run dev
# 前端 http://localhost:5173 / 后端 http://localhost:3001
```

> 仓库已包含构建好的 `client/dist`，`npm start` 后直接访问 `http://localhost:3001` 即可。

## ⚙️ 配置真实模型

1. 打开页面 → 「工作台」→ 新建项目。
2. 进入「模型配置」：默认内置 4 个**演示模型**（无密钥），可直接跑通全流程体验。
3. 点击「快速添加」选择服务商（OpenAI 兼容 / 可灵 / 即梦火山 / ElevenLabs / 自定义），填入 **API Key、Base URL、各能力模型名**。
4. 在「默认模型分配」中选定各能力的默认模型。填入真实密钥后即调用真实 API。

> 不同服务商的接口路径/参数可能随版本变化，可在 `server/src/gateway/providers.ts` 中按实际文档调整。

## 📁 目录结构

```
ai-video-studio/
├── client/                    # React 前端
│   ├── src/pages/            # 各功能页面
│   ├── src/components/       # 通用组件
│   └── src/api.ts            # 类型化 API 客户端
├── server/                    # Express 后端
│   ├── src/gateway/          # 模型适配层（providers + 统一网关 + 扣费）
│   ├── src/routes/           # API 路由
│   └── data/                 # 运行时数据（db.json / uploads/，已 gitignore）
├── docs/screenshots/         # README 界面截图
└── README.md
```

## 📌 说明

- 扣费记录中的费用为**估算值**，仅供本地成本追踪，请以服务商实际账单为准。
- 演示模式生成的图片/视频为占位内容，用于验证流程；填入真实密钥后生成实际内容。
- 所有数据保存在本机，不会上传第三方（除调用你配置的模型 API 外）。
- API 密钥保存在 `server/data/db.json`，已被 `.gitignore` 排除，不会提交到仓库。

## 📄 License

MIT
