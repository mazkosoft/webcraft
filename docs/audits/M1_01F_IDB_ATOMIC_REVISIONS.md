# Webcraft M1-01f｜版本化工程与身份登记的 IndexedDB 原子快照实验

- 日期：2026-11-18
- 基线：`feat/m1-reviewed-migration-transaction-20261117`，GitHub 提交 `f2d746e`
- 分支：`feat/m1-idb-atomic-revisions-20261118`
- 工作包：M1-01f / ADR-01、ADR-02 / TASK-M1-01、TASK-M1-03
- 当前状态：**原型持久存储原子性验证完成；没有切换生产编辑器保存、历史或网站导出路径**
- 浏览器门槛：Chrome、Edge
- 用户现有工程：**未触碰**。本轮仅使用前缀 `webcraft-m1-atomic-v1-test-` 的隔离临时 IndexedDB，测试完成即删。

## 发现和架构理由

当前生产 `src/storage.js` 的 IndexedDB 数据库名为 `homepage-studio`，版本 1，含 `projects` 和 `settings` 两个 object store。旧自由画布在一次事务中保存项目、活动指针和撤销 journal。M1 的 HTML 工程 + 独立身份登记尚没有一个共同权威的版本号或跨重新打开持久化协议。

M1-01e 已实现带审核门槛的内存交接，但 `commit()` 只返回两个独立副本，无法保证后续持久化时不发生“只保存项目却丢掉身份”的半写入。

本轮采用**单条 IndexedDB 记录**存放完整工程和身份登记，利用原生 `readwrite` 事务、`oncomplete` 事件和单记录修订号 CAS 确认。这样项目、身份登记、修订号和已审核回执一同更新或完全不更新。

## 新增实现

`src/m1-atomic-revision-store.js` 导出：

- `openM1AtomicRevisionStore({dbName})`：只允许 `webcraft-m1-atomic-v1` 前缀的**隔离 M1 数据库**，不会打开旧 `homepage-studio`。
- `store.initialize(project,identityLedger)`：验证旧工程和登记，初始化 `revision=1` 的单条记录；已有项目拒绝覆盖。
- `store.read(projectId)`：完整读取并校验修订号、持久化回执、工程 ID、身份登记，以及现有的 `validateSource()` 和 `validateSourceIdentityLedger()`；返回独立副本。
- `store.commitPrepared(projectId,expectedRevision,prepared)`：在**同一个 IndexedDB readwrite 事务**中读出当前版本，比较 CAS 修订号，调用已审核的原始事务闭包验证最新工程和身份登记，随后 `put` 同一条完整记录；只在事务 `oncomplete` 后报告持久化成功。
- `store.close()`：关闭 IndexedDB 句柄。
- `deleteM1AtomicTestDatabase(dbName)`：仅允许删除 `...-test-` 前缀测试数据库，不能用来清理生产数据。

存储结构：

```json
{
  "format": "webcraft-m1-atomic-snapshot",
  "version": 1,
  "id": "project-id",
  "revision": 2,
  "project": {"id":"project-id", "files":[], "patches":{}},
  "identityLedger": {"format":"webcraft-source-identities","version":1,"projectId":"project-id","pages":{}},
  "receipt": {
    "mode": "reviewed-html-update",
    "persisted": true,
    "revision": 2,
    "fromRevision": 1,
    "changedPages": ["index.html"],
    "reviewedSelectors": [{"page":"index.html","selector":"#hero"}]
  }
}
```

上方是概略结构，不是完整可直接载入的项目实例；正式记录中的 `files` 和 `pages` 必须通过完整校验。

### 防伪造、并发和失败回滚

- `src/source-reviewed-transaction.js` 新增仅模块内部保存的 `WeakMap`，用来绑定准备成功时的真实审核闭包。`executeTrustedReviewedHandoff()` 只能调用原闭包，拒绝普通对象伪造的 `commit()`；即使调用者事后覆盖公开 `prepared.commit`，无法替换被登记的原闭包。
- 即使已有合法已审核事务，实际写入时仍需要同时匹配**数据库当前修订号**和**最初审核的完整项目与身份登记**；拒绝重复提交、旧版本覆盖和多用户/多标签页的竞争写入。
- 所有写操作使用同一个 `documents` object store 同一 `readwrite` 事务；审核失败、校验失败、并发冲突触发 `tx.abort()`。
- 专项测试以 `abortAfterPutForTest=true` 模拟在 `put` 已提交到事务队列后中止，证实整个记录保持旧修订号、旧项目、旧身份登记。这个参数是**隔离实验 API 的故障注入**，不能直接带入最终面向用户的持久化入口。
- 不能仅凭 `IDBObjectStore.put()` 返回成功就声称落盘成功；必须等待事务 `oncomplete`。
- 底层浏览器的实际断电级耐久性、操作系统强制结束与跨设备恢复仍需要额外测试；本轮证明的是浏览器 IndexedDB 事务提交/中止语义及刷新/重开一致性。

## 实测结果（真实 Chrome / Edge）

`tests/m1-idb-atomic-browser.mjs` 共 16 个场景：

1. 完整工程+登记+回执初次落库，revision 1；
2. 同工程重新初始化拒绝覆盖；
3. 未确认审核状态不允许写；
4. 全部确认后工程与登记一起成为 revision 2；
5. 使用过时 revision 1 被拒；
6. 使用伪造的当前修订号重放旧审核基线被拒；
7. 伪造回执/伪造 `commit` 对象被拒；
8. 篡改原合法事务的公开 `commit` 方法也不能绕过私有审核闭包；
9. `put` 后人为中止，整个单条记录完整回滚；
10. 两个并发写入者同一 revision 2，只有一个成功，最新版本为 revision 3；
11. 关闭并重新打开数据库后数据仍一致；
12. 无效身份登记初始化不留下半记录；
13. 并发对同一项目初始化只允许一个成功；
14. 返回的读取快照被篡改不影响 IndexedDB 原记录；
15. 在隔离数据库中直接写入回执修订号错误的损坏记录，读取会明确拒绝，而同库的正常项目保持可用；
16. 真实浏览器页面刷新后，新 JS 上下文重新打开数据库仍读出 revision 3、项目和身份登记一致；测试数据库随后被删除。

**Chrome 16/16 PASS，Edge 16/16 PASS。**

新增 `tests/m1-atomic-revision-contract.test.mjs`：非法数据库名拒绝、测试数据库删除保护、伪造审核闭包拒绝、Node 环境没有 IndexedDB 时不得假装成功。既有 M1-01e 的三项合约测试保持通过。

全套 Node 单元及契约 **252/252 PASS**，工程构建 **PASS**；原有编辑工作区 Chrome、Edge 各 **19/19 PASS**。测试始终在临时浏览器用户配置中执行；不是在用户长期使用的 Chrome/Edge 配置中修改作品。

## 严格未完成的范围

1. **没有接入生产保存/自动保存、历史撤销、打开项目列表或发布 ZIP**。唯一权威模型 ADR-01 与永久对象 ID ADR-02 仍未正式接受。
2. 本原型只存**同一路径已有 HTML 更新**的审核结果，仍不执行页面改名、资源路径移动、真实编辑缓存重建、历史迁移或用户可见冲突审核 UI。
3. 真实 IndexedDB 原子性只证明“整条快照一起提交/一起中止”，**不能**宣称传统 `homepage-studio` 数据已迁移、已完成版本升级、任何浏览器中的旧工程已自动安全修复。
4. 尚未把原生工程 ZIP 设计为包含与存储版本相同的身份登记和完整历史，不满足 AT-10、AT-18 全部验收条件。
5. `confirm` 仍由调用方提供；只有未来用户可见审核 UI 才能提供真实的人工授权记录。

## 下一步 M1

- 明确 ADR-01 / ADR-02 的权威工程结构和 ID 持久化规范；
- 设计旧 `homepage-studio` → 统一项目容器的**可预览、可取消、可恢复**迁移流程；
- 将原生工程 ZIP 与当前版本号/身份登记实现完整往返及失败拒绝，执行 AT-10；
- 接入可见审核 UI、Undo/Redo 历史和增量备份，执行 AT-18 及长期打开回归；
- 未经用户确认，不自动更改现有存储数据库版本，不合并 Draft PR 到 `main`。

## 复测

```powershell
Set-Location 'M:\git clone\webcraft'
$env:PORT='43165'
node scripts/server.mjs

# 另一终端，Chrome:
$env:WEBCRAFT_TEST_URL='http://127.0.0.1:43165'
node tests/m1-idb-atomic-browser.mjs

# Edge:
$env:WEBCRAFT_CHROME='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
node tests/m1-idb-atomic-browser.mjs

node --test tests/*.test.mjs
node scripts/build.mjs
```
