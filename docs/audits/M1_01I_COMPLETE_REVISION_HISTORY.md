# Webcraft M1-01i｜完整修订的历史、预设与原件原子持久化

- 日期：2026-11-18
- 开发基线：M1-01h 本地 `99fcdbd` / GitHub `d09a857`
- 本轮分支：`feat/m1-complete-revision-history-20261118`
- 相关工作包：TASK-M1-01 / TASK-M1-02 / TASK-M1-03 / TASK-M1-05；R-011 / R-016，AT-10 / AT-18 **整体仍未完成**
- 决策：ADR-01 / ADR-02 **仍是提案，尚未接受**
- 保护措施：正式 `homepage-studio`、之前 `webcraft-m1-atomic-v1-migration-ui` 与所有旧可编辑 ZIP 均不修改；实验数据库独立、失败不覆盖已有工程

## 1. 修复的实际缺口

M1-01h 的实验 IndexedDB 仅持久化 `project`、`identityLedger`、`revision` 和 `receipt`。导出时使用的 `journal`、`presets`、`originalArchive` 只存在于打开页面的 JS 状态。关闭/刷新后，即使存储的工程/身份还在，也**无法保证从数据库恢复原来可导出的完整 ZIP**。

本轮新增 **`webcraft-m1-complete-snapshot` v2**，在新的 `webcraft-m1-complete-v2-migration-ui` IndexedDB 里保存**同一条** `documents[id]` 记录：

```text
format / version = webcraft-m1-complete-snapshot / 2
id                  工程槽位键（同项目 ID）
record              经 M1 v1 校验的项目、身份登记、修订号、回执
journal             经检查的 undo / redo（各 ≤ 60，整体 ≤ 8 MiB）
presets             可 JSON 保真的预设（≤ 200 项、≤ 2 MiB）
originalArchive     可选旧可编辑 ZIP 的完整 Uint8Array（≤ 220 MiB）
savedAt             本次持久修订写入时间
```

**每次明确迁入或审核后的 HTML 变更都只写一条 IDB 记录，由同一个 `readwrite` 事务提交；只有 `oncomplete` 才返回成功。** 新版 `importSnapshot()` 使用已存在 ID 拒绝覆盖。没有把这些字段放进独立存储表以免出现项目新版、历史旧版。

`commitReviewed(id,expectedRevision,prepared)` 基于 M1-01e 私有审核闭包 + CAS 提交：仅允许已审核的同路径 HTML 源字节修改，每个修改页面自动生成与 before/after 原始 base64 完全对应的 `kind=file` undo 记录，清空旧 redo；同一事务保存新项目、相同身份、旧预设和原件。无法保留新 undo 操作（历史预算不足）则**整份事务拒绝**，而不是静默丢失该次撤销记录。此 API **尚未接入生产编辑器命令/撤销 UI**。

存储读取时校验完整记录、项目和身份登记、回执/修订号、历史格式与数量、预设 JSON 保真及原 ZIP 可编辑性/工程 ID；拒绝把备份错配到其他工程、拒绝未知修订格式或无法序列化字段。每次读取返回独立副本，不能靠修改返回对象直接改写存储。**这不是可信来源数字签名**；对有权限改写 IDB 和全部封装元信息的攻击者不提供加密完整性保护。

## 2. 用户可操作的迁移与恢复

编辑器「文件 → 迁移旧工程 ZIP / JSON（M1 实验）…」仍在独立标签页运行：

1. 选择旧 HTML 工作台 ZIP、JSON 或既有 M1 ZIP，**只读预览**，默认不写入任何工程记录。普通发布 ZIP 拒绝。
2. 勾选声明 + 完整输入当前工程 ID；点击 **明确确认并迁入实验库**。生成 v2 完整记录，同 ID 不覆盖。
3. 允许关闭浏览器页面或刷新。以后进入同一个网页，打开「从实验库恢复并重新导出」，选择工程 ID，恢复 **工程、身份、历史、预设、原始 ZIP 备份**。重新访问已有数据库时自动显示已迁入 ID；首次预览不自动创建空库。
4. 点击 **导出新版原生工程 ZIP**，**只使用重新读取的数据库记录**，不再引用文件上传会话缓存的历史/预设/旧包。ZIP 仍沿用 M1-01g 的 `webcraft-m1-native-revision` v1 外层封装与 v1 可编辑源 ZIP，未破坏旧的读取器。
5. 「取消/清空」仅清除当前页面状态，不删除实验库数据；旧 v1 实验数据库不自动迁移、不删除。需要保留旧 v1 缺失的历史/旧原件时，建议重新选择原始 ZIP 授权迁入 v2。

UI 没有「删除/覆盖旧工程」操作；不接管正式 `homepage-studio` 数据库、新建/打开流程、生产自动保存和静态网站发布。

## 3. 修改范围

| 文件 | 内容 |
|---|---|
| `src/m1-complete-revision-store.js` | v2 完整快照严格验证、单条记录原子导入、CAS 审核后历史提交、原件保留、列表/回读、测试库安全清理 |
| `src/m1-migration-ui.js` | 新实验库、保存完整元数据、刷新/关闭后恢复、数据库权威导出 |
| `m1-migration.html` / `src/m1-migration-ui.css` | 增加「从实验库恢复并重新导出」区域及恢复控件 |
| `scripts/build.mjs` | 新存储模块语法检查 |
| `tests/m1-complete-revision-contract.test.mjs` | 7 项 Node 记录/备份/无损 JSON/历史/禁止接管旧库验证 |
| `tests/m1-complete-revision-browser.mjs` | 浏览器 v2 事务回滚、版本冲突、审查、历史、资源、原件和重开测试 |
| `tests/m1-migration-ui-browser.mjs` | 迁移向导升级，并增加实际页面重载恢复再导出 |

## 4. 实测证据

- Node 全部单元及契约 **270/270 PASS**；构建 `node scripts/build.mjs` **PASS**。
- 真实 **Chrome / Edge** 完整存储专项 **各 12/12 PASS**：put 后强制 abort、重复工程 ID 拒绝、读取结果隔离、未经审核不得提交、已审核 HTML 文件变更生成精确 undo、过期修订拒绝、并发提交一个成功一个失败、reviewed put 后 abort 全量回滚、revision=3 ZIP 历史/资源/原 ZIP 保真、关闭重开、测试库安全删除。
- 真实 **Chrome / Edge** 用户迁移 GUI **各 15/15 PASS**：在上轮 12 项的基础上确认完整关闭/导航重新打开后、原文件不再处于内存时，通过存档列表只读恢复历史/预设/旧原件并再次生成有效 M1 ZIP。
- 原编辑器 **Chrome / Edge 各 19/19 PASS**，新建/导入/选择/编辑/撤销、JSON 备份、静态 ZIP 导出、编辑器「导入网站文件夹」功能均无回归。
- 本地自动截图：`test-results/m1i-recovered-chrome.png`、`test-results/m1i-recovered-edge.png`，不上传用户实际私有项目。

本地服务存在时可执行：

```powershell
cd 'M:\git clone\webcraft'
$env:WEBCRAFT_TEST_URL='http://127.0.0.1:43167'
node tests/m1-migration-ui-browser.mjs
node tests/m1-complete-revision-browser.mjs
$env:WEBCRAFT_CHROME='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
node tests/m1-migration-ui-browser.mjs
node tests/m1-complete-revision-browser.mjs
node --test tests/*.test.mjs
node scripts/build.mjs
```

## 5. 仍未完成（不得标 PASS）

1. v2 是隔离 **实验数据库**，不是正式编辑器权威写入/撤销/保存数据源。正式新建→视觉编辑→原生 ZIP→完全关闭→正式编辑器重开继续编辑→静态发布全链路 **AT-10 / AT-18 尚未完成**。
2. 当前实验版本只支持旧 **HTML 工作台**工程。旧自由画布 v3 统一迁移、匿名 DOM/SVG 子节点永久身份、页面路径/资源重命名原子迁移、用户可见逐对象重新绑定冲突处理、跨页共享组件和资产完整闭包尚缺。
3. 本轮历史仅证明 **审核后 HTML 源文件操作的持久 undo 记录**可与修订一起保存并导出，**没有 GUI 撤销回放、任意图形/外观/媒体历史语义无损保障**；超过历史上限时按当前有限清理策略丢弃较旧条目，不能称为无限历史。
4. 原始 ZIP 备份存储和导出可能受浏览器 IndexedDB 容量、设备空间和私有模式清理影响；220 MiB 是文件格式上限，不是浏览器容量保证。建议保留原 ZIP 和新导出 ZIP 的外部文件备份。
5. 旧 M1-01h **v1 实验数据库不升级**，因为其未存储原始备份和历史，不能无中生有；v2 使用独立数据库以避免破坏 v1。
6. ADR-01 / ADR-02 尚待所有者决策；保留 Draft，`main` 不变。下一切片应先证明正式编辑器的统一命令/历史与原生工程包使用同一修订协议，再逐步集成 GUI，不要提前删除现有双编辑引擎。
