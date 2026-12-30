# 任务与发布记录

本目录保留需要交接或追溯的证据。日常先读 [当前状态](../current-state.md)；只打开当前任务或对应发布记录，不通读全部历史。

| 用途 | 记录 |
| --- | --- |
| 容器入口和 WireGuard | [2026-12-30 隧道恢复与两台客户端自检](2026-12-30-wireguard-recovery.md) |
| 主站统一维护新版 Web | [2026-12-19 迁移范围、发布包和页面对照](2026-12-19-web-client-return.md) |
| 新版 Web 单站打包与课程管理修复 | [2026-12-16 本地联调、单站上线与回退](2026-12-16-vnext-single-release.md) |
| 前次主站后端发布：培训章节完成与课程详情 | [2026-11-25 培训发布、备份和浏览器验收](2026-11-25-training-course-progress.md) |
| 子节点 Agent 发布：Docker 同节点并发启动 | [端口冲突、发布与逐台验收](2026-11-14-docker-host-port.md) |
| 主站前端发布：组网页面布局与交互 | [2026-11-11 布局发布、验收、备份和回退](2026-11-11-teamlab-page-layout.md) |
| 已合入：TeamLab 接入 Netlab | [调用链、权限和工作区](2026-11-10-netlab-integration.md)，[PR #42](https://github.com/Y3X1L2/newGZCTF/pull/42) |
| 前次主站发布：Netlab 接入与场景迁移 | [2026-11-10 Netlab 与原四机场景迁移](2026-11-10-netlab-rollout.md) |
| 前次主站发布 | [2026-11-09 图表与页面文案](2026-11-09-ui-polish-rollout.md)、[历史负载](2026-11-09-history-rollout.md) |
| 开发验证：历史负载、文案与开源复用 | [任务记录](2026-11-09-platform-history.md)、[开源复用审计](2026-11-09-open-source-reuse-audit.md) |
| 已合入并部署：平台显示、交互与管理员删除账号 | [2026-10-18 平台体验](2026-10-18-platform-experience.md)，PR #35 于 11-09 合入 |
| 已部署：管理日志可读性与诊断 | [日志改造](2026-10-14-logs-readability.md)、[10-16 浏览器验收与业务边界](2026-10-16-logs-browser-acceptance.md) |
| 已完成：模块文档与自动维护及合并核验 | [2026-10-14 实施记录](2026-10-14-documentation-implementation.md) |
| 前次培训设置与分页发布 | [2026-10-11 培训动态设置与分页](2026-10-11-training-quota-settings.md) |
| 培训独立额度与实例隔离修复 | [2026-10-11 主线修复](2026-10-11-training-runtime-mainline.md) |
| TeamLab删除边界与Agent身份 | [2026-10-10 删除发布](2026-10-10-teamlab-delete-rollout.md) |
| 镜像迁移与回收验收 | [2026-10-09 第二批发布](2026-10-09-image-lifecycle-second-rollout.md) |
| 迁移来源未决问题 | [2026-09-02 历史核对](2026-09-02-migration-drift-reconciliation.md) |

## 什么时候建记录

跨会话、多模块、多人配合或涉及迁移/部署的任务，在开始时复制 [任务模板](task-template.md)，命名为 `YYYY-MM-DD-<task>.md`。写清目标、基线、分工、关键决定、测试、下一步；计划和结果都更新同一份文件。简单修改在PR里说明即可。

有首个有意义的提交后建立Draft PR，持续更新到可审查，再转Ready。PR负责讨论与审查，任务记录负责接手，两者相互链接，不复制整篇过程。仓库权限和任务授权仍决定谁可以合入或部署。

完成后将稳定行为写回模块/手册，遗留事项放到 [backlog](../backlog.md)，将记录标为完成并移出活动入口。保留发布身份、备份、恢复、失败和回退证据；旧数字、环境和一次性授权仅属于记录时点。
