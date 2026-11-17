# Webcraft M1-01d｜真实 DOM / SVG 重绑定候选与冲突证据

- 日期：2026-11-17
- 基线：`feat/m1-source-identity-ledger-20261117`，GitHub 提交 `8274c29`
- 分支：`research/m1-dom-rebinding-candidates-20261117`
- 关联：TASK-M1-01 / ADR-02；M1 正在进行，尚未完成正式持久身份迁移
- 用户要求的目标浏览器：Chrome、Edge
- 本次生产工作区：**没有接入新计划器，没有改写用户旧工程、IndexedDB 或当前导出路径**

## 问题与动机

M1-01c 的 `source-identity-migration.js` 在旧 HTML 发生外部变化时默认拒绝自动继承已有补丁身份，生成 `unresolved` / `requiresReview`。这是安全的，但还没有提供基于真实 DOM 结构的**候选匹配证据**。

现有 `source-bindings.js` 可以为编辑器部分 DOM 节点计算特征并保守重绑定，然而这类运行时绑定**不能直接等同于**统一项目的持久 ID 迁移，尤其是重复元素、外部 ID 复用、SVG 子节点或被移动的兄弟节点。

本轮实现的是独立、**只读、需要人工复核**的 DOM 候选计划层，而不是将评分绑定直接作为永久 ID 的授权。

## 新增模块

`src/source-dom-rebinding.js` 暴露 `planDOMRebindingCandidates(beforeHTML, afterHTML, selectors)`。

- 使用浏览器 HTML 引擎的离线 `<template>` 内容解析，**不插入当前页面 DOM**。脚本不执行，浏览器资源请求在本轮实际测试的 img/iframe 情形没有发出。
- 输入为旧、新两版 HTML 字符串及旧补丁 CSS 选择器列表。不加载文件、修改存储或运行第三方代码。HTML 上限每版 2,000,000 字符、选择器上限 500，阻止无界输入；不能解析时拒绝继续。
- 只考虑旧目标在旧 DOM 中唯一的元素，且必须拥有两版中都**唯一**的 `id` 或 `data-studio-node` 标识。
- 检查元素标签和 `namespaceURI`（HTML/SVG）、另一个持久属性是否矛盾，并要求其最近的可验证唯一父级锚点在新旧 DOM 中一致。无稳定父级时保守拒绝。
- 匹配成功的结果为 `candidates[]`，每条都标注 **`candidate-needs-review`**，提供目标新选择器、来源标识、HTML/SVG 类型与父级证据；**不返回“身份已认证”状态**。
- 匹配失败的结果进入 `unresolved[]`，原因包括：旧对象找不到、重复 ID、目标类型变化、SVG 命名空间变化、父级移动、匿名 sibling、非源站 DOM、同一个 DOM 对象被多个旧补丁指向等。
- `@text/` 和 Studio-owned `[data-studio-added]` 属于另一套对象语义，本计划器不会假装在原始 HTML 中找到这些对象。
- 该模块没有连接 `migrateSourceIdentityLedger()` 的 ID 继承分支，也没有改变浏览器生产编辑器的已有 `source-bindings.js` 自动绑定行为。需要人工认可后才能作为下一阶段的迁移输入。

示例返回：

```json
{
  "format": "webcraft-dom-rebind-plan",
  "version": 1,
  "status": "review-required",
  "candidates": [
    {
      "selector": "#headline",
      "toSelector": "#headline",
      "anchorType": "id",
      "tag": "h1",
      "namespace": "http://www.w3.org/1999/xhtml",
      "parentAnchor": {"type":"id","value":"section"},
      "status":"candidate-needs-review"
    }
  ],
  "unresolved": [],
  "counts": {"reviewCandidates":1,"conflicts":0},
  "sourceBytesUnchanged": false,
  "readOnly": true
}
```

## 实际浏览器验收

新文件 `tests/m1-dom-rebinding-browser.mjs`，由真实 Chrome/Edge 的 DOM 解析引擎在本地新服务环境中执行。

17 个场景覆盖：

1. 有唯一 `id` 和独立父级标识的 HTML 标题，在同胞插入与文字变化后产生候选；
2. 旧 ID 被移到另一个明确标记的父级，拒绝；
3. 新 HTML 中重复 `id`，拒绝；
4. 没有持久标识的 `nth-child` 匿名列表项，同胞插入后拒绝；
5. SVG `path`、`use` 在相同父 `g` 下重新排序，仍保留命名空间候选；
6. SVG `path` 改成 `circle`，拒绝；
7. SVG 内重复 path ID，拒绝；
8. 唯一 `data-studio-node` 标识且父级稳定的节点产生候选；
9. 第二个持久属性与旧属性矛盾，拒绝；
10. 两条补丁指向同一 DOM 对象，均拒绝作为独立身份；
11. 非法 CSS 选择器变成冲突条目，不让全部计划崩溃；
12. 真实 FIX-B 关于页面的匿名 `h1`，外部文件修改后拒绝推定同一对象；
13. 离线模板不会执行导入源文件中的 `script`；
14. 离线模板中的图片与 iframe 不触发测试中的外部资源请求；
15. 带冒号的外部元素 ID 经 CSS 转义后仍可重新定位；
16. 没有独立父级锚点的根层标题不被视为身份可信；
17. 100 个有独立 ID 的同胞节点重新排序后，得到 100 个不重合的候选。

**Chrome 17/17 PASS、Edge 17/17 PASS。**

额外新增 `tests/source-dom-rebinding-contract.test.mjs`，验证输入大小、重复选择器、缺少浏览器 HTML 引擎时 fail-closed：

- Node 全部单元及契约：**246/246 PASS**；
- `node scripts/build.mjs`：**PASS**；
- Chrome 原有首页、导入、对象编辑、多选、撤销、备份、静态 ZIP 和编辑器文件夹导入：**19/19 PASS**；
- Edge 同原有工作流：**19/19 PASS**。

## 严格的完成范围和风险

- **候选不代表同一对象的证明。** 外部 HTML 可以在同一个父容器内复用某个唯一的 `id`。即使标签、命名空间和父级一致，本轮仍要求复核，不能将结果自动写入旧身份登记。
- **HTML 解析片段而非完整浏览器网页运行时。** `<template>` 不执行脚本和资源加载，某些依赖 `html/body` 祖先、伪类、动态生成 DOM 或浏览器运行期状态的选择器不能据此认定成功。缺少可验证标识应明确退回冲突列表。
- **SVG 支持范围**：只针对现有 HTML/SVG 源中有唯一 ID 和独立父级的 `path/use` 等元素产生候选；SVG `symbol` 的跨实例语义、匿名子路径、资源文件路径重命名、外部 `<use href>` 等尚未解决。
- **性能边界**：本轮 100 节点重排通过，不能称为超大型 SVG/HTML 页面整体性能验收。输入上限 2MB/500 选择器只适用于实验计划器，不限制现有 Webcraft 网站导入大小。
- **安全边界**：候选计划与登记校验并非对恶意外部输入的数字签名或身份真实性证明；没有用户确认与原子历史事务前，不允许把 ID 转移或绑定结果写回真实工程。
- **用户体验与持久化**：尚未建立“冲突列表 → 人工确认 → 原子提交或回滚 → 重新打开与静态导出”完整通路，M1 的 AT-10/AT-18 仍未完成。

## 下一切片（M1-01e / ADR-01、ADR-02）

1. 设计“审查候选 / 解决冲突 / 忽略”决策与错误提示，不自动接受重绑定候选；
2. 对页名、文件、patches、editorBindings、历史和引用进行可回滚的**原子迁移事务**，再测试重新打开和 ZIP 往返；
3. 引入 SVG 子节点作用域、匿名重复结构的安全处理、跨页面复制与 `<use>` 的明确边界；
4. 在 ADR-01 唯一权威模型和 ADR-02 身份方案获正式接受前，不替换旧引擎、不升级项目格式。

复测示例：

```powershell
Set-Location 'M:\git clone\webcraft'
$env:PORT='43163'
node scripts/server.mjs
```

另一终端：

```powershell
$env:WEBCRAFT_TEST_URL='http://127.0.0.1:43163'
node tests/m1-dom-rebinding-browser.mjs

$env:WEBCRAFT_CHROME='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
node tests/m1-dom-rebinding-browser.mjs

node --test tests/*.test.mjs
node scripts/build.mjs
```

本轮保持 **Draft PR**；`main` 未改变，M1 未整体签收。
