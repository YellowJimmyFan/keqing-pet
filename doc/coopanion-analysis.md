# Coopanion 项目分析

> 调研对象：[Pal-AI-Lab/Coopanion](https://github.com/Pal-AI-Lab/Coopanion)（2027-01-01 时 main 分支，v0.2.31）
> 目的：看懂它做了什么、怎么做的，再决定我们的 Q 版刻晴桌宠做什么、不做什么。

## 1. 一句话概括

Coopanion 是一只住在屏幕底边的 AI 桌宠，名叫 Coo。它在底边走动、用气泡聊天、按住说话键就能语音对话、经用户允许后可以看屏幕并操作电脑。支持 Windows、macOS、Linux。

- 许可证：**AGPL-3.0-or-later**（重要，见 §7）
- 仓库体量：约 1849 个文件，其中 TypeScript 约 4.4 MB、JavaScript 约 1.6 MB、CSS 约 353 KB；另有 841 张 PNG
- 组成：**Coopanion = Cortico Core + Cormini Persona + 桌宠 World（含电脑操作）**
  - Cortico 是作者团队的内核（`vendor/cortico`，git 子模块），提供 Bot / Persona / Memory / World / Provider / WebUI 这整套运行时
  - Coopanion 本身更像一个「组装厂 + 产品壳」：Electron 壳、设置窗口、桌宠 World、模型 Provider、Coo 的 bot 包

## 2. 技术栈

| 层面 | 用了什么 |
| --- | --- |
| 桌面壳 | Electron 44（主进程 `app/main.cjs`：托盘、设置窗口、托盘菜单、Core 子进程托管、桌宠窗口模式、自动更新 `electron-updater`、Steam 创意工坊） |
| 运行时 | Node.js ≥ 22，ESM，`pnpm@11` workspace，TypeScript 5.9，tsx 直接跑 TS，esbuild 打包 |
| 前端 | React 19、Tailwind CSS 4、CodeMirror 6（高级模式的提示词/配置编辑）、react-textarea-autosize |
| 设置窗口 | 自研前端 `console/`，**只通过 Core 的 WebUI HTTP API 读写状态**，不依赖 Cortico 自带的 WebUI 页面 |
| 进程通信 | express 4 + ws 8（本机 HTTP + WebSocket），undici 做外部请求 |
| 本地语音识别 | FunASR / Whisper（经 sherpa-onnx 原生包在本机跑，中文界面默认 FunASR 约 230 MiB，其他语言用 Whisper 约 360 MiB），Windows 另可用系统自带 SAPI（`asr/system-sapi.ps1`） |
| 语音合成 / 口型 | `speech/` 目录做文本到发音的处理（IPA、日语、韩语、熟字训等），`scripts/speech-bank/build.py` 生成语音库；`sherpa.ts` 驱动识别 |
| 电脑操作（CUA） | `src/cua/`：独立 engine 子进程 + IPC，截屏、鼠标、键盘、切窗口、读屏；默认关闭，需授权 |
| 测试 | Vitest 4 + jsdom，分主仓库测试和 World 测试两套配置 |
| 打包分发 | electron-builder 26；Windows NSIS 安装包 + 便携版 zip（带 SHA-256 校验清单）、macOS dmg/zip、Linux deb/AppImage；安装脚本 `installer/install.ps1` |
| 数据与遥测 | 匿名使用统计，服务端 `telemetry-server/` 用 Node 内置 SQLite；数据目录可通过 `CORTICO_COMPANION_DATA` 改 |
| 国际化 | 11 种界面语言（简中、繁中、英、日、韩、法、德、西、葡、意、俄），文案按语言拆文件 |
| 模型接入 | 13 家以上：DeepSeek、通义千问、Kimi、智谱 GLM、豆包、MiniMax、阶跃、百度千帆、OpenRouter、OpenAI、Anthropic、Gemini、xAI，另支持 ChatGPT 账号登录 |

## 3. 目录结构

| 目录 | 内容 |
| --- | --- |
| `app/` | Electron 主进程：托盘、设置窗口、Core 子进程、自动更新、权限与来源校验、Steam、`shims/`（扩展安装用的 node/corepack 替身） |
| `core/` | Core 子进程入口：装配 bot 包 / World / provider；首次运行种子文件；引导 `guide.ts`；应用通知与闹钟；遥测 |
| `console/` | 设置窗口前端：`base/` 基础库、`rail/` 左侧栏、`features/` 各页面（开始、习惯、装扮、语音输入、用量与成本、对话），`advanced/` 高级模式页面 |
| `packages/cortico-world-desktop-pet/` | **桌宠 World**（约 1059 个文件，占仓库一半多）：桌宠窗口、气泡、形象包系统、动作/表情词表、电脑操作、闹钟、语音面板、主机侧 Electron 集成 `host/` |
| `packages/cortico-bot-coo/` | Coo 的 Bot 包：Persona（Cormini 的子类）、默认配置、随包带的六份自述、头像 |
| `packages/cortico-provider-coo/` | 模型 Provider：各家服务的适配，某家协议的特殊处理也留在这里 |
| `vendor/cortico` | Cortico 内核（git 子模块，克隆时要 `--recursive`） |
| `scripts/` | `stage.ts`（生成 build/cortico、build/console、内置扩展包）、`pack.ts`（组装 build/app 并调 electron-builder）、图标生成、检查脚本 |
| `installer/` | NSIS 安装/静默更新脚本、一行命令安装脚本 |
| `telemetry-server/` | 匿名统计服务端 |
| `tests/` | 单元测试与契约测试（例如锁定设置窗口调用的每个路由形状） |
| `docs/` | DEVELOPMENT、STEAM、TELEMETRY 等开发文档和发布说明 |
| `image/`、`promo/`、`assets/` | README 截图、宣传片与 banner 源码 |

## 4. 架构与运行模型

```
Electron 主进程 (app/)
  ├─ 托盘图标、设置窗口（BrowserWindow，自己的 session）
  └─ 拉起 Core 子进程 (core/, Node/tsx)
        ├─ 装配：Bot(Persona) + World(桌宠) + Provider(模型)
        ├─ WebUI HTTP API + WebSocket（本机回环）
        └─ 桌宠 World 运行时
              ├─ 桌宠窗口：透明、置顶、无边框的悬浮层
              ├─ 气泡 / 选项 / 动作表情 / 形象包
              ├─ 语音：热键、本地 ASR 或转写服务
              └─ CUA engine 子进程（截屏、鼠标、键盘）
设置窗口 console/  ──HTTP/WS──▶ Core WebUI API（只走公开路由）
模型服务（外部）  ◀──HTTPS──  Provider
```

几个关键设计：

1. **内核与产品分离**：Cortico 是通用内核，Coopanion 只渲染自己绑定的 World（桌宠 + 控制台）。设置窗口不碰 Cortico 的内部实现，只调公开 HTTP 路由，并用测试把路由形状锁死。
2. **Bot 通过「工具 + 事件」驱动桌宠**：模型不是直接操作界面，而是调用工具让桌宠表演或交互。
   - 工具：`pet_say`（冒气泡说话，支持 `【词】` 动作标记）、`pet_ask`（选项提问，最多 3 个选项）、`pet_move_to`（走到屏幕横向 0–1 位置或 `left/center/right/cursor`）、`pet_act`（做动作/表情）、`pet_set`（改自己的外观和习惯）、`pet_quiet`（临时安静）、`pet_see_self`（看自己当前的样子）、`alarm_set/list/cancel`（闹钟）
   - 事件：语音 `desktop-pet.speech`、打字 `desktop-pet.message`、选项回答、戳/摸/拎起甩出、闹钟到点等，反过来送给 bot
3. **形象包（figure pack）**：身体由形象包提供，包里声明 `vocab`（表情动作词表）和 `moves`（自己的移动目标）；换形象只换包，工具表不变。内置 Coo（C 形身体、两只 0 形眼睛、短腿）、大肥鱼、哈基米，也支持导入第三方形象包。
4. **记忆是文件**：对用户的了解写在 `PARTNER.md`，更长的记忆按主题和日期归档；电脑上有 git 时每次修改都留版本历史。没记忆数据库，全是文本文件。
5. **权限与打断**：电脑操作默认关闭、每次询问；用户一动鼠标键盘它就暂停，按说话键能直接打断；设置窗口和桌宠窗口区分来源，跨源请求一律 403。
6. **扩展市场（World）**：QQ 机器人、画室、小游戏等都是独立 World 包，以 npm 包形式安装到扩展目录；内置扩展由应用自带版本号管理。

## 5. 功能清单

**对话与语音**
- 按住说话键（默认左 Alt / 左 Option）语音输入，松开即发送；也可以打字、点气泡选项、在对话页发图片
- 语音默认本机识别（FunASR / Whisper / Windows SAPI），可改为自配转写服务
- 气泡回复，支持多段气泡和动作穿插

**记忆与人格**
- 对用户的了解存 `PARTNER.md`，长期记忆按主题与日期组织，git 留痕
- 首次启动有引导流程：界面语言、称呼、性子、走动频率、互动类型、模型服务选择
- 可以直接用自然语言让它改自己的性格和说话方式

**电脑操作（CUA，默认关闭）**
- 看屏幕、点击、打字、切换窗口、终端
- 头顶图标显示当前状态：思考、读文件、搜索、写东西、操作电脑

**外观与装扮**
- 形象：Coo（多种配色）、大肥鱼（8 套厂商配色 + 4 套衣服）、哈基米（5 套配色）
- 配件：帽子、兽耳、光环、耳机、耳环、蝴蝶结、眼镜、颈饰
- 桌宠、气泡、文字大小分别可调

**日程与提醒**
- 说「几点 / 几分钟后提醒我」即可设闹钟，高级模式可查看和删除

**扩展与直播**
- World 扩展市场（QQ 机器人、画室、小游戏等）
- 桌宠可导出为 OBS 浏览器源，背景透明，可叠在直播画面上

**设置与运营**
- 独立设置窗口（普通 / 高级两种模式），用量与成本统计
- 自动更新、安装包校验、Steam 版
- 11 种界面语言

## 6. 对我们的启示

### 值得借鉴

1. **透明置顶悬浮窗 + 托盘常驻**，启动不弹窗，设置放独立窗口——桌宠应用的标准形态。
2. **Bot 不直接改界面，只发工具调用和事件**：桌宠本体是一个「表现层」，模型是「决策层」，两者解耦，后面加新动作只改词表。
3. **形象包和逻辑分离**：角色是一个可替换的包（词表 + 动作 + 素材），换形象不改代码。Q 版刻晴可以做成第一个形象包。
4. **记忆用 Markdown 文件 + git**，透明、可读、可回滚，比一上来就上向量库简单得多。
5. **权限默认关闭 + 随时可打断**：涉及看屏幕、动键鼠的能力必须让用户有掌控感。
6. **本地优先的语音**：识别在本机跑，省费用也保护隐私。
7. **先做单人单平台能跑通的最小链路**，多语言、扩展市场、自动更新、遥测这些都是后话。
8. **用契约测试锁接口**（例如设置窗口调用的路由形状），子模块一升级测试就报警。

### 要避开的坑

1. **许可证是 AGPL-3.0**：直接复制代码或基于它改，衍生作品也要开源（AGPL 连网络服务都算），和我们想要的许可证可能冲突。**只学设计，不抄代码。**
2. **体量巨大**：1849 个文件、桌宠包 1059 个文件，还依赖一个内核子模块、原生模块（sherpa-onnx、koffi、esbuild）和多平台打包脚本。个人项目照抄会陷进去。
3. **11 种语言的文案维护**是长期成本，起步只做中文（最多加英文）。
4. **多供应商适配**是长期脏活，起步接一家（例如 DeepSeek 或通义）的 OpenAI 兼容接口就够。
5. **第三方美术素材不提交**：Coopanion 在自己仓库里明确写了「角色美术、参考图、音频、模型权重一律不进仓库」。我们也要注意：刻晴的角色形象版权属于米哈游，公开仓库里只放自绘/自制的素材，或把角色素材放本地由用户自备，仓库里放占位形象。

### 如果做 Q 版刻晴桌宠：先回答三个问题

1. **差异化功能是什么？** 可选方向：
   - 陪伴学习 / 专注伙伴：番茄钟、待办提醒、久坐喝水提醒、学习数据看板、完成目标后的互动奖励
   - 轻量娱乐互动：摸头/喂食/换装养成、数值成长、小游戏、节日彩蛋
   - 桌面情境助手：感知前台窗口（写代码/看文档/开会）给出对应反应，日程与便签联动
   - 纯陪伴对话：主打 Q 版刻晴的人设、语气和表情动作，功能极简
2. **目标平台？** 只做 Windows 可省掉很多适配；Electron 最稳（直接参考 Coopanion 的形态），Tauri 更轻但要补不少轮子，Web 原型最快验证。
3. **形象怎么动？** 序列帧 / 骨骼动画（Spine、Live2D）/ 3D 模型 + 表情差分，决定素材工作量和渲染方案。

## 7. 参考链接

- 仓库：https://github.com/Pal-AI-Lab/Coopanion
- 开发文档：`docs/DEVELOPMENT.md`
- 桌宠 World 说明：`packages/cortico-world-desktop-pet/README.md`（工具、事件、形象包契约）
- Cortico 内核：`vendor/cortico`（独立仓库）
