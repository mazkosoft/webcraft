# Webcraft M1-01j｜正式 HTML 工作台命令 → 隔离 M1 修订协议适配

- 日期：2026-11-18
- 基线：M1-01i 本地 `bae7a05` / GitHub `ea6bd65`
- 工作分支：`feat/m1-editor-command-bridge-20261118`
- 相关需求：R-011、R-016、R-019；工作包 TASK-M1-01、TASK-M1-02、TASK-M1-03、TASK-M1-05；AT-04、AT-10、AT-18 **整体验收未完成**
- ADR-01 / ADR-02：**未接受**，本轮仅增强实验协议与正式编辑器之间的可逆适配证据。

## 1. 背景、范围与核心决策

M1-01i 已将项目、身份、修订号、历史、预设和原 ZIP 放进一个原子 IndexedDB 记录，并可浏览器重开；但正式 HTML 工作台的 `record()` / `undo()` / `redo()` 仍在旧 `homepage-studio-source` 数据库内独立工作。不能直接把实验 IndexedDB 切换成生产自动保存后端，否则会破坏 DOM 匿名对象身份、样式重组、源码和旧项目协议。

本轮实施**明示、单向复制**与**实验命令适配层**，不接管正式编辑器保存按钮、自动保存、选择、预览或历史；M1 实验库依然独立。

## 2. 可见功能

**正式 HTML 工作台 →「文件」菜单：**

- 原有「迁移旧工程 ZIP / JSON（M1 实验）」继续打开独立实验页面；
- 新增「**将当前文档复制到 M1 实验库…**」，必须点击并确认，先调用工作台既有保存流程，再从当前 `project`、`packJournal(history,redo)` 和现有预设创建独立 `webcraft-m1-complete-snapshot` v2；
- 同项目 ID 的 M1 副本已存在时明确拒绝覆盖。正式 `homepage-studio-source`、原项目、既有历史和活动工作区不因复制而被替换；
- 直接从当前文档复制时，只有当前受支持的可编辑源工程，没有历史 ZIP 原件的字节副本，因此 `originalArchive=null`；**不能宣称自动保留了用户从未上传过的原版 ZIP**。

**M1 迁移实验页：**

- 经明确迁入或从 v2 数据库恢复后，若工程有已有 CSS 文件，新增「M1 隔离 CSS 编辑实验」；
- CSS 源码修改可提交为新修订；「撤销」「重做」根据持久历史推进新的修订号，绝不回写生产工作台；
- 有未保存 CSS 草稿时禁用原生 ZIP 导出及撤销，切换工程或清空预览需确认丢弃；
- 关闭浏览器、重新打开并从实验数据库恢复后，仍可看到最后保存的 CSS、修订号与撤销历史；从同一修订打包新版 M1 ZIP，使用原有可编辑 ZIP/原件完整性校验。

## 3. 新增命令协议

`src/m1-source-command-bridge.js` 复用实际工作台的 `applySourceHistoryChange()` 进行**脱离编辑器对象的 staged copy**：

- `file`：仅支持现有 `.css` 文件，不直接允许无审核 HTML / SVG / JS / 资源改写；
- `patch`：只允许已登记、同选择器集合的现有 HTML 页面补丁字段更新；新增/删除/重命名 DOM 对象身份必须走另一审查事务；
- `precision`：仅针对当前入口页面已经规范化的参考线/网格配置；
- `styles`：仅限旧工作台的 `before/after.files` 已存在 CSS 文件集合，拒绝附带 HTML、页面补丁或绑定缓存的隐性变更。

`stageM1EditorHistoryAction()` 严格校验 change.before 与当前源对象、后状态、文件与选择器集合、`validateSource()`、`validateSourceIdentityLedger()`；撤销和重做只读取**已持久化**的最新历史栈，拒绝调用方直接指定替代历史命令。超过历史条数/体积预算时不允许悄悄丢弃当次新操作。

`src/m1-complete-revision-store.js` 新增 `commitEditorAction(id,expectedRevision,{type:'apply'|'undo'|'redo',change?})`：先验证整份 v2 修订、CAS 检查修订号，在同一个 `readwrite` 事务把 staged project/identity/journal、原有预设和备份存为一个新修订；事务 `oncomplete` 才报告成功。可测试性故障注入使写入后 abort 完整回滚。新回执 `receipt.mode='editor-command'`、`fromRevision`、`kind`、`path`、`direction` 有严格校验；旧 `initialized` / `reviewed-html-update` 保持可读。

**重要区别：** CSS 快速命令不等于源代码结构人工审核；任何修改 HTML 源字节的行为仍必须经 `prepareReviewedSourceHTMLUpdate()` 逐项明确 confirm 后走 `commitReviewed()`。禁止把改动 HTML 的 `file` 命令伪装成 CSS 编辑。

## 4. 测试与证据

- Node 全套单元/契约：**277/277 PASS**，新增 `tests/m1-editor-command-bridge.test.mjs` 的 7 项命令形状、反向历史、身份保护及回执测试；
- 构建：`node scripts/build.mjs` **PASS**，新增模块包含在语法检查及静态分发；
- 真实 Chrome / Edge 修订事务：**各 19/19 PASS**，包括原 12 项与新增 CSS apply/undo/redo、现有选择器 patch、安全拒绝 HTML 与新 DOM identity、CAS 并发、写后 abort 全回滚、修订 8 的 ZIP 往返；
- 真实 Chrome / Edge 迁移/编辑 UI：**各 25/25 PASS**，包括旧工程迁移、编辑 CSS（修订 1→2→3→4）、撤销重做、关闭重开后 ZIP 中的 CSS/历史/预设备份、未保存草稿禁导出、正式编辑器手动复制与同 ID 不覆盖；
- 旧编辑器 Chrome / Edge 完整回归：**各 19/19 PASS**（全新独立测试端口 43168）。旧测试服务器预览会话上限为 8，重复跑 M1 GUI 测试时旧端口曾因会话槽满出现 iframe 不加载，并非新代码破坏预览；已让 M1 GUI 测试结束时显式关闭源工作台释放预览 session，再在空会话服务器复测。

## 5. 限制与下一阶段

1. **尚未**把 v2 作为生产自动保存/撤销的唯一写入源；正式编辑器与 M1 CSS 实验编辑器仍是独立工作区。正式编辑器也不能直接通过「打开 M1 ZIP」进入原本正在编辑的项目继续完整视觉编辑，AT-10/AT-18 不得签收。
2. 本轮 M1 CSS 面板不是完整视觉 IDE；它只编辑工程既有 CSS 文件。新增/删除 HTML 元素、资源/路径重命名、SVG path 身份、跨页组件、响应式图形命令仍需补齐单一事务/人工审核。
3. 实验性工作区只保存在当前浏览器独立 v2 IndexedDB，不能保证浏览器隐私清理、磁盘配额耗尽时仍存在；务必另存 ZIP 备份。
4. 单向复制正式编辑器工作区只建立**首次**同 ID 实验副本；正式编辑器随后的修改不会自动同步到该实验副本。若已存在同 ID 工程，用户需保留现有记录、另行导出备份；目前没有危险的“覆盖/强制合并”按钮。
5. 撤销/重做在实验库按新修订号递增，历史追溯为有限 60 项栈，不能声称具有无限版本时间旅行或完整视觉命令覆盖。
6. ADR-01、ADR-02 仍待项目所有者确认；所有变更保留独立 Draft PR，不合并 `main`。

**建议下一切片：M1-01k —— 正式 HTML 工作台的非破坏式「打开 M1 原生工程副本」与历史恢复，先实现显式新副本预览/编辑并验证不覆盖旧文档，再研究生产单一写入协议。**
