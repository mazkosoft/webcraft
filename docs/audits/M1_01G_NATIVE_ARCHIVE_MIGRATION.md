# Webcraft M1-01g｜旧 HTML 工程迁移预览与版本化原生 ZIP 往返

- 日期：2026-11-18
- 基线：`feat/m1-idb-atomic-revisions-20261118` / GitHub `909e745`
- 本次分支：`feat/m1-native-zip-migration-20261118`
- 关联：TASK-M1-01、TASK-M1-03、ADR-01/02；R-011/R-016，AT-10/18 **整体尚未完成**
- 当前状态：**实验性迁移与工程包 API 已实现并验证；仍未接管 Webcraft 生产保存、工程菜单、历史或原生导出**
- 用户既定要求：严格按开发阶段，不覆盖旧作品；Chrome/Edge 为要求支持的浏览器；保持 Draft PR，`main` 不变

## M1-01f → 01g 的问题

01f 已使用独立 IndexedDB 在单条记录中原子保存 HTML 工程、身份登记、修订号和回执，但旧的 `webcraft-portable-project` v1 ZIP 只保存 `source/` 原始文件、`site/` 发布副本、编辑补丁、历史和预设，不包含 M1 身份登记或修订号。

直接重写旧 ZIP 的 manifest 会破坏兼容性。将发布用网站 ZIP 当作原生工程备份也会丢失编辑语义。因此本轮采用一个**版本化外层 ZIP 容器，内部继续保留已验证的旧可编辑 ZIP 格式**。

## 新增 API 与结构

`src/m1-native-revision-archive.js`：

- `previewLegacySourceMigration(input,{idFactory?})`：接收**已解析的旧 HTML 工程 JSON 对象**或旧 `webcraft-portable-project` v1 ZIP 字节；复用旧工程校验器、旧 ZIP 的 CRC 和发布副本校验，构建独立 `identityLedger` 与迁移预览。返回 `status='awaiting-opt-in'`、`persisted=false`，不调用任何数据库写入，也不修改原工程；旧 ZIP 输入会额外完整保留原 ZIP 字节、历史、预设。
- `buildM1NativeRevisionArchive(snapshot,{legacyOriginalArchive?,journal?,presets?})`：从结构/版本/身份与回执校验通过的 M1 修订快照构建新的 M1 ZIP。可以选择保留**字节完全相同的旧 ZIP**，但不将其替换为当前编辑中的工程；会验证旧备份与当前项目 ID 一致。历史和预设只在**调用方明确提供**时保存，现有 01f IndexedDB 原型**尚未自动持久化历史/预设**。
- `openM1NativeRevisionArchive(bytes)`：先严格校验外层 ZIP、manifest、内部可编辑 ZIP、原始源文件/发布副本、身份登记及修订号，再返回 `status='validated-not-imported'` 的**独立快照**。本操作不写库、不影响其他项目。
- `src/m1-atomic-revision-store.js` 增加 `store.importValidatedSnapshot(record)`：用户显式调用此 API 后，才能把已验证的完整 M1 快照**原修订号不变**地写入一个**尚不存在该项目 ID 的槽位**。若已有同 ID 项目，则使用同一 IndexedDB 读写事务拒绝覆盖。数据提交仍等待 `oncomplete`。
- `src/m1-atomic-revision-store.js` 导出 `validateM1RevisionSnapshot()`，由工程包导入/导出复用与 IndexedDB 一致的数据完整性规则。
- `scripts/build.mjs` 增加 M1 ZIP 模块的语法检查。

M1 ZIP 结构：

```text
webcraft-m1-revision.json       版本/项目 ID/修订号/身份登记/持久化回执及 CRC32
editable/current-project.zip    当前工程的旧版可编辑 ZIP，含 source/、site/、编辑补丁等
backups/legacy-original.zip     可选：原旧 ZIP 字节副本，供恢复/手工取证使用
```

旧格式不变；新版 `webcraft-m1-native-revision` 版本 1 只能由新版 API 打开，不能误装成网站发布 ZIP。

### 验证与数据安全边界

- 外层最多 3 个允许的文件路径，多余的路径及缺少的必要文件都会拒绝；大小限制复用现有 ZIP 解析安全上限。
- 现有内层 `openPortableProject()` 继续严格校验 `source/` 的 CRC、`site/` 被外部改动及项目结构。
- 外层检查当前可编辑 ZIP 的 CRC32 和可选旧原件 CRC32。**CRC32 只能检测意外损坏和未更新 manifest 的不一致，不是数字签名**；不能阻止具有重打包能力的人同时伪造内容与所有校验值。未来如需可信发布方验证应增加签名等独立机制。
- 工程 ID、身份登记格式/全局 ID 唯一、修订号和持久化回执必须匹配。错误、过旧的版本号和不兼容旧工程会被拒绝。
- 从字节流解析出的工程只返回独立副本，未被自动写入数据库。真正导入时**只允许新 ID 槽位**，已有项目拒绝覆盖，防止导入时意外损坏用户已有作品。
- 旧自由画布 v3 工程属于另一套结构，本轮只实现旧**HTML 工作台**的迁移预览。未对自由画布作有损转化。

## 实测范围

`tests/m1-native-revision-archive.test.mjs`：**11 项 Node 测试**，包括真实 FIX-B 三页 HTML+CSS+SVG 源站、旧可编辑 ZIP 原始字节保留、JSON 迁移预览、M1 外层工程包往返、v2 修订号、内外层 CRC 不一致/发布快照改动、无效身份/回执、外来项目备份及多余文件/缺少必要文件拒绝。

`tests/m1-native-archive-browser.mjs`：真实 Chrome、Edge 各 **11 个端到端子场景**：

1. 旧带两页 HTML、编辑补丁、历史、CSS、SVG、未运行外部脚本的可编辑 ZIP → 待授权迁移预览；
2. 显式初始化独立 IndexedDB revision 1，保存新身份登记；
3. 导出 M1 ZIP，正确保留可编辑工程、历史/预设和**完整旧 ZIP 原件**；
4. 打开 M1 ZIP 本身不写入任何数据库，只有调用者显式初始化才会迁入另一个空项目槽位；
5. 继续编辑 HTML 并审核补丁身份，在同一 IndexedDB 事务里将修订号升级到 2；
6. 从修订号 2 再导出和打开 M1 ZIP，身份保持、HTML 更新、旧 ZIP 原件仍为最初版本；
7. **新增 `importValidatedSnapshot`** 将该修订号 2 重新导入第三个空数据库，仍为 2，重复导入拒绝覆盖；
8. 修改身份登记后重新打包有效 CRC 的 ZIP，解析拒绝且数据库旧记录不变；
9. 旧可编辑 ZIP 不能误当作 M1 ZIP，仍能由旧解析器读取；
10. 已导入工程关闭/重新打开，修订号 2 与身份一致；
11. 测试结束删除全部隔离 M1 测试数据库，不操作 `homepage-studio`。

**Chrome 11/11 PASS，Edge 11/11 PASS。** 本轮测试在临时 Chrome/Edge 用户配置下执行，不打开用户现有作品。

全套 Node 单元/契约 **263/263 PASS**，构建 **PASS**，Chrome / Edge 旧编辑器工作流各 **19/19 PASS**。

## 尚未完成，不得标记 PASS

1. **没有 Webcraft 编辑器的“导入 M1 ZIP”按钮**，也没有正式的旧工程迁移 UI 或安全确认交互；现阶段只是供后续生产流程调用的迁移/工程包 API。
2. 未支持旧自由画布格式 v3 的完整无损迁移；ADR-01/02 未最终接受；当前统一内核没有接管生产编辑器数据源。
3. 未实现把既有生产 `homepage-studio` 项目批量迁移到新数据库，也未连接自动保存、历史撤销/重做或生产 ZIP 写入。
4. 新版 ZIP 的历史/预设需要调用方显式提供，尚无与 01f 单条修订快照**共同持久化历史**的协议；不宣称此时已满足全部“工程打开→保存→完整撤销历史”。
5. 外部 DOM 缓存重建、页面与资源路径变更、SVG symbol/use 和多页面共享组件，以及独立静态网站发布与新内核同修订号仍未全部验收。
6. 浏览器 / IndexedDB 已验证提交与回滚语义，但没有验证物理断电级持久性或跨设备同步恢复。
7. 反篡改使用 CRC 和结构一致性而非数字签名，不把校验通过当作来源可信证明。

## 下一切片

M1-01h 应在明确 ADR-01/02 的最终生产数据结构后，设计面向旧用户工程的迁移向导和**可取消、可审查、绝不覆盖原件**的正式导入入口；并补齐原生工程 ZIP 中历史、修订号、身份登记与网站发布包之间的同一权威数据源关系，扩展自由画布旧项目迁移。

本 PR 保持 Draft，`main` 不修改。M1 尚未整体签收。
