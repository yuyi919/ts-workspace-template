---
id: TASK-2
title: 将 HTTP 分流与 oRPC 过程匹配分开
status: Done
assignee:
  - '@codex'
created_date: '2026-12-29T09:59:59Z'
updated_date: '2026-12-29T10:05:02Z'
labels: []
dependencies: []
priority: high
ordinal: 2000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
P0。当前宿主重复判断 RPC 前缀，静态文件也响应写方法。保持 Node 启停、每应用 Store、健康检查和独立部署边界。
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 宿主声明 HTTP 入口，RPCHandler 独占 RPC 前缀和过程匹配，未匹配 API 不进入静态服务
- [x] #2 健康检查、缓存与错误语义保留，静态资源只接受 GET/HEAD，有无静态目录的回归用例通过
- [x] #3 冻结安装、工作区验证和独立生产制品冒烟通过
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
先用同名静态资源与非读取方法复现边界问题。使用 Effect 内置 HTTP 匹配器注册宿主入口，保留 oRPC Node 适配器和 prefix/matched 回退。核对健康检查、缓存、命名空间边界、实例隔离和生产冒烟。
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
修复前同名 api/index.html 可让 GET /api 返回页面。改用 Effect FindMyWay 后覆盖有无静态目录、近似前缀和未匹配过程。独立制品冒烟发现并修正 effect/http 子路径未打包的问题。
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
HTTP 入口使用声明式匹配，RPCHandler 独占 RPC 过程与前缀。启用静态目录后，API 外的非读取方法统一返回 405。冻结安装和 pnpm run verify 均通过（8/8，17 个测试及两项隔离冒烟）。仅本地验证，未部署。
<!-- SECTION:FINAL_SUMMARY:END -->
