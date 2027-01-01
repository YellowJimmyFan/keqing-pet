# STATUS — 现在在哪

> 最后更新：2027-01-01 15:16
> 读这一页就够；详细过程看 `doc/log/`，目标与规格看 `doc/prd.md`。
> 图示版进度时间树：`doc/progress.html`（运行 `node scripts/progress.mjs` 重新生成）。

## 一句话

规格与文档阶段已完成，**M0 尚未开工**：仓库里还没有 `package.json`、`src/`、`app/`，代码 0 行。

## 里程碑总览

| 里程碑 | 状态 | 出口（做完的标志） |
| --- | --- | --- |
| 立项与规格 | 已完成 | PRD 定稿、文档与规则齐全（见下方「已完成清单」） |
| M0 骨架与占位 pack | 未开始 | 下方 M0 退出条件全部勾选 |
| M1 对话 | 未开始 | 双击 / 热键唤出输入框，流式气泡可对话，Key 经 safeStorage 保存 |
| M2 番茄钟 | 未开始 | 状态机流转 + 脚边 `MM:SS` + 系统通知音 + `stats.json` |
| M3 情境感知 | 未开始 | koffi 取前台窗口并粗分类，冷却气泡，失败自动降级 |
| M4 记忆与设置收尾 | 未开始 | `memory.md` 读写注入清空，设置页补齐，首次启动引导 |
| M5 发布 | 未开始 | zip 便携包解压可跑，README 与占位 pack 收尾 |

## 当前里程碑：M0 骨架与占位 pack

退出条件（本机 Windows 手动走查，逐项勾选）：

- [ ] `npm install && npm start` 弹出透明、置顶、无边框的单个窗口
- [ ] 透明区鼠标穿透，只有桌宠与可交互矩形接收点击
- [ ] 占位 pack 显示在当前显示器工作区底边，`idle` 呼吸 + 眨眼
- [ ] 自动漫步沿底边左右走（30–60 秒一次、100–300px，可关），不跨屏
- [ ] 可拖到任意位置，松手落回所在显示器底边，拖动时 `drag` 倾斜回弹
- [ ] 左键单击 = 摸头/戳一下，右键 = 菜单，双击留给 M1
- [ ] 托盘 4 项：打开设置 / 暂停番茄钟（无任务置灰）/ 安静模式 / 退出；左键单击开设置
- [ ] 设置窗口空壳能打开
- [ ] `npx tsc --noEmit` 无报错

## 下一步（按顺序）

1. 搭骨架：`package.json`、`tsconfig.json`、esbuild 构建脚本、`app/main.ts`、`app/preload.ts`、`src/pet/`、`src/settings/`、`src/shared/config.ts`
2. 写自研占位 pack：`assets/packs/placeholder/`（SVG/Canvas 团子 + `pack.json` + 渲染引擎最小帧求值）
3. 接窗口交互：透明单窗 + 点击穿透 + 拖动 + 漫步 + 托盘 + 设置空壳
4. 按上面清单本机走一遍，全部勾选后进入 M1

## 卡点

- 无阻塞。
- 悬而未决：刻晴素材分层规格（PRD 已明确暂缓，不阻塞 M0–M2）；架构图是否导出进 `doc/` 待定，本地在 `.archify/architecture-keqing-pet-20270101-145957/keqing-pet-architecture.html`。

## 已完成清单（立项与规格）

- 仓库初始化并推到 GitHub（`main`），`doc/`、`doc/log/` 目录约定就位
- `doc/prd.md`：范围、决策、功能规格、默认参数、M0–M5
- `doc/coopanion-analysis.md`、`doc/skill-roadmap.md`
- `AGENTS.md`（项目规则与收尾步骤）
- 架构图（archify 生成，本地 `.archify/`，不入库）
- 进度时间树：`scripts/progress.mjs` 读本页 + git 提交 + `doc/log/`，生成 `doc/progress.html`（零依赖，离线可看）

## 最近提交

- `3c86d2a` 三轮 grill-me 结论写回 PRD，定稿需求与 M0–M5 里程碑
- `2eba067` 确认轻量个人版范围，新增 PRD，更新日志与索引
- `9b993df` 初始化仓库，建立 doc 与 doc/log
