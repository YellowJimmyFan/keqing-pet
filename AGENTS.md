# AGENTS.md

给在本仓库工作的 AI 代理的常驻规则。产品规格、设计决策和默认参数以 `doc/prd.md` 为准。

## 长期工作规则

* 

## 先读对应文档

| 情形 | 读这个 |
| --- | --- |
| 实现或修改功能，查默认参数、目录结构和里程碑 | `doc/prd.md` |
| 对照或借鉴 Coopanion | `doc/coopanion-analysis.md` |
| 选 skill，决定某个阶段走哪套流程 | `doc/skill-roadmap.md` |
| 新会话接手，想知道项目做到哪一步 | `doc/status.md`（先看这页；图示版 `doc/progress.html`），再看 `doc/log/` 下最新日期的日志 |
| 新建或修改 `doc/` 下的文档 | `doc/README.md` |

## 硬约束

- 改代码前先确认是否碰到已锁定的边界。`doc/prd.md` §2.2 的「不做」清单和 §3 的决策表都算锁定项。要改其中任何一条，先改 `doc/prd.md` 写明理由，再改代码。
- 许可证是 MIT。Coopanion 是 AGPL-3.0：只借鉴设计，代码、素材和 `model.json` 格式都不搬。
- 进版本库的形象只有自研的 `assets/packs/placeholder/`。角色美术放本地 `assets/character/`（已在 `.gitignore` 里），用 `git add -f` 带进仓库同样不允许。
- API Key 只出现在本地 `config.json` 里，由 `safeStorage` 加密写入。仓库、文档、日志、提交信息里都不出现 Key、Token 和账号。
- 默认参数只写在 `src/shared/config.ts`，其他文件引用它，不另写一份数字。
- 模型调用只在主进程发起。渲染页经 preload 的白名单通道走 IPC，`contextIsolation` 保持开启。
- 验收按本机手动走查，不引入自动化测试框架（`doc/prd.md` §2.2、§7）。
- 文档、界面文案、日志用简体中文。

## 每次改动的收尾

1. 改完代码，运行 `npx tsc --noEmit`，再用 `npm start` 在本机 Windows 上把改动的流程手动走一遍。类型检查无报错、流程可操作，才算完成。
2. 有实质进展时，更新 `doc/status.md`：当前里程碑、勾选已满足的退出条件、下一步、卡点、最后更新时间。它是「此刻在哪」的唯一事实来源，日志是流水账。更新后运行 `node scripts/progress.mjs` 刷新 `doc/progress.html`。
3. 有实质进展时，在 `doc/log/YYYY-MM-DD.md` 末尾追加一节，写清「做了什么 / 决定了什么 / 卡在哪 / 下一步」。当天还没有日志就按 `doc/log/README.md` 新建，并在它的索引表补一行。已有内容只追加，不改写。
4. 提交前看一遍 `git status` 和暂存区，确认其中没有 `assets/character/`、`.env`、API Key 和本地运行数据。
