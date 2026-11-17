# Webcraft M1-01e：审核闸门与内存事务

日期：2026-11-17
基线：research/m1-dom-rebinding-candidates-20261117（GitHub d98f6fb）
分支：feat/m1-reviewed-migration-transaction-20261117
状态：M1 进行中；本切片属于内存准备层，不是生产持久化事务。

## 目标

在 M1-01c 身份登记和 M1-01d HTML/SVG 离线 DOM 重绑定候选之上，新增显式审核和全量快照比对。已确认的候选只是由调用方确认的迁移提案，不是密码学身份认证，也不是用户已通过 UI 审核的证明。

## 模块与作用域

新增 src/source-reviewed-transaction.js，API 为 prepareReviewedSourceHTMLUpdate(baseProject,proposedProject,ledger,decisions)。对每一条候选选择器，决策只能是 confirm 或 reject；未选择、拒绝或有歧义时返回 blocked，commit() 无法执行。即使改写返回的状态或审查列表，也不能解锁已阻止的内部事务。

限于同一工程、同一文件路径、同一补丁与元数据，仅允许现有 UTF-8 HTML 文件字节变化。若新增/删除文件、改名页面、编辑 CSS/SVG 资源、修改 patches、运行标记等，一律拒绝夹带变更。既有 editorBindings 或 bindingDiagnostics 缓存存在于变化的 HTML 页面时，必须先设计重建协议；当前明确阻止提交。

编排使用现有 validateSource / validateSourceIdentityLedger 和浏览器中离线模板的 planDOMRebindingCandidates。只有每条已有补丁都能找到候选、全部提交确认、没有冲突且缓存安全，才返回 ready-in-memory。

commit(currentProject,currentLedger) 再次比对准备阶段的完整工程及身份登记，防止期间其他编辑造成覆盖；成功时仅返回独立的 project、identityLedger、receipt 快照。receipt 标记 mode=detached-memory-only、persisted=false。原输入不修改、不写数据库、不写 ZIP，也不污染历史。

## 测试证据

- tests/m1-reviewed-transaction-browser.mjs：Chrome 12/12 PASS、Edge 12/12 PASS。
- 12 项覆盖：无审核阻止、两页 HTML/SVG 逐条确认、项目/身份 CAS 冲突、明确拒绝、重复 ID、无效审核指令、绑定缓存阻止、资源/路径/补丁越界、无变化拒绝、离线脚本不执行、对外报告篡改不改变提交门槛。
- tests/source-reviewed-transaction-contract.test.mjs：3 项 Node 输入与无浏览器时拒绝的合约测试。
- 完整 Node 单测、构建、Chrome/Edge 原有编辑流程回归的实际结果见本轮 PR 验收记录。

## 未完成，不得声称通过

1. 用户可见的冲突审核 UI 与人工逐项确认流程仍未实现；目前 confirm 由程序调用传入。
2. 尚无 IndexedDB 多对象原子事务、跨会话修订号、崩溃恢复、历史事务或原生 ZIP 持久化。内存快照交接不等同于可靠存储提交。
3. 还不支持页面改名、资源移动、引用路径修复、旧 DOM 缓存安全重建。
4. 匿名 SVG path、symbol/use 跨实例、外部 DOM 身份复用、复杂源码混合编辑均未解决。
5. ADR-01 与 ADR-02 仍未获接受；旧生产工程和 main 保持原样。M1 尚未签收。

## 下一步

优先定义唯一权威工程+身份登记的版本化事务边界，提供失败回滚、跨重新打开保留稳定身份、原生工程 ZIP 往返及 Chrome/Edge GUI 证据。获得架构决定与存储证明后，才能把审核 UI 接入实际保存与撤销历史。
