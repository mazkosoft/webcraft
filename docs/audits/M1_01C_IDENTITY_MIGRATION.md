# Webcraft M1-01c｜页面与 DOM 补丁稳定身份的安全迁移准备切片

- 日期：2026-11-17
- 基线：`research/m1-authority-fidelity-20261117`，GitHub 提交 `8989b78`
- 分支：`feat/m1-source-identity-ledger-20261117`
- 工作包：TASK-M1-01（身份准备切片），关联 ADR-02
- 阶段：**M1 进行中；M1-01c 本次仅实现可选独立身份登记与保守迁移，不是全部永久 ID / DOM 迁移完成**
- 用户认可的浏览器：Chrome、Edge

## 现有问题

HTML 工作台仍主要用 `files[].path`、`patches[path][selector]` 绑定页面和对象。M1-01a 统一只读投影从这两个 locator 派生 ID。因此：
- 文件路径变更会让页面及其补丁对象的投影 ID 漂移。
- CSS 选择器、同胞位置无法证明 DOM 编辑前后仍是同一对象，尤其当外部 HTML 被修改、重复卡片/图片被插入时。
- `source-bindings.js` 已含保守绑定重试和部分 `data-studio-node`；并非覆盖所有 DOM 元素的永久 UUID 系统。

## 本次新增模块与数据结构

`src/source-identity-migration.js` 提供：

1. `createSourceIdentityLedger(sourceProject, {idFactory?})`：依据**先经 `validateSource` 校验**的 HTML 工程，产生独立身份登记，不修改源工程。默认 ID 由 `crypto.randomUUID()` 生成，测试可注入确定性 ID 工厂。
2. `validateSourceIdentityLedger(sourceProject,ledger)`：校验版本、工程 ID、页面及补丁选择器集合完全一致、全局 ID 唯一、ID 格式安全；拒绝未知字段、重复身份、外部工程引用和失效页面。
3. `migrateSourceIdentityLedger(before,after,ledger,{pageRenames,idFactory?})`：接收明确的一对一页面改名映射；旧 HTML 文件和改名后的新 HTML 文件**字节相同**才能继承旧页面与已存在的补丁对象 ID。新增页面/复制相同 HTML 会取得全新 ID。外部源 HTML 修改时，**不依赖同名 CSS 选择器继承对象身份**，而是生成新 ID、在 `unresolved` 列表报告旧/新身份并设置 `requiresReview=true`，供后续人工或受验证的 DOM 重绑定步骤处理。此时正式写入路径不得直接采纳迁移结果。
4. 显式的 Studio 原生新增节点 `[data-studio-added="id"]`，当新旧补丁的 `element.id` 均一致时可在 HTML 源内容变化后继承其 ID；路径/元素重名本身不能取得这个权限。
5. 删除补丁/删除页面的旧身份会列入 `retired`，不会默默被另一个同名节点继承。

独立登记结构示例：

```json
{
  "format": "webcraft-source-identities",
  "version": 1,
  "projectId": "project-123",
  "pages": {
    "index.html": {
      "id": "p_uuid",
      "nodes": {
        "#headline": "n_uuid"
      }
    }
  }
}
```

**重要：该结构目前独立于旧工程格式，不会写回旧工程、IndexedDB 或现有可编辑 ZIP；没有自动出现在用户工作台内。** 后续根据 ADR-01/02 决策再确定它放入哪个版本化原生项目 manifest。

## 与统一只读视图的接入

`src/site-document-contract.js` 允许显式传入 `projectLegacySite(project,'source',{identityLedger})`，通过身份登记替换源工作台原有的路径/选择器派生投影 ID。原先两个参数的调用仍维持旧行为，不制造迁移。
- 页面 `id` 使用稳定登记 ID；
- 补丁对象 `id` 及其 `parentId` 从同页登记取得；
- 外观 `appearanceId` 由稳定对象 ID 派生；
- 视图携带独立 `identityLedger`，`validateProjectedSite()` 校验重新投影一致性；
- `restoreUnchangedLegacyProject()` 仍返回旧项目完整独立快照，不会混入新的元数据。**只读限制保持有效。**

## 本轮完整回归（2026-11-17）

- 本模块 9/9 PASS；
- 全部 Node 单元/契约测试：**243/243 PASS**；
- `node scripts/build.mjs`：**PASS**；
- Chrome 独立测试服务中原有导入、编辑、撤销/恢复、导出、文件夹菜单操作：**19/19 PASS**；
- Edge 同样的现有工作流：**19/19 PASS**。
- 浏览器测试只验证**旧生产工作流没有回归**，不能冒充新版身份登记已经接入编辑器、已通过真实页面改名 GUI 测试。

## 已覆盖的 9 项可复现测试

文件：`tests/source-identity-migration.test.mjs`。

1. 两页工程的登记格式、全局唯一 ID、不修改原输入；
2. 明确字节一致的 `about.html → bio.html`，页面、补丁对象、外观 ID 不变，含 JSON 往返和只读恢复；
3. 复制完全相同 HTML 到新页面，不误判为重命名；
4. 外部 DOM 插入兄弟元素，同名选择器不能静默继承原对象 ID；记录待审核；
5. Studio 新增对象有双向一致的专用 `element.id` 时可以保持身份；
6. 重复 ID、过期路径、假选择器、非法 ID 与跨项目登记被拒绝；
7. 外部源码更改的冒充改名、一对多/冲突改名、跨项目迁移被拒绝；
8. 真实 FIX-B 三页网站含 HTML/CSS/SVG，页面改名仅作用于提供的两个独立项目快照；资源字节不改动；
9. 伪造统一视图或变更登记后，契约校验拒绝不一致投影。

**本次 9/9 PASS。**

## 未完成与安全边界

- **尚未实现可视化改名**：本工具只用于对比“改名前”和“改名后”两个已经分别验证的项目快照；不会修改 HTML 文件、导航 URL、CSS 引用、脚本链接、`patches` 或 `editorBindings`。
- **尚未给全量 DOM 元素自动建立持久 ID**：当前登记只记录已存在的 `patches`，编辑器内部旧 DOM 选择器和绑定逻辑未改动。
- **尚未实现 HTML 源变更后的安全重绑定**：`unresolved` 需要实际 DOM 节点描述符、歧义检测和用户确认。不能仅凭相同 `id` 字符串、CSS selector 或位置就“证明”同一个外部改动对象。
- **SVG 子元素/符号及资源路径迁移尚未完成**：本次真实 SVG fixture 验证的是资源文件未改写，不是 SVG 每一个 path 的稳定身份；资源路径重命名也需单独的 ID 及引用修复协议。
- **非权威写入路径**：登记没有自动写入普通 Webcraft 工程，需在 ADR-01 唯一权威模型、ADR-02 永久 ID 决策后引入版本化持久存储和原子更新。
- **只读投影不是加密签名/可信来源验证**：其一致性检查防止意外修改和丢失，但不能阻止攻击者有能力同步伪造整份完整文档；输入仍须经过旧验证和文件来源安全审计。

## 阶段门槛与下一切片

- 使用经过验证的 `data-studio-node` 与真实 DOM diff 处理外部源码修改；歧义时生成冲突而非错绑（ADR-02 下一步）；
- 将文件名重命名升级为能**原子调整文件、entry、补丁、binding、导航引用、历史**的版本化事务，在失败时完全回滚；
- SVG 内部节点、资源文件移动、跨页面共享组件和重复节点仍需后续独立测试；
- 获得 ADR-01/02 决策后，才允许统一模型接管当前保存/历史和正式 ZIP。
- 用户已签收 M0，M1 仍在建设中；保持 Draft PR，不修改 `main`。

复测：

```powershell
Set-Location 'M:\git clone\webcraft'
node --test tests/source-identity-migration.test.mjs
node --test tests/*.test.mjs
node scripts/build.mjs
```
