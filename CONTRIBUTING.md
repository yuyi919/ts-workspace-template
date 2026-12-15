# 开发与验证

按 `.node-version` 和根清单使用固定 Node、pnpm，执行以下和 CI 相同的命令：

```text
pnpm install --frozen-lockfile
pnpm exec vp check
pnpm exec vp test run
pnpm exec vpx ./apps/smoke/src/main.ts
```

新增依赖时先在对应消费方声明；公共版本可进 catalog。锁文件更新后用全新安装复验。
工作区私有源包不单独打包。新宿主提供自己的 check、测试与制品 smoke，不能用这个 headless 示例冒充 UI 验收。
