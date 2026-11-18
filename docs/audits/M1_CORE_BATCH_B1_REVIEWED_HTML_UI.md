# Webcraft M1 核心批次 B1：HTML / DOM / SVG 稳定锚点人工审核入口

- 日期：2026-11-18
- 基线：核心批次 A `feat/m1-native-direct-library-and-identity-20261118` 本地 `2f273a8`
- 分支：`feat/m1-reviewed-html-rebinding-ui-20261118`
- 结果：**隔离 M1 实验工作区可逐对象审核现有 HTML 源码修改，并以单条 M1 修订原子保存**。
- 边界：**不是自动身份重绑定系统**；正式 HTML 编辑器保存权威仍在 `homepage-studio-source`，M1 实验库独立；**ADR-01/ADR-02 未接受、M1 未签收**。

## 目的

前序 M1-01d 与 M1-01e 实现了浏览器中 DOM/SVG 候选比较 `planDOMRebindingCandidates()`、封闭的 `prepareReviewedSourceHTMLUpdate()` 和 `executeTrustedReviewedHandoff()`。M1-01i 的 `commitReviewed()` 可以在完整修订记录中保存已审核 HTML 与相应撤销操作，但用户无法实际逐个查看与确认候选。

本轮完善**用户授权链**：编辑源文件的草稿不属于已保存修订；必须先给出可观察证据，用户逐项确认，明确同意且准确输入项目 ID，再原子提交。无法明确证实的重绑定不因“用户全选”而变成允许。

## 用户流程

1. 通过独立的 `m1-migration.html` 明确迁入旧可编辑 ZIP/JSON，或从已存在的 v2 M1 实验库存档恢复。
2. 在新增「DOM / SVG 身份逐项审核（实验）」区域选择**已有 HTML 页面**；修改离线文本框中的 HTML（不执行脚本、不会影响正式编辑器）。
3. 点击「只读分析变更与身份候选」：调用已有 `prepareReviewedSourceHTMLUpdate()` 对原 HTML 和提议 HTML 进行候选比较。逐项展示旧选择器→候选选择器、证据锚点种类与父级锚点；重复 ID、目标缺失、父级变动、对象类型/命名空间变化、过期缓存/绑定等问题显示为不能确认的冲突。
4. **每个候选默认未选中**。用户需逐项确认，另外勾选整体源代码变更确认并输入完全一致的工程 ID。任何冲突、遗漏、拒绝或未确认都会阻止保存。
5. 点击提交时，从当前文本框和勾选状态**重新创建带有私有审核授权的准备对象**，而不是信任之前 UI 的预览状态。 `commitReviewed(id,expectedRevision,prepared)` 再核对原项目与 ledger 未变、CAS 修订匹配，并将 HTML 新字节、身份、真实 undo 文件操作、预设与旧原始 ZIP 备份作为**一个 IndexedDB 事务**写入。
6. 可关闭/重新打开实验页，按最新修订恢复 HTML、原历史、ledger、预设和原始 ZIP，并重新导出可编辑 M1 原生 ZIP。原正式工作台与旧项目不被这个流程覆盖。

## 代码与安全限制

- 新模块 `src/m1-reviewed-html-ui.js` 独立处理 HTML 草稿、逐项复核、原子提交与 UI 状态失效；限制源页面内容至 2 MB，按严格 UTF-8 处理。
- `src/m1-migration-ui.js` 串接原 CSS 实验编辑器的草稿状态：**HTML 草稿未保存时不能导出 ZIP，CSS 草稿未保存时不能进行 HTML 审核**；恢复、切换项目和清空前确认丢弃草稿。
- 候选比较沿用浏览器中脱离实际文档的 `template`；粘贴 HTML 中的 `script` 不会运行。
- **不**对路径/资产重命名、页面增删、HTML 与 CSS / JS / SVG 非 HTML 文件同时修改、DOM 匿名对象身份、持久化 HTML 绑定缓存、冲突选择器自动生成“通过”决定。原事务仅容许同路径、同其它元数据和补丁的 HTML 字节变更，必须审核所有可识别候选。
- 承认现有来源 HTML 的脚本及资源依赖不在本轮自动安全性/链接保真检查范围；只有身份候选的部分证据可以被确认，不构成网页运行安全认证、像素级保真证明或 ADR-02 签收。
- 未更改生产 `homepage-studio` / `homepage-studio-source` / 原 M1-01h v1 库；原始备份字节仍按既有协议保留，CAS 失败整次回滚。

## 已执行验收（2026-11-18）

- 新专项浏览器 `tests/m1-reviewed-html-ui-browser.mjs`：**Chrome 13/13 PASS、Edge 13/13 PASS**；覆盖初始零授权、脚本不执行、HTML 草稿禁止导出、逐项候选、精确 ID 总确认、修订 1→2、原 undo/ledger/预设/原 ZIP 保留、完全关闭重开、修订 2 原生 ZIP 往返、CSS 草稿冲突、重复新 ID 阻断、CAS 过期写入回滚。
- 原正式 HTML 工作台 + 迁移 + M1 连续安全写回综合浏览器：**Chrome 71/71、Edge 71/71 PASS**。
- 原 M1 完整事务及 CAS/abort 综合浏览器：**Chrome 24/24、Edge 24/24 PASS**。
- Node 全部契约：**310/310 PASS**；构建：`node scripts/build.mjs` **PASS**。
- M0 Chrome/Edge 正式编辑器：**各 19/19 PASS**。
- 测试均使用临时独立浏览器 profile。产生的示例工程仅在临时 profile 的 v2 数据库，关闭测试后被删除，无用户作品读取或修改。

## 后续批次 B2

优先实现**路径/资源引用闭包检查及用户确认方案**：覆盖 HTML `src`/`href`、CSS `url()`/`@import`、多页面链接、JS 动态引用/无法静态核验的拒绝；任何路径重命名必须显式一对一映射并保留来源身份与可逆历史。对匿名 DOM/SVG 无唯一稳定锚点或父级变化继续保持 **阻断，而不是猜测**。完成真实页面视觉/发布一致性回归后再讨论 ADR-01/02 与 AT-10/AT-18 的整体签收。
