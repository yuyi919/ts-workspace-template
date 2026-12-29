# ADR 0003 · 使用 Effect UI 和 oRPC v2 实现 Todo

状态：采纳（2026-12-29）

## 背景与约束

模板要展示从浏览器到 Node 的读写、校验和失败恢复。Web 不能导入 Server，生产环境只复制两份 dist。

## 候选与取舍

原生 DOM 的依赖少，需手写请求状态和刷新逻辑。Effect UI 复用同一套 Schema 和 Effect 运行时，代价是浏览器包变大，维护者还需理解 Query 和 Command。选共享契约让两个应用都从公开入口获得类型，避免前端依赖服务端实现。

## 决策与非目标

默认模板采用 Effect UI 和 oRPC v2 的 Todo 示例。以浏览器与 Node 的真实联调、共享契约和独立制品验收为选型依据。派生项目可以替换 UI 层，仍需验证相同的端到端行为。

- contract 用 Effect Schema 定义 Todo，经 Standard Schema 接入 oRPC。服务端验证输入与输出。客户端通过 RPCLink 的 ResponseValidationLinkPlugin 校验列表和每次写入的响应，成功响应还要与写入时发送的 ID、规范化标题或完成状态一致，才能清空已提交的草稿。
- Web 用 BrowserHost 挂载组件。组件管理草稿、筛选和操作状态。写入结束后按标签刷新列表，回读期间禁用旧行操作和已有编辑的保存。手动刷新只触发重新查询。
- 改名收到契约声明的 `NOT_FOUND` 且错误数据中的任务 ID 与请求一致，或成功回读的完整列表已不含编辑目标时，保留草稿供用户选择另存或放弃。筛选结果、网络失败和响应格式错误不作为删除依据。写入结果不确定时先核对列表，禁止自动重放。
- Node 用 Effect 内置的 FindMyWay 声明健康检查、API 与静态资源入口，RPC 前缀与过程匹配交给 oRPC 的 RPCHandler。保留 Node 适配器以复用现有启停流程，避免额外的 HTTP 框架。
- 服务端用 handlerGen 执行处理器，通过 Effect Context 提供实例级 TodoStore。完成操作显式提交目标值，重复请求不会反转状态。当前不提供跨实例同步、持久化和身份隔离。

## 可重复证据

在 Node 26 下运行 pnpm run verify。HTTP 测试覆盖写入、重复完成、空白标题和已删除记录，Effect UI TestHost 通过真实的 RPCLink 验证延迟回读、错误响应与草稿恢复。独立消费者检查过程声明，生产检查从隔离目录启动。浏览器操作与断网重试见根目录 README，需单独执行。

## 回滚与复查条件

若升级后 HTTP 匹配或独立打包回归，先回退宿主路由与对应打包配置，保留 RPC 契约。若体积或维护成本超出项目需求，可保留 RPC 和契约，仅替换 Web 视图与查询层。若需整体回滚，回退引入该示例的主线合并，按恢复后的锁文件重新安装依赖并运行 `pnpm run verify`。
