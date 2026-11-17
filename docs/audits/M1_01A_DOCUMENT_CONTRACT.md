# M1-01a｜版本化统一站点文档只读投影（非唯一数据源）

- 日期：2026-11-17
- 阶段：M1 开始，首批 `TASK-M1-01`
- 对应需求：R-001 / R-002 / R-009 / R-016
- 架构边界：ADR-01、ADR-02、ADR-03、ADR-04 **仍为未决**
- 验收范围：本次只验证索引／无损读取／只读回退，**不是 AT-10 / AT-18 完成**
- 用户已在 2026-11-17 自测并明确签收 M0，参见 `M0_USER_SIGNOFF_20261117.md`

## 当前源码实况

| 能力 | 旧自由画布 | HTML 工作台 |
|---|---|---|
| 主要数据来源 | `src/model.js` 的 version=3 `pages[]/nodes[]/assets[]` | `src/source-project.js` 的 `files[]/entry/patches` |
| 原生页面 ID | 有 UUID；路径可单独管理 | 页面由文件路径枚举，**无独立持久页面 UUID** |
| 对象 ID | 有 node.id，含 parentId | 已修改 DOM 节点使用选择器；新增节点有部分稳定标识 |
| 非编辑覆盖范围 | 自由画布有全量节点 | HTML 文件中**没有 patch 的普通 DOM 元素未结构化入模** |
| 现有可靠性门 | `validateProject()` | `validateSource()` |
| 原始数据 | 仍属旧自由画布权威 | 仍属 HTML 文件/patch 权威 |

**不能**简单把 HTML 的 `patches` 集合当成整棵 DOM 树，也不能把按文件路径生成的 ID 称为跨文件重命名永久稳定。

## 本次新模块

`src/site-document-contract.js` 对外只提供：

- `projectLegacySite(input,'freeform' | 'source')`：先经过现有对应的旧工程验证，再制作不修改原输入的统一只读投影；
- `validateProjectedSite(document)`：检验文档版本和投影是否与保存的原始快照一致；
- `restoreUnchangedLegacyProject(document)`：仅当未篡改投影时允许以**独立副本**返回原始旧工程数据；否则拒绝、避免看似保存成功却丢弃视图修改。

统一文档顶层结构含：

```text
format = "webcraft-site-document"
version = 1
mode = "read-only-projection"
site {id, name, entry}
pages [{id, name, path, coverage, nodes:[{id, kind, parentId, legacyRef, appearanceId}]}]
assets [{id, legacyRef, path, name, mime}]
appearances [{id, properties}]
components []          (明确尚未迁移关联组件，不伪造实例)
origin {engine, projectId, legacyVersion, identity, componentCoverage}
legacySnapshot          (原始旧版工程的独立完整快照)
```

该结构是**适配与对照契约**，不是最终 ZIP manifest，也不是存储迁移完成状态。生产渲染／编辑／撤销／保存／发布代码**仍然读取原来的两套格式**。本次代码没有接入运行路径。

### 身份语义

- 旧自由画布：站点身份由原项目 ID 派生，页面由稳定 `page.id`，节点由 `node.id` 派生；跨文档名称空间分离。
- HTML 工作台：页面由项目 ID + 文件路径派生；已有补丁节点由项目 ID + 文件路径 + 选择器派生。同名选择器在不同页面不会冲突，但路径重命名／DOM 选择器改变会生成新 ID。此问题属于 **ADR-02 的后续正式任务**，不能宣称完成。
- 页面节点覆盖状态被明确记录为 `complete-freeform-nodes` 或 `patched-elements-only`；后者**不是完整 DOM 树**。
- `appearance` 仅存已有属性的独立索引；`components=[]` 代表本阶段没有迁移组件语义，不代表最终产品不支持组件。

### 不变量

1. 只读转换前必须通过原先已有的验证器，损坏或危险的旧项目拒绝导入。
2. 转换**不修改**原输入；同一旧版本对象反复转换得到稳定索引。
3. 转回旧格式仅返回完整独立快照，与最初输入深度相同；不丢弃源 HTML/CSS/JS、资源或未知的受支持字段。
4. 如果有人更改投影或旧快照，而未产生等价投影，则显式抛出错误，避免假装“已保存”。
5. 不执行外部站点脚本，不自动导入主 IndexedDB，也不自动切换到新项目格式。

## 测试与证据

新增 `tests/site-document-contract.test.mjs`：

- 两页旧自由画布：父子节点、画框/文字、外观、资源索引、重复转换 ID 稳定、原始数据无损；
- 两页 HTML 工作台：同名 DOM 选择器跨页隔离、修改补丁索引、图片/CSS 资源索引；
- 实际 `tests/fixtures/m0/site-b` 的三页 HTML 站点和 SVG 资源，只读索引并完整恢复；
- 修改只读索引后必须拒绝悄悄恢复旧格式，返回旧对象必须是深拷贝；
- 只读索引通过 JSON 序列化/反序列化后仍可核验并完整恢复，不能借传输把只读状态升级为可写状态；
- 损坏旧工程、重复文件、旧版父子循环必须继续被现有验证器拒绝。

复测：

```powershell
node --test tests/site-document-contract.test.mjs
npm.cmd test
npm.cmd run build
```

## 本轮实测结果（2026-11-17）

- 新增契约单元测试：**6/6 PASS**；
- 全部 Node 单元/契约测试：**229/229 PASS，0 fail**；
- 工程构建：`node scripts/build.mjs` → **PASS**；
- 独立新服务下 Chrome 现有 GUI 端到端流程：**19/19 PASS**；
- 同服务下 Edge 现有 GUI 端到端流程：**19/19 PASS**；
- 浏览器报告保留在本地 `test-results/m1-01a-smoke-chrome/interactive-report.json` 和 `test-results/m1-01a-smoke-edge/interactive-report.json`（Git 忽略目录）。

这一批生产编辑器未消费新模型，所以浏览器测试只证明**现有功能没有回归**；不是统一模型已经接管工作区的证明。

## 后续任务与门槛

- **M1-01b / ADR-01**：基于真实旧作品往返和静态导出保真，明确唯一权威来源（结构化文档还是 DOM 文件）及混合编辑规则；写清单一版本升级路线。
- **M1-01c / ADR-02**：为 HTML 原生节点建立跨重命名稳定 ID 和重绑定冲突策略；SVG/资源路径、重复节点以及旧工程迁移测试。
- **M1-02**：统一命令事务与选中上下文，然后按确认的模型迁移历史。
- **M1-03/04**：工程包原子校验、原生 ZIP 往返、由同一权威数据源生成静态网站，执行 AT-10、AT-18。
- 任何阶段不得在未经验证的情况下用本只读投影覆盖用户真实编辑工程；不能以本阶段单元测试替代完整 GUI、迁移及独立文件往返验收。

**当前 M1-01 总体状态：进行中；M1-01a 是准备切片，不是 M1-01 全部完成。**
