# 项目技能

模板随 Git 提供以下完整技能。新项目检出即可用，安装依赖、构建和 CI 都不需要重新安装技能或克隆上游。

## 按需使用

- 设计或拆分模块、调整公开入口或依赖方向、评审结构时，优先使用 [module-boundaries](module-boundaries/SKILL.md)。按[本项目边界](../module-boundaries/profile.md)核对写入权、调用方和实际发布的入口。项目规则与扫描配置放在 `.agents/module-boundaries/`，新项目可直接替换示例。
- [backlog-workflow](backlog-workflow/SKILL.md) 用于查询和维护任务记录。先按[外部检查规则](../../docs/REVIEW.md)分诊，维护者确认实施范围后再关联或建单。用[只读脚本](backlog-workflow/scripts/inspect.mjs)查重时输入完整任务列表，裸编号要核实仓库。用法见[CLI 示例](backlog-workflow/references/cli-help.md)。
- [vite-plus-workflow](vite-plus-workflow/SKILL.md) 用于 Vite+ 工具链、构建与 CI。优先使用项目锁定的 Node、pnpm 和本地 `pnpm exec vp`。按[开发门禁](../../CONTRIBUTING.md)验证，任务依赖看[任务图](../../docs/TASKS.md)，集成问题再读[集成参考](vite-plus-workflow/references/integrations.md)。

本仓关闭 Backlog 自动提交和远程操作。协调者在共享基线上串行分配编号，每项任务只指定一名记录写入者。分支检查不能保证编号唯一，同号但范围或负责人不符时停写核实。只读复核者只回传证据。

共享计划与任务历史按[操作说明](backlog-workflow/references/operations.md)查阅。历史检索包括旧名、Git 历史和已有的 `backlog/archive/tasks/`。Done 不自动归档。架构取舍按[讨论记录](../../docs/discussions/README.md)和项目 ADR 维护。

## 维护外部副本

以上技能均来自 [workflow-skills](https://github.com/yuyi919/workflow-skills)，由维护者在项目根用 `npx skills` 按需更新。先检查[项目锁](../../skills-lock.json)中的来源、上游提交与本地差异。空结果或同名异源时先核实，保留项目特例，避免直接覆盖。

```sh
npx skills check backlog-workflow -p --source yuyi919/workflow-skills --json
# 仅在确认需要更新且没有未保留的本地改动时执行
npx skills update backlog-workflow -p --source yuyi919/workflow-skills -y
```

更新其他技能时将两条命令中的名称换成 `module-boundaries` 或 `vite-plus-workflow`。首次接入时按需替换名称和宿主。以下是可选维护工具的安装示例。

```sh
npx skills add yuyi919/workflow-skills -p -a codex --skill project-skills-update --copy --no-gitignore -y
```

更新后重复检查，确认只命中项目级目标，状态为 `up_to_date`、无本地修改且摘要与锁一致。核对许可、脚本和引用，运行 `pnpm run verify`，确认格式化未改写外部副本。将选定目录与 CLI 生成的锁文件一起提交。项目规则保留在上游目录之外，入口见[根指引](../../AGENTS.md)和本索引。
