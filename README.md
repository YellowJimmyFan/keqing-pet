# Q版刻晴桌宠（暂定名）

一个以 Q 版刻晴为形象的桌面宠物项目。灵感来自 [Coopanion](https://github.com/Pal-AI-Lab/Coopanion)，但在形象和功能上独立设计。

> 当前状态：立项阶段，仓库里只有文档与目录骨架，代码尚未开始。

## 目录

| 路径 | 内容 |
| --- | --- |
| `doc/` | 项目文档：需求、分析、方案、设计、路线图 |
| `doc/status.md` | 当前进度：在哪个里程碑、下一步、卡点 |
| `doc/progress.html` | 进度时间树：把 status、提交和日志画成时间树（`node scripts/progress.mjs` 刷新） |
| `doc/log/` | 开发日志，按日期命名 `YYYY-MM-DD.md`，只追加不覆盖 |
| `doc/prd.md` | 轻量个人版 PRD：范围、决策、功能规格、技术方案 |
| `doc/coopanion-analysis.md` | 参考项目 Coopanion 的技术与功能分析 |
| `doc/skill-roadmap.md` | 从立项到发布各阶段该用的 SKILL 清单 |

## 文档约定

- 新文档放 `doc/`，文件名用小写英文加连字符。
- 每次有实质进展，在 `doc/log/` 追加一条当天日志，写清楚：做了什么、决定了什么、卡在哪、下一步。
- API Key、账号、Token 不写进任何文档和提交。
