# SKILL 使用路线图

> 依据：本机已安装的用户级 SKILL（`~/.workbuddy/skills` → `~/.agents/skills`，共 34 个）与 WorkBuddy 内置 SKILL。
> 用法：用户级 SKILL 全部设置为**手动触发**，需要在对话里点名（如「用 grill-me 问我」或 `/grill-me`）才会生效。

## 一、手头可用的 SKILL 盘点

### 用户级（34 个）

| 分组 | SKILL | 一句话作用 |
| --- | --- | --- |
| 思考与提问 `thinking/` | `grill-me` / `grilling` | 通过连续追问把想法或方案问透（二选一，`grill-me` 更偏打磨方案） |
| | `think-twice` | 提问前先查本地文档和网络，再产出结构化需求清单，避免瞎问 |
| | `in-your-own-words` | 用你自己的话复述用户目标，确认没理解偏 |
| | `reframe` | 借用成熟领域的词汇重新描述要做的东西 |
| | `how` | 讲清一段代码/功能运行时怎么走、该放哪一层 |
| | `why` | 讲清某个设计为什么这么做、有什么取舍 |
| | `teach` | 把一堆材料讲成普通人能懂的样子 |
| | `to-questionnaire` | 把拿不准的决策变成问卷让别人填 |
| | `reflect` | 从对话里提炼经验，沉淀成对 SKILL 的修改 |
| | `show-me-your-work` | 为长任务维护一份决策日志（TSV：做了什么、为什么、证据、结果） |
| 写作 `writing-docs/` | `technical-writing` | 技术文档分层写作规范（PRD、RFC、README） |
| | `writing-for-agents` | 写 AGENTS.md / CLAUDE.md 这类给 AI 看的文档，或新建 SKILL |
| | `unslop` | 去掉文字里的 AI 味、套话 |
| | `bro` | 把上一条消息说成人话 |
| | `wait-what` | 上一条没讲明白时，换个说法重讲 |
| | `in-your-own-words` | （见上） |
| | `concept-checker` | 解释概念并沉淀成条目 |
| 架构与工程 `arch-eng/` | `archify` | 把需求、Mermaid 或代码画成架构图、时序图、状态机、ERD 等 |
| | `archify-pr` | 把分支改动 / PR 讲成架构图和流程说明 |
| | `graphify` | 对代码库建关系图，并基于图回答代码库问题 |
| 设计与创意 `design-creative/` | `design` | 综合设计：品牌、设计 token、UI 风格、logo |
| | `design-system` | 设计 token 三层体系、组件规范 |
| | `brand` | 品牌语气、视觉识别、宣传物料规范 |
| | `banner-design` | 社交平台/仓库 banner 等宣传图 |
| | `slides` | 用 HTML 做带图表和设计 token 的演示页 |
| | `close-up-selfie` | 真人手机前置自拍风短视频（**与本项目无关**） |
| 界面 `ui-frontend/` | `ui-ux-pro-max` | 网页/移动/桌面端 UI/UX 设计、评审、修复 |
| | `ui-styling` | shadcn/ui + Tailwind 落地界面 |
| 工作流 `agent-workflow/` | `agent-reach` | 只读抓取各平台内容（GitHub、B 站、小红书、YouTube 字幕等），不提供写操作 |
| | `ketchup` | 快速补课：上次聊完到现在发生了什么、有哪些等你决定 |
| | `recall` | 从历史对话和现场状态重建上下文简报 |
| | `sharpen` | 把任务往深处想一层，再重写提示词 |
| | `handoff` | 把长对话压缩成交接文档，给下一个会话/agent 用 |
| | `automate-me` | 把你的协作偏好沉淀成一个 `*-mode` SKILL |

### WorkBuddy 内置（与桌宠项目相关的）

| SKILL / 能力 | 用途 |
| --- | --- |
| 图像生成 ImageGen、多模态生成（图生视频 / 3D） | 概念图、表情差分、动作参考、3D 预览 |
| `buddy-image-processing` | 抠图去背景、清晰增强、人脸/老照片修复、加水印去水印——做透明底 sprite 素材必备 |
| `workbuddy-docx` / `workbuddy-pdf` / `workbuddy-xmind` | Word 文档、读 PDF、思维导图 |
| `workbuddy-sheetagent` | 读写 Excel/CSV：台词表、动作词表、i18n 文案表、素材清单 |
| `workbuddy-pptx` | 生成 PPT（立项路演、发布介绍） |
| `workbuddy-html` | 数据看板、配置页、文档站等网页 |
| `cloud-service` | 需要云端时：账号登录、同步记忆、代理模型调用、文件存储 |
| `发布为应用`（sites） | 把静态站 / 小应用发布成在线链接 |
| `tencent-docs` / `library` | 在线文档、资料库 |

## 二、路线图：从立项到发布

### 阶段 0：立项与定位（现在在这里）

| 推荐 SKILL | 怎么用 | 产出 |
| --- | --- | --- |
| `grill-me` | 让 AI 围绕「刻晴桌宠到底做什么」连续追问，逼出真正的需求 | 一页需求要点 |
| `think-twice` | 先让它查清本地已有资料和 Coopanion 这类竞品，再列「还需要你回答的问题」 | 需求清单 |
| `in-your-own-words` | 确认双方对目标的理解一致 | 目标陈述 |
| `reframe` | 用更准确的产品词（陪伴、养成、桌面情境感知……）重新定义项目 | 产品定位句 |
| `to-questionnaire` | 有拿不准的取舍（比如功能方向）时，做成问卷给自己或朋友填 | 问卷 |
| `recall` / `ketchup` | 换了新会话或隔了几天，先恢复上下文 | 上下文简报 |

### 阶段 1：调研与拆解参考项目

| 推荐 SKILL | 怎么用 | 产出 |
| --- | --- | --- |
| `agent-reach` | 只读抓取 Coopanion 的 README/issues、B 站/YouTube 的演示视频与字幕 | 调研素材 |
| `how` | 读它的运行时链路：气泡消息从模型到屏幕经过了哪些进程 | 理解笔记 |
| `why` | 追问它为什么把设置窗口和内核分开、为什么 CUA 默认关闭 | 设计取舍清单 |
| `teach` | 把 Coopanion 的架构讲明白 | 可直接写进文档的解释 |
| `graphify` | 对 Coopanion 这种 1800+ 文件的仓库建关系图，回答「某功能在哪」 | 代码地图（可选） |
| `archify` | 把架构、时序画出来 | 架构图 / 时序图 |

### 阶段 2：方案与文档

| 推荐 SKILL | 怎么用 | 产出 |
| --- | --- | --- |
| `technical-writing` | 按规范写 PRD、架构设计、接口说明 | `doc/prd.md`、`doc/architecture.md` |
| `writing-for-agents` | 写 `AGENTS.md` / `CLAUDE.md`，让后续 AI 会话守规矩 | 仓库根目录的代理说明 |
| `archify` | 给方案配架构图、状态机（桌宠状态：待机/说话/被拖拽/专注计时） | 图 |
| `show-me-your-work` | 长任务期间记录每个决策和证据 | 决策日志（可放 `doc/log/`） |
| `workbuddy-docx` | 需要交 Word 格式的立项书或设计文档时 | `.docx` |
| `slides` 或 `workbuddy-pptx` | 要给别人讲这个项目时做演示 | 演示稿 |

### 阶段 3：形象与品牌

| 推荐 SKILL | 怎么用 | 产出 |
| --- | --- | --- |
| `design` | 定整体视觉方向：Q 版刻晴的配色、紫/雷元素、界面风格 | 视觉规范 |
| `design-system` | 把配色、字号、圆角、动效时长写成 token，桌宠 UI 和设置窗口共用 | `design-tokens` |
| `brand` | 定性格与语气（刻晴的人设：认真、要强、偶尔傲娇），写进对话风格指南 | 语气指南（可选） |
| 图像生成（ImageGen） | 出概念图、表情差分草图、动作参考 | 概念素材 |
| `buddy-image-processing` | 把生成图/画稿抠成透明底、放大修复、统一尺寸 | 可用 sprite 素材 |
| 多模态生成（图生视频 / 3D） | 做动作预览或 3D 形象探索（可选） | 预览视频 / 模型 |
| `banner-design` | 做仓库 banner、宣传图 | 宣传图 |

> 注意：刻晴角色版权属于米哈游。公开仓库只提交自绘/自制素材或占位形象，原版角色素材放本地。AI 生成只能作参考，最终需要画师或自己绘制。

### 阶段 4：UI 与原型

| 推荐 SKILL | 怎么用 | 产出 |
| --- | --- | --- |
| `ui-ux-pro-max` | 设计设置窗口、气泡、右键菜单、托盘菜单的交互与布局 | 界面方案 |
| `ui-styling` | 用 Tailwind / shadcn 风格落地设置窗口前端 | 前端代码 |
| `workbuddy-html` | 先做可点击的 Web 原型或调参面板（动作、大小、透明度） | 原型链接 |
| `mini-program-development` | 仅当以后要做微信小程序端 | — |

### 阶段 5：开发实现

| 推荐 SKILL | 怎么用 | 产出 |
| --- | --- | --- |
| `how` | 动手改某块前先搞清现有代码怎么跑 | 改动方案 |
| `think-twice` | 拿不准某个 API、打包配置时，先查证再问人 | 查证结论 |
| `graphify` | 代码库变大后查模块关系、影响面 | 关系图 |
| `workbuddy-sheetagent` | 维护台词表、动作词表、i18n 文案表、素材清单等表格 | xlsx/csv |
| `cloud-service` | 需要账号、云同步记忆、代理模型 Key 时接云端 | 后端能力 |
| `archify-pr` | 每个功能分支合并前，把改动讲成图和说明 | PR 说明 |

### 阶段 6：测试、文档与发布

| 推荐 SKILL | 怎么用 | 产出 |
| --- | --- | --- |
| `show-me-your-work` | 记录测试/验证证据，方便回看 | 决策与验证日志 |
| `unslop` | 清理 README、更新日志、界面文案里的 AI 味 | 定稿文案 |
| `technical-writing` | README、CHANGELOG、贡献指南、安装说明 | 发布文档 |
| `workbuddy-pdf` | 读模型/框架的 PDF 文档或规范 | 阅读笔记 |
| `发布为应用`（sites） / `workbuddy-html` | 做项目主页或文档站并发布 | 在线页面 |
| `workbuddy-pptx` | 发布介绍演示 | `.pptx` |
| `banner-design` | 发布宣传图 | banner |
| `agent-reach` | **只读**，可用来回看各平台反馈；发帖、评论需自己手动 | — |

### 阶段 7：贯穿全程（收尾与交接）

| 推荐 SKILL | 使用时机 |
| --- | --- |
| `handoff` | 对话太长、要换会话或交给别人继续时，压缩成交接文档 |
| `ketchup` / `recall` | 隔了几天回来，先看进展和待决定事项 |
| `reflect` | 每个里程碑结束，把踩过的坑沉淀成经验 |
| `automate-me` | 想把「AI 该怎么配合我」固化成模式时 |
| `bro` / `wait-what` | 没听懂时让它用大白话重讲 |

## 三、最小必用清单

时间有限时，只保留这 8 个也能从立项走到发布：

1. `grill-me` —— 把需求问透
2. `technical-writing` —— 写规范文档
3. `archify` —— 画架构与状态图
4. `design-system`（或 `design`）—— 定视觉语言
5. `ui-ux-pro-max` —— 设计界面
6. `buddy-image-processing` —— 处理 sprite 素材
7. `show-me-your-work` —— 记录决策与验证
8. `unslop` —— 文案定稿去 AI 味

## 四、不建议 / 二选一

| SKILL | 建议 |
| --- | --- |
| `close-up-selfie` | 真人自拍短视频风，与桌宠无关，不用 |
| `grilling` | 与 `grill-me` 功能重叠，选一个即可 |
| `slides` / `workbuddy-pptx` | 做演示二选一 |
| `brand` / `design` / `design-system` | 个人项目先用 `design-system` + 简单配色即可，不必全上 |
| `graphify` | 对超大仓库效果好，小项目收益一般 |
| `mini-program-development` / `geo-map` / `tencent-docs` | 当前阶段不涉及 |
