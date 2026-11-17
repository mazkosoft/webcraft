# M0｜R-001—R-019 需求覆盖实况

> 2026-11-17，基线 `f269e35`。状态仅描述**源码可见能力**，不等于 L2/L3 体验验收。
> 状态含义：`部分` = 存在一些支撑代码但未达到完整契约；`缺失` = 未发现目标级实现；`未知` = 不能仅靠源码断定。全部结论需后续实测复核。

| R-ID | 目标简述 | 现状 | 证据 / 限制 | 对应验收 |
|---|---|---|---|---|
| R-001 | 多页面、可选公共布局 | 部分 | `src/model.js` 有 pages；`src/source-project.js` 有源页面枚举；尚未证明可选公共布局同步 | AT-02/11 |
| R-002 | 框、嵌套、跨框拖动 | 部分 | `src/scene.js` 和 `src/structural-model.js`；两种编辑器范围不同 | AT-03/04 |
| R-003 | 自由/自动排列、响应式 | 部分 | `src/layout-model.js`、`src/grid-track-editor.js`、`src/document-model.js`；复杂情况未验收 | AT-03/12 |
| R-004 | 清晰属性栏 | 部分 | `src/inspector-sections.js`、`src/source-ui.js`，仍有重叠/高密度 UI | AT-05/17 |
| R-005 | 浮动停靠/图标折叠 | 部分 | `src/workspace-layout.js` 支持多种模式及持久化；实际 GUI 手感未验收 | AT-06 |
| R-006 | 图形/路径/SVG | 部分 | `src/drawing.js`、`src/path-edit.js`、`src/studio.js` | AT-13 |
| R-007 | 分层外观、组合效果 | 部分 | `src/appearance-model.js`、`src/appearance-layers.js`；导出一致性待测 | AT-07 |
| R-008 | 复制样式、吸管与独立副本 | 部分 | `src/shared-styles.js`、`src/appearance-panel.js`；没有全链路通过证据 | AT-07 |
| R-009 | 关联主组件、覆盖、解除关联 | 缺失（完整目标） | 存在局部共享样式代码，但未发现完整跨页面实例同步闭环 | AT-08 |
| R-010 | 项目/个人两级资源库 | 部分 | `src/gradient-presets.js`、`src/css-library.js`；完整组件包导入分享待做 | AT-09 |
| R-011 | 可解包原生 ZIP 工程 | 部分 | `src/native-project.js` 已有 `source/`、`site/`、清单；未统一旧自由画布数据。新版工作台目前的 JSON 项目备份与静态网站 ZIP 是两种产物；网站 ZIP 不能直接选取导入（须先解压为文件夹），详见 `M0_EDITOR_IMPORT_MENU_UX.md` | AT-10/14 |
| R-012 | 站点/组件/图形导出 | 部分 | `src/export.js`、`src/native-export.js`，格式和依赖闭包需实测 | AT-09/14/15 |
| R-013 | 自定义光标与脚本隔离 | 部分 | `src/source-ui.js` 的脚本开关、iframe；同源沙箱需审计 | AT-16 |
| R-014 | 项目首页/可选引导 | 部分 | `src/source-ui.js` 定义首页，但 `src/app.js:init()` 默认直接进入工作区 | AT-01 |
| R-015 | 开放协作与版权边界 | 部分 | `docs/webcraft-spec/07_ONBOARDING_PUBLISH_GOVERNANCE.md`；许可待决定 | AT-19 |
| R-016 | 撤销、保存、恢复、升级 | 部分 | `src/storage.js`、`src/history-journal.js`、`src/source-history-operations.js`；两套历史 | AT-10/18 |
| R-017 | 简单交互 | 部分 | `src/interaction-model.js`、`src/interaction-panel.js`；受脚本与导出范围限制 | AT-11/20 |
| R-018 | 保存与发布分离 | 部分 | `src/source-ui.js` 有保存/交付弹窗；发布引导与持续更新链路未完成 | AT-15 |
| R-019 | 工具栏/焦点/精调一致 | 部分 | `src/shortcuts.js`、`src/design-session.js`、`src/precision-ui.js`，非统一工程模型 | AT-04/05/17 |

## 使用规则

1. 改某个 R-ID 前，读取该行证据和 `06_ACCEPTANCE_TEST_MATRIX.md` 对应 AT-ID。
2. **完整的“部分”并非完成**；验收必须包含取消/撤销/保存重开/导出。
3. 代码改完，只在当前 PR 中标注“工程通过”；用户与独立验收者复核后方可改变体验状态。
4. 任何未实测项不得改写为“已完成”。
