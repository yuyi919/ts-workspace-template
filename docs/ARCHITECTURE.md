# 架构与依赖方向

```text
apps/web ─┐
          ├─> packages/contract（协议）
apps/server┘
apps/web ─┐
          ├─> packages/shared（纯工具）
apps/server┘
```

- Web 只认识公开协议与纯工具，不引用 Server 源码。API 是运行时边界；Client 对未知响应做合同解码，Server 验证输入。健康检查和不存在的 API 路径不伪装成页面。
- Server 的 `createApp` 不启动监听；`server.ts` 管理端口、信号与静态目录。测试可用临时端口。构建包含应用及其运行时第三方依赖，Node 内置模块由 Node 提供。
- 在 Node 入口用 Effect 的 `FindMyWay` 注册健康检查、API 命名空间与静态资源。仅 oRPC 的 `RPCHandler` 匹配 RPC 前缀和过程。未命中的 API 返回 JSON 404，不能进入静态文件服务。静态文件只接受 GET 和 HEAD。
- 每个 workspace 都有自己的 `tsconfig.json`。共享源码包不声明 DOM/Node 全局；Web 启用 DOM，工具配置仍可使用 Node 类型。Server 无 DOM。根项目负责全局工具和边界测试。新增包遵守同一约定。
- `packages/*` 统一用 `vite.config.ts` 的 `pack` 构建。默认 `unbundle: true` 保留模块结构，生成 ESM 和声明，`exports.enabled: true` 管理公开出口；只有 `entry` 指定的入口公开，不把内部文件全暴露出去。应用从生成的 `dist` 消费，不配指向源码的替代导出。见 [ADR 0002](adr/0002-packed-shared-packages.md)。
- 开发时浏览器经 Vite dev proxy 请求 Server；生产默认同源。Effect UI 用 Query 读取列表，用 Command 执行写入并使列表缓存失效。oRPC v2 通过 @orpc/effect 连接客户端与服务端的 Effect 逻辑。每个 createApp 实例独享内存存储，不含数据库和登录。见 [ADR 0003](adr/0003-effect-ui-orpc.md)。
