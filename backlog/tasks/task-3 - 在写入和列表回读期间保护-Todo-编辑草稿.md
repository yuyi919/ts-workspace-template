---
id: TASK-3
title: 在写入和列表回读期间保护 Todo 编辑草稿
status: Done
assignee:
  - '@codex'
created_date: '2026-12-29T10:05:14Z'
updated_date: '2026-12-29T10:15:03Z'
labels: []
dependencies: []
priority: high
ordinal: 3000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
独立浏览器复现了三个问题。旧行可覆盖新值，异常成功响应会清空草稿，另一页删除后仍向旧 ID 发起改名。保留现有 Effect UI 与 oRPC 契约。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 列表回读期间旧行不可编辑、切换或重复删除，既有编辑暂停保存，读失败可只重试读取
- [x] #2 由共享契约验证全部 RPC 响应，204、畸形成功与网络失败保留草稿，合法响应正常完成
- [x] #3 已声明的 NOT_FOUND 或完整成功的刷新确认目标已删除后，保留草稿并明确提示另存，不能自动新建或因筛选及读取失败误判
- [x] #4 通过可控时序的回归测试、隔离客户端过程声明正反例、工作区验证及构建后的浏览器复验
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
先在真实构建上重现问题，使用 Effect UI TestHost 和真实 RPCLink 控制返回时序。修正旧行读写窗口、引入响应校验插件并保留可辨别错误，处理删除与断网的恢复路径。追加独立包消费者契约检查，再运行 verify 和浏览器多页面回归。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
原始构建复现旧标题回写、错误 204 清空草稿和删除后重复改名。隔离复核又发现同名过程错误被重判为业务错误、无关 Todo 误确认和未确认新增的重交窗口。NOT_FOUND 改为携带目标 ID，客户端核对写入字段，回读期间阻止重交。隔离消费者曾将标题类型故意放宽，新检查能捕获退化。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Effect UI 在回读期间锁定旧行，确认删除后明确另存或放弃。RPCLink 使用共享契约校验所有结果。pnpm run verify 8/8，各套件共 33 项测试通过，含真实 HTTP、TestHost、独立声明消费和生产制品冒烟。独立 Chromium 验证 11 个场景通过，含双页面并发、窄屏键盘与错误响应。没有自动重放或部署。旧服务缺少错误 ID 时以完整回读确认删除。
<!-- SECTION:FINAL_SUMMARY:END -->
