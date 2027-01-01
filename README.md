# Q版刻晴桌宠（暂定名）

一个以 Q 版刻晴为形象的桌面宠物项目。灵感来自 [Coopanion](https://github.com/Pal-AI-Lab/Coopanion)，但在形象和功能上独立设计。

> 当前状态：**M0 骨架与占位 pack、M1 对话、M2 番茄钟已完成**——透明置顶桌宠窗、自研占位 pack、点击穿透、拖动回弹、自动漫步、托盘 4 项、双击 / `Ctrl+Alt+K` 唤出输入框、流式气泡与 `【动作词】`/`【记】` 解析、最小设置页（DeepSeek / OpenAI + safeStorage 存 Key）、番茄钟（状态机 / 脚边 `MM:SS` / 系统通知 / `stats.json` / 时长设置）均可在本机跑通（对话用本地 mock 验证，线上真 Key 待自备）。下一步进入 M3 情境感知。

## 快速开始（Windows）

需要 Node.js 22+ 与 npm。首次运行：

```bash
npm install
npm start          # 先用 esbuild 打包，再启动 Electron
npm run typecheck  # tsc --noEmit 类型检查
```

- 如果 `npm install` 后启动时提示找不到 Electron 二进制，可手动补下载：
  `ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ node node_modules/electron/install.js`
- 本地数据固定放在 `%APPDATA%/keqing-pet/`（`config.json` 等）。
- 角色素材不入库：刻晴美术放大肥鱼素材均只放本地 `assets/character/<name>/`；仓库自带自研占位 pack `assets/packs/placeholder/`。

## 目录

| 路径 | 内容 |
| --- | --- |
| `app/` | 主进程 `main.ts`、preload、配置存储 `store.ts`、Key 加密 `crypto.ts`、pack 加载 |
| `src/pet/` | 桌宠渲染页：交互控制 `index.ts`、pack 逐帧求值引擎 `engine.ts`、气泡 `bubble.ts`、输入框 `input.ts`、拆条 `split.ts` |
| `src/settings/` | 设置窗口渲染页（自动漫步 + 番茄钟时长 + 模型与 API Key） |
| `src/shared/` | `config.ts` 默认参数唯一来源、pack 类型、IPC 通道与 preload API 类型 |
| `src/core/` | 对话核心：`llm/` 自写 SSE 客户端、`persona/` 提示词与标记解析、`memory/`、`chat.ts`；`pomodoro/` 番茄钟状态机与 `stats.json`；`context/` 待 M3 |
| `assets/packs/placeholder/` | 自研占位 pack（`pack.json` + SVG 部件） |
| `assets/icons/` | 托盘图标（`scripts/gen-icons.mjs` 生成） |
| `scripts/` | `build.mjs` 构建脚本、`progress.mjs` 进度页、`gen-icons.mjs` |
| `doc/` | 项目文档：需求、分析、方案、设计、路线图 |
| `doc/status.md` | 当前进度：在哪个里程碑、下一步、卡点 |
| `doc/progress.html` | 进度时间树：把 status、提交和日志画成时间树（`node scripts/progress.mjs` 刷新） |
| `doc/log/` | 开发日志，按日期命名 `YYYY-MM-DD.md`，只追加不覆盖 |
| `doc/prd.md` | 轻量个人版 PRD：范围、决策、功能规格、技术方案 |

## 文档约定

- 新文档放 `doc/`，文件名用小写英文加连字符。
- 每次有实质进展，在 `doc/log/` 追加一条当天日志，写清楚：做了什么、决定了什么、卡在哪、下一步。
- API Key、账号、Token 不写进任何文档和提交。
