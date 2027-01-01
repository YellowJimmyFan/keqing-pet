# STATUS — 现在在哪

> 最后更新：2027-01-01 16:48
> 读这一页就够；详细过程看 `doc/log/`，目标与规格看 `doc/prd.md`。
> 图示版进度时间树：`doc/progress.html`（运行 `node scripts/progress.mjs` 重新生成）。

## 一句话

**M0 骨架与占位 pack、M1 对话（本地 mock 模型走查）、M2 番茄钟已完成**；下一步进入 **M3 情境感知**。真实 DeepSeek / OpenAI 线上调用还需自备 Key 补验。

## 里程碑总览

| 里程碑 | 状态 | 出口（做完的标志） |
| --- | --- | --- |
| 立项与规格 | 已完成 | PRD 定稿、文档与规则齐全（见下方「已完成清单」） |
| M0 骨架与占位 pack | 已完成 | M0 退出条件全部勾选 |
| M1 对话 | 已完成（mock 走查） | M1 退出条件全部勾选；线上真 Key 试聊待补 |
| M2 番茄钟 | 已完成（本机走查） | 状态机流转 + 脚边 `MM:SS` + 系统通知音 + `stats.json` |
| M3 情境感知 | 未开始 | koffi 取前台窗口并粗分类，冷却气泡，失败自动降级 |
| M4 记忆与设置收尾 | 未开始 | `memory.md` 读写注入清空，设置页补齐，首次启动引导 |
| M5 发布 | 未开始 | zip 便携包解压可跑，README 与占位 pack 收尾 |

## 当前里程碑：M3 情境感知

退出条件（本机 Windows 手动走查，逐项勾选；开工前按 PRD §4.2 复核）：

- [ ] `koffi` 读取前台窗口进程名与标题（仅本机），默认每 5 秒采集（可调）
- [ ] 粗分类 `code / read / meeting / game / idle / other`（进程名为主、标题关键词为辅；`idle` 用 `powerMonitor.getSystemIdleTime()` ≥ 5 分钟或锁屏）
- [ ] 每类对应表情/动作 + 有冷却的主动气泡（冷却 120 秒；同一分类不连续触发）
- [ ] 专注中禁用一切主动情境气泡，情境只驱动表情/动作（与番茄钟的冲突规则）
- [ ] 安静模式对情境主动气泡与动作同样生效
- [ ] 设置页情境感知开关与轮询间隔；关闭后停止轮询并释放原生模块
- [ ] 原生模块加载或调用失败：自动关闭情境感知、设置页显示「不可用」，不重试、不崩溃
- [ ] 发给模型的上下文只带分类标签与番茄钟状态，不带窗口标题原文
- [ ] `npx tsc --noEmit` 无报错，`npm start` 走通上述流程

## 下一步（按顺序）

1. `koffi` 依赖与 `src/core/context/`：Win32 调用封装（`GetForegroundWindow` / `GetWindowTextW` / `GetWindowThreadProcessId` / `OpenProcess` / `QueryFullProcessImageNameW`）+ 分类规则 + 空闲/锁屏判定
2. 主进程情境编排：轮询、冷却与同分类不连续触发、与番茄钟/安静模式冲突规则、失败降级并释放原生模块、状态推送
3. 桌宠页：情境动作与气泡（走现有气泡队列）
4. 设置页：情境感知开关、轮询间隔、不可用提示
5. 本机走查（切不同窗口看分类、冷却、专注中屏蔽）

## 卡点

- 无阻塞。M2 已收尾，停在「未验证项」记录上；M3 尚未开工。

## 尚未验证 / 留待补做的项

> 2027-01-01 16:50 记录，M2 收尾时补充。M1/M2 的验证基于本地 mock 模型与自动化键鼠，下面这些没有真机/线上条件，先记下，等方便时逐项补。

- **M2 长休只测了假时钟**：连做 4 个番茄进长休、长休结束清零的完整实机流程没在界面上跑一遍（跑完要 7 分钟以上）；状态机与主进程编排都由 `.workbuddy/qa/pomodoro-test.ts` 的假时钟断言覆盖，短休的实机流转已走通。
- **M2 瞬态动作未截到帧**：`break`、`proud`、`pout` 三个只显示 1.8 秒的动作没在截图里抓到（`focus` 姿态与「剩 5 分钟」提醒气泡已实拍确认）；动作渲染沿用 M1 已验证的路径，编排层触发由断言保证。
- **M2 默认时长下的通知音未听**：走查把时长改成 1/1/2 分钟验证，系统通知弹窗已截到（标题/正文正确）；默认提示音有没有响需要人耳确认，且开发态下通知来源显示为「Electron」。
- **番茄钟气泡与对话气泡的优先级未实机叠加测**：只按「流式中让路、非流式排到队尾」的规则实现，没在对话流式期间同时触发番茄钟气泡。
- **真实 DeepSeek / OpenAI 线上调用未验**：没有 API Key，全程用 `http://127.0.0.1:8787` 的 mock 服务；需要你自备 Key 在设置页填好（或把 Base URL 换回官方地址）后实机试聊，确认线上接口、鉴权、SSE 真实返回与 Key 的加密保存。
- **真实模型的提示词遵循度未验**：语气规则（1–3 句、60 字内、不用 emoji/列表）、`【动作词】` 选择是否恰当、是否按格式输出独立行 `【记】`、是否把标记漏进正文，都只在 mock 固定回复上看了解析，没看真实模型表现；必要时再调 `src/core/persona/prompt.ts`。
- **中文输入法组合输入未实测**：自动化只能用剪贴板粘贴中文；需要实机用微软拼音/搜狗等输入法在输入框里打中文、按 Enter 选词不被误发，确认透明置顶窗下的 IME 正常。
- **流式期间托盘未重测**：「托盘仍可操作」这一条 M1 没重新点测，M1 未改托盘逻辑、沿用 M0 的验证；如要严谨可补点一下托盘菜单。
- **热键注册失败提示未实测**：需要别的程序占用 `Ctrl+Alt+K` 才能触发，本机没有占用时只跑了成功注册分支；失败分支（回退双击、设置页提示）仅代码层确认。
- **`safeStorage` 不可用提示未实测**：本机 Windows 上加密可用，设置页的「无法保存 Key」警告与禁用状态没实际出现。
- **气泡停留时长可配未做**：当前固定 8 秒（`BUBBLE.durationMs`），设置项归 M4。
- **`【记】` 上限覆盖与清空记忆未做**：M1 只做了「读现状 + 追加一条」；4000 字/50 条上限覆盖最旧、清空记忆与设置页入口归 M4。
- **Electron 45 弃用警告**：`safeStorage.isEncryptionAvailable` 已标记 deprecated（仍可用），后续可换 `isAsyncEncryptionAvailable`。
- **M0 遗留**：眨眼闭眼瞬间没抓到单帧截图（只靠代码与呼吸位移间接确认）；桌宠窗口只覆盖主显示器工作区，多显示器未做。
- **本机环境**：走查时误触托盘隐藏区的 NVIDIA 图标，打开了「NVIDIA GPU Activity」监视窗口；它属于系统级进程（UIPI 拦住了脚本的关闭消息），需要手动点它的右上角关闭。

## 已完成清单

### 立项与规格

- 仓库初始化并推到 GitHub（`main`），`doc/`、`doc/log/` 目录约定就位
- `doc/prd.md`：范围、决策、功能规格、默认参数、M0–M5
- `doc/coopanion-analysis.md`、`doc/skill-roadmap.md`
- `AGENTS.md`（项目规则与收尾步骤）
- 架构图（archify 生成，本地 `.archify/`，不入库）
- 进度时间树：`scripts/progress.mjs` 读本页 + git 提交 + `doc/log/`，生成 `doc/progress.html`（零依赖，离线可看）

### M0 骨架与占位 pack

- [x] `npm install && npm start` 弹出透明、置顶、无边框的单个窗口
- [x] 透明区鼠标穿透，只有桌宠与可交互矩形接收点击
- [x] 占位 pack 显示在当前显示器工作区底边，`idle` 呼吸 + 眨眼
- [x] 自动漫步沿底边左右走（30–60 秒一次、100–300px，可关），不跨屏
- [x] 可拖到任意位置，松手落回所在显示器底边，拖动时 `drag` 倾斜回弹
- [x] 左键单击 = 摸头/戳一下，右键 = 菜单，双击留给 M1
- [x] 托盘 4 项：打开设置 / 暂停番茄钟（无任务置灰）/ 安静模式 / 退出；左键单击开设置
- [x] 设置窗口空壳能打开
- [x] `npx tsc --noEmit` 无报错

M0 实现备注：

- 代码：`app/main.ts`（窗口 / 托盘 / 菜单 / 光标推送 / IPC）、`app/preload.ts`、`app/store.ts`（`config.json` 读写与校验）、`app/packLoader.ts`（pack 目录解析与文件读取）；`src/pet/index.ts`（行为与指针状态机）、`src/pet/engine.ts`（关键帧 + 修饰器逐帧求值）；`src/settings/`；`src/shared/{config,pack,ipc,api}.ts`。
- 占位 pack：`assets/packs/placeholder/pack.json` + 14 个 SVG 部件，覆盖 12 条词表动作（`walk_left`/`walk_right` 同形，靠朝向镜像区分左右）；托盘图标由 `scripts/gen-icons.mjs` 生成。
- 本地数据固定写 `%APPDATA%/keqing-pet/`（`app.setPath('userData', …)`，不跟随 productName）。
- 安静模式在 M0 已可切换并持久化，当前只影响自动漫步与临时动作；M1 起对话气泡属于「被叫醒后的回应」，不受安静模式影响。
- 双击两次戳一戳的问题已在 M1 解决（单击延后 300ms、双击打开输入框）。

### M1 对话

- [x] 双击桌宠或按 `Ctrl+Alt+K` 展开输入框（默认 1 行、最高 4 行；Enter 发送 / Shift+Enter 换行 / Esc 收起并中断流式）
- [x] 无 Key 或未配 Key 时双击，气泡提示「去设置里填 Key」，不刷错误
- [x] 设置页可填供应商（DeepSeek / OpenAI）、Base URL、模型名、API Key；Key 经 `safeStorage` 加密写入 `config.json`，界面只显掩码
- [x] 发送后等待回复切 `think`，气泡流式显示；长回复按 ≤60 字拆条、排队 ≤3 条、宽 ≤320px、停留 8 秒（停留时长做成可配留给 M4 设置补齐）
- [x] 回复解析 `【动作词】`（最多 1 个，词表 12 条，未识别忽略）与独立行 `【记】`（最多 1 行，剥离不显示）
- [x] 最近 12 轮上下文 + 人设提示词（语气规则、动作词与 `【记】` 用法、本地时间、番茄钟状态写「未在专注」、情境写「未知」、`memory.md` 现状）
- [x] 首字 15s / 总 90s 超时，401、5xx、空回复、断网等失败用气泡说明原因，不崩溃、不自动重试
- [x] 流式进行中再按 Enter 无效；流式期间点桌宠、右键菜单仍可操作（托盘未重测：M1 未改托盘逻辑，沿用 M0 验证）
- [x] `npx tsc --noEmit` 无报错，`npm start` 起得来，上述流程在本地 mock 模型上走通（线上真 Key 待补验）

M1 实现备注：

- 新增：`src/core/llm/{client,types}.ts`（fetch + SSE 解析、首字/总超时、错误归类中文文案）、`src/core/persona/{prompt,markers,vocab}.ts`（人设提示词、流式安全的标记净化状态机、12 条词表）、`src/core/memory/memory.ts`（读现状 + 追加 `- YYYY-MM-DD：…`；4000 字/50 条上限覆盖、清空留 M4）、`src/core/chat.ts`（12 轮上下文、单轮并发锁、中断、事件回推）、`app/crypto.ts`（safeStorage 加解密与掩码）、`src/pet/{bubble,input,split}.ts`（气泡队列、多行输入框、拆条）。
- 修改：`src/shared/{config,ipc,api}.ts`（`AppConfig` 增 `provider/baseUrl/model/apiKeyEnc`，新增 `PublicConfig`、`ConfigPatch` 与对话/热键/窗口聚焦通道）；`app/{main,store,preload}.ts`（Key 只存密文、渲染层拿不到密文、对话 IPC、全局热键 `Ctrl+Alt+K` 注册与状态）；`src/pet/{index.ts,index.html,pet.css}`（双击判定、输入框/气泡并入交互矩形、Esc 收起并中断、think/动作词）；`src/settings/*`（模型表单 + Key 掩码 + 热键/加密不可用提示）。
- Key 视图：主进程 `toPublicConfig()` 去掉 `apiKeyEnc`，渲染层只得到 `hasKey`、`apiKeyMask`、`keyEncryptionAvailable`、`hotkeyRegistered`；`apiKeyEnc` 不能经 `ConfigUpdate` 写入，只能走 `ApiKeySet` 加密通道。保存其它设置时 Key 密文保持不变（留空不改）。
- 标记解析：`ResponseCleaner` 流式逐字符状态机；第一个合法 `【动作词】` 触发动作、其余合法词与未识别词都剥离不显示；独立行 `【记】` 最多取 1 行并整行剥离。`look / drag / walk_left / walk_right` 归系统控制，解析仍识别但渲染层不据其触发。
- 拆条与气泡：`splitReply` 按换行与句末标点切句后贪心合并到 ≤60 字（超长句再按逗号/硬切）；当前显示 1 条 + 等待队列最多 3 条（`BUBBLE.maxQueue`），每条停留 8 秒，同屏只显示 1 条；流式阶段单气泡实时增长，结束后按条轮播。
- 交互细节：单击桌宠延后 300ms 判定；无 Key 时双击/热键只气泡提示不展开输入框；发送后输入框收起并归还焦点（`blurWindow`），窗口失焦自动收起输入框；输入框展开时点桌宠会把焦点还回输入框；Esc 在窗口有焦点时收起输入框并中断流式。
- 验证：`.workbuddy/qa/unit.ts`（不入库）用真实本地 HTTP mock 跑 65 项断言全过（标记解析 17 例、拆条、memory、prompt、chat 上下文 12 轮截断、401/空/断网/首字/总超时/流内错误/中断）；`.workbuddy/qa/mock-llm.mjs` + 真实键鼠（`drive.cjs` 扩展 Enter/Esc/组合键/剪贴板粘贴/双击）走查 UI 与错误路径。走查结束后已恢复原始 `config.json` 并删除测试生成的 `memory.md`。

### M2 番茄钟

- [x] 状态机 `idle → focusing(25) → shortBreak(5) → focusing …`，每 4 个番茄后 `longBreak(15)`；支持暂停 / 继续 / 跳过 / 放弃；专注/短休/长休时长在设置里可改（1–180 / 1–60 / 1–120 分钟）
- [x] 专注结束自动进入休息并提醒；休息结束回 `idle`，等用户手动开始下一轮
- [x] 桌宠联动：开始气泡「开始专注吧」+ `focus` 姿态；专注中不主动发气泡，仅剩 5 分钟轻提示一次（专注总时长 ≤5 分钟不提示）；结束提醒休息 + 伸懒腰/庆祝；中途放弃用鼓脸小情绪动作
- [x] 专注 / 休息 / 暂停期间桌宠脚边常驻 `MM:SS` 小字（不接收鼠标、跟随桌宠、暂停时变淡，不做进度环）
- [x] 结束反馈：系统通知（Electron `Notification`，默认提示音）+ 气泡 + 动作，v1 不做自选音效
- [x] 托盘「暂停番茄钟」在有进行中任务时可用（空闲置灰，暂停后变「继续番茄钟」）；开始 / 跳过 / 放弃在桌宠右键菜单
- [x] 安静模式对番茄钟主动气泡的影响符合 PRD：暂停所有番茄钟主动气泡与主动动作（奶待机），系统通知照发、脚边 `MM:SS` 照显
- [x] `stats.json` 按本地日期记录今日完成番茄数与专注总分钟数，只保留最近 30 天
- [x] `npx tsc --noEmit` 无报错，`npm start` 走通上述流程

M2 实现备注：

- 新增：`src/core/pomodoro/machine.ts`（纯状态机：只存结束时刻 `endsAt` / 暂停剩余 `remainingMs`、`cycleCount`，`tick(now)` 按到期时刻依次结算，可一次跨过多个阶段）、`src/core/pomodoro/stats.ts`（`stats.json` 读写、30 天裁剪、坏文件回退空）、`app/pomodoro.ts`（主进程编排：500ms 检查、到点事件转气泡/动作/通知、安静模式静默、剩 5 分钟只提醒一次、时长从配置读且下一段生效）、`src/shared/pomodoro.ts`（`PomodoroState` 快照、`formatClock`、`describePomodoroStatus` 等共享类型与小工具）。
- 修改：`src/shared/config.ts`（`POMODORO` 增范围/提醒/检查间隔等常量；`AppConfig` 增 `focusMinutes / shortBreakMinutes / longBreakMinutes`，`DEFAULT_APP_CONFIG` 引用 `POMODORO`）；`src/shared/{ipc,api}.ts`、`app/preload.ts`（`PomodoroGet` / `PomodoroState` / `PomodoroBubble` / `PomodoroAction` 与 `window.keqing.pomodoro`）；`app/store.ts`、`app/main.ts`（新字段校验；托盘 4 项与桌宠右键菜单分开构建，右键菜单增番茄钟控制组；系统通知 `Notification({silent:false})`；`powerMonitor` `resume` 后立即结算；对话提示词番茄钟状态改为实时）；`src/core/chat.ts`（`getPomodoroStatus` 依赖）；`src/pet/{index.html,pet.css,bubble.ts,index.ts}`（脚边计时元素与每帧定位；`focus` 作为专注中基础动作、安静模式下降回 `idle`；`break`/`proud`/`pout` 走 1.8 秒临时动作；番茄钟进行中不自动漫步；`BubbleView.notify()` 非打断队列——流式中让路、有气泡时排到队尾）；`src/settings/{index.html,settings.css,index.ts}`（番茄钟时长卡片、范围校验、独立保存与提示；窗口高度 620 → 740）。
- 命令入口：托盘保持 PRD 的 4 项（打开设置 / 暂停番茄钟 / 安静模式 / 退出）；桌宠右键菜单新增 开始专注 / 暂停|继续 / 跳过 / 放弃。跳过专注进短休、跳过休息或放弃回 `idle`，都不计入统计；专注自然结束才记 1 个番茄并按本次配置时长累加分钟数。
- 验证：`npx tsc --noEmit` 通过；`.workbuddy/qa/pomodoro-test.ts`（不入库，假时钟）跑 119 项断言全过（状态机流转、每 4 个长休、跳过/放弃不计数、暂停冻结、休眠跨阶段一次结算、0 时长防死循环、30 天裁剪与损坏回退、编排层气泡/通知/动作/安静模式/时长下一段生效、状态描述文案）；本机真实键鼠走查：设置页时长校验与保存、右键菜单开始/暂停（计时冻结且变淡）/继续/放弃/跳过、脚边 `MM:SS` 与 `focus` 姿态实拍、1 分钟专注自然结束 → 气泡 + 通知弹窗 + `stats.json` 写入、短休结束回 `idle` + 气泡、安静模式下无气泡/待机姿态/通知照发/统计照记、托盘 4 项菜单空闲置灰与专注中「暂停番茄钟」亮起、6 分钟专注 1 分钟后「还剩 5 分钟，坚持住」只弹一次。走查后已恢复原 `config.json` 并删除测试生成的 `stats.json`。

## 最近提交

- `520d1f4` docs: 刷新进度页，纳入时间树本次提交
- `5f32d6d` feat: 自建进度时间树 doc/progress.html（scripts/progress.mjs 零依赖生成）
- `e89ed92` docs: 新增 doc/status.md 进度单与 M0 退出条件，忽略 .archify/

> 注：M0–M2 的代码、文档与 AGENTS.md 规则均已提交（`26e6e34`、`b6bd718`、`5386f2f`）；之后每个原子改动单独提交。
