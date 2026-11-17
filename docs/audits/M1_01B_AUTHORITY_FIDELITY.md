# Webcraft M1-01b｜双引擎原件保真与唯一权威来源候选方案验证

- 日期：2026-11-17
- 基线分支：`feat/m1-document-contract-20261117`，GitHub 提交 `f807558`
- 本轮分支：`research/m1-authority-fidelity-20261117`
- 状态：**M1-01b 实证/提案已开展，ADR-01 未决，尚未切换写入模型**
- 用户约束：严格按阶段实施，不因单元测试通过就删除旧版代码；Chrome/Edge 为验收浏览器

## 问题

M1-01a 引入了版本化统一只读文档投影，但目前 HTML 工作台 `files/entry/patches` 与旧自由画布 `pages/nodes/assets` 还是两套事实源。

目前存在两种看似可行但风险不同的“统一”路线：
- 把导入 HTML 全部映射成旧自由画布对象，可能丢失未支持的 DOM/CSS/JS/SVG 细节；
- 把所有图形操作都转成 HTML 文件/DOM 修改，可能失去明确的 ID、约束、组件、历史原子性。

本轮先核对实际代码及真实样例能无损往返的**范围边界**，并记录数据冲突策略，不提前做不可逆迁移。

## 增加的测试

`tests/m1-authority-fidelity.test.mjs`：单元/真实磁盘样例混合测试，新增 5 个场景。

| 验证项 | 事实 / 判定 |
|---|---|
| FIX-B 原始多页网站 → 现有可编辑 ZIP → 重新打开 | 真实原始源文件在 `source/` 可与磁盘 fixture 的 HTML/CSS/SVG 字节一致，且项目入口和文件清单一致 |
| 编辑发布副本而不动原件 | 修改 `site/index.html`，重新封装 ZIP 后，`openPortableProject()` **拒绝**把篡改的发布副本静默合并到原始工程 |
| HTML 路径改名 | `about.html → bio.html`，源 HTML 字节不变、相同 h1 patch：当前 M1-01a 投影的页面 ID 与 patch 节点 ID **均变化** |
| 自由画布的路径改名 | 自由画布仅修改 `page.path` 时，原 `page.id/node.id` 派生的统一投影 ID 保持不变 |
| 重复 DOM 兄弟节点 | 同一父容器下两张属性完全相同的匿名图片不能被保守重绑定算法安全匹配；有唯一 `id` 的图片可以匹配 |
| 源页面未被编辑的 DOM | 统一投影明确标记 `patched-elements-only`；只有被 patch 的元素进入图索引，不会虚构全量 DOM |

第 6 行是同一第 5 个测试的补充覆盖。上述全部测试 **5/5 PASS**。

### 重要的证明范围

- **通过**：没有补丁的真实 FIX-B 三页源站和网站素材的逐字节保存、原生项目重新读取，以及已存有完整旧数据的只读投影。
- **尚未证明**：复杂多页工程经过实际视觉编辑后，`patches/editorBindings` 的静态编译与长期二次编辑仍然完美无损；已编排脚本运行、CSS 外部依赖、外部文件编辑等仍需覆盖。
- **风险已显式暴露**：按路径/选择器派生的 ID 不可跨重命名永久稳定；不能把它描述为已解决的 ADR-02。
- **证据类型**：本轮为源代码级/ZIP 文件级与 Node 测试验证。之前 Chrome/Edge 的 GUI 结果依然有效，但不是“本 PR 已完成新数据模型 UI 迁移”证据。

## 相关源码核对

- `src/model.js`：旧自由画布 v3 工程，有实际 `page.id/node.id`。
- `src/source-project.js`：HTML 工程 `files/entry/patches`，通过 `sourceFiles()` 导出；混合编译部分会调用浏览器 `DOMParser`。
- `src/native-project.js`：可编辑工程包含 `source/` 与独立的 `site/` 快照，以 CRC 检查原始文件和发布副本修改；目前格式版本 1，扩展名仍待 ADR 决定。
- `src/source-bindings.js`：已有 `prepareProjectBindings()` 与 `rankBindingMatches()` 的保守重绑定机制；重复和歧义匹配拒绝，不是全量永久 UUID。
- `src/site-document-contract.js`：M1-01a 只读投影，保留原始快照及临时派生 ID，不接管运行期存储/撤销/渲染。

## ADR-01 的候选结论

已在 `docs/webcraft-spec/ADR_01_AUTHORITY_PROPOSAL.md` 提交 A/B/C 三种方案对比：纯结构化图、纯原始 HTML/DOM，以及保留原始源文件的版本化站点文档 + 显式操作日志/资源。**建议进一步验证第三种，但没有擅自将其改为已接受**。

在 ADR-01、ADR-02 的身份与唯一写入边界得到验证前，禁止：
- 使用只读投影覆盖 IndexedDB 里的原工程；
- 以“选择器位置看起来一致”为由自动复用不同节点的稳定 ID；
- 将导出网站 ZIP 当作可逆原生工程包；
- 删除两套旧编辑器数据适配/回退能力。

## 复测

```powershell
Set-Location 'M:\git clone\webcraft'
node --test tests/m1-authority-fidelity.test.mjs
node --test tests/*.test.mjs
node scripts/build.mjs
```

后续需在浏览器中补足实际复杂补丁、SVG、脚本默认隔离、二次打开及静态导出视觉比对，作为 ADR-01 决策门槛，并在 M1-01c 明确永久对象/页面身份迁移方案。

本轮**未修改生产代码**，只新增可复现实证测试和架构提案；用户尚未签收 M1。
