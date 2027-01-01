# doc/ — 项目文档

这里存放所有面向人的文档。`doc/log/` 专放日志。

## 目录

| 文件 | 说明 |
| --- | --- |
| `status.md` | 当前进度：此刻在哪个里程碑、下一步、卡点，每次收尾更新 |
| `progress.html` | 进度时间树（由 `scripts/progress.mjs` 生成，不手改）：横轴日期，枝条是日志与提交 |
| `prd.md` | 轻量个人版 PRD：范围、决策、功能规格、技术方案 |
| `coopanion-analysis.md` | Coopanion 项目分析：技术栈、架构、功能、可借鉴与要避开的坑 |
| `skill-roadmap.md` | SKILL 使用路线图：从立项到发布 |
| `log/` | 开发日志，见 `log/README.md` |

## 约定

- 文件名：小写英文 + 连字符，如 `architecture.md`、`figure-pack-spec.md`。
- 一份文档只讲一件事；超过 300 行就拆分。
- 决策写结论和理由，不写过程流水账；过程放进 `log/`。
- 文档里不出现密钥、Token、个人账号信息。
- 第三方图片、角色美术、音频、模型权重一律不进仓库（见 `coopanion-analysis.md` 的版权提醒）。
