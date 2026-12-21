---
id: TASK-1
title: 以 Effect UI 与 oRPC v2 实现全栈 Todo 示例
status: Done
assignee: []
created_date: '2026-12-21T12:16:26Z'
updated_date: '2026-12-21T12:23:39Z'
labels: []
dependencies: []
ordinal: 1000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
替换问候示例，保留四包边界和可独立运行制品。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 浏览器通过真实 RPC 完成增改勾删、筛选和错误恢复
- [x] #2 契约与内存服务通过测试，pnpm run verify 通过
- [x] #3 说明启动、验收与内存生命周期
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
共享契约与解码 → 请求上下文注入内存服务 → Effect UI 查询和命令 → 真实 HTTP、浏览器与隔离制品验收，记录使用说明。
<!-- SECTION:PLAN:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Effect UI 通过 oRPC v2 读写实例级内存 Todo。冻结安装和 pnpm run verify 全部通过（14 项测试，含独立制品验收）。Chromium 验证开发和生产环境 CRUD、筛选、重载与读取重试，生产版另测写入失败保留草稿。启动和复验步骤见 README。未引入持久化。
<!-- SECTION:FINAL_SUMMARY:END -->
