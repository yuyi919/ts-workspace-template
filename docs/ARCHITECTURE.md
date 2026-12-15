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
- 每个 workspace 都有自己的 `tsconfig.json`。共享源码包不声明 DOM/Node 全局；Web 启用 DOM，工具配置仍可使用 Node 类型。Server 无 DOM。根项目负责全局工具和边界测试。新增包遵守同一约定。
- `packages/*` 默认为私有源码包。出现独立制品或发布边界时，再在该包的 `vite.config.ts` 增加 `pack`、声明文件和实际制品导出，另加隔离消费测试。浏览器应用仍走 Vite build，不改成 pack。
- 开发时浏览器经 Vite dev proxy 请求 Server；生产默认同源。模板刻意不选数据库、登录、部署平台、框架或 NSH 运行时。
