# 从模板校准模块边界

新项目用一条真实写入路径替换下例。记录谁拥有状态和失败处理、哪些调用方共享同一规则、通过什么入口访问，以及哪条依赖会破坏边界。改包名、宿主或构建方式时同步复核[架构说明](../../docs/ARCHITECTURE.md)和[工作区测试](../../tests/workspace.test.ts)。

## 可替换示例 · 修改 Todo 标题

- **状态归属**。Web 维护编辑草稿，经客户端提交修改。Server 的 `createApp` 为每个应用实例创建独立存储，服务端负责更新记录。Web 不导入 Server 源码。
- **改名结果**。[服务端的 `rename`](../../apps/server/src/router.ts) 只更新已有记录，找不到时返回 `NOT_FOUND`。[Web 看板](../../apps/web/src/board.ts)收到 `Saved` 后清空草稿，收到 `Failed` 时保留草稿，不自动改为新增。
- **契约与复用**。两端从 `@starter/contract` 读取协议，从 `@starter/shared` 复用纯函数 `normalizeLabel`。网络请求、存储和仅用于界面的交互状态保留在各自应用。增加字段先确认是否跨越协议，再决定是否调整契约。
- **公开入口**。消费端用包名导入。即使构建产物里有 `label` 模块，直接导入 `@starter/shared/src/label` 也绕过了公开入口。按 [ADR 0002](../../docs/adr/0002-packed-shared-packages.md) 调整 `pack.entry`，重新构建并核对生成的 `exports` 及声明。

## 如何验证

检出后可直接在仓库根运行只读审计。

```sh
node .agents/skills/module-boundaries/scripts/audit-boundaries.mjs --json
```

默认扫描 TypeScript 源码和测试中的相对静态引用。检查 `skipped` 中的资源、动态引用和测试样本。包名可能计入 `external`，路径别名也可能漏扫。逐一对照依赖声明、TypeScript 路径和打包器别名，确认实际解析到的入口。需要限定范围时，按[校准指南](../skills/module-boundaries/references/calibration-guide.md)在本目录增加 `boundaries.config.json`。

按[开发约定](../../CONTRIBUTING.md)安装依赖并运行 `pnpm run verify`。工作区测试检查依赖声明、深导入、宿主限制和包依赖环。[隔离消费者](../../scripts/smoke-packages.mjs)从产物验证 JavaScript 入口和类型声明。审计没有候选项时也要保留这些检查。
