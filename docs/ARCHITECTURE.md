# 架构与宿主配置

当前只实现 `apps/smoke → packages/core`。core 不认识宿主；入口依赖 core 的公开 API，不直接引用源码路径。
目前只有穿透公开入口的 smoke 和编译门禁，没有完整的跨包策略检查器。不要把这个原型当成正式门禁已落地。

可选配置均未实装：

- **NSH**：一个入口与一个 nsh.json；复用项目固定版本的 NSH Skill，保留 NSH 的生成类型、check/test/bytecode。Web 与 Windows GPUI 分开验证。
- **浏览器 / System**：各入口独立构建；只在确有恢复或生命周期需求时加 headless replay / Effect；按实际制品保留许可和冷启动测试。
- **发布**：另开决策。默认无部署、无写权限、无发布任务。

在首个试点引入方向策略时，先用已有真实边界写正反例：公开子路径、内部深导入、反向依赖、环、未声明依赖。需要区分 type-only 时也要验证混合 import。
