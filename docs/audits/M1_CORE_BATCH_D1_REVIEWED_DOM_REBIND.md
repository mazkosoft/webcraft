# Webcraft M1 核心批次 D1｜已审核 DOM/SVG 的真实对象重绑定与完整可逆历史

日期：2026-11-18
统一开发分支：`feat/m1-integration`；[GitHub Draft PR #37](https://github.com/mazkosoft/webcraft/pull/37)。
**M1 总体、AT-10/AT-18、ADR-01/ADR-02 仍未签收。**

## 缺陷背景

原 B1 只在脱离页面的 HTML 模板里寻找 `planDOMRebindingCandidates()`。例如旧 HTML 中有 `<h1 id="headline" class="old-title">`、可视化补丁键为 `.old-title`，源代码修改为 `class="new-title"` 时，B1 可以提出候选 `.old-title → #headline` 并要求用户确认，却仍可能只提交新 HTML 字节而保留旧 `.old-title` 补丁键和旧身份账本键。旧补丁在运行时会找不到目标。这是**实质性保真缺陷**，不能把「展示候选」描述成「对象身份迁移完成」。

## D1 真实功能与用户操作

- 在原 `m1-migration.html` 的「DOM / SVG 身份逐项审核」区域修改已有 HTML 后，系统在离线模板中比较每个**现有**补丁对象的唯一持久锚点、元素类型与 SVG/HTML 命名空间、唯一父级锚点与旧/新 DOM。所有对象默认不授权，用户需逐项勾选、同意完整 HTML 变动并输入工程完整 ID。
- 如果候选的旧补丁选择器与新稳定选择器**不同**，不再使用 B1 的单纯 HTML 文件更新方式。新 `src/m1-reviewed-dom-rebind.js` 预先验证补丁键集合与对象 UUID **完整一对一**，同时禁止重复目标、缓存失效、匿名锚点不充分、移动父级、SVG/HTML 类型/命名空间变化、未完成逐项授权、历史重做残留、过大/会被截断的历史、依赖旧选择器的对象父级/编组/克隆/交互行为关系。
- 确认后由隔离 v2 M1 IDB 新方法 `commitReviewedRebind()` 在**已保存项目的 CAS 事务中重新解析当前 HTML 和审核决定**，不信任旧 UI 预览、临时 DOM 句柄或外部提交的预构造身份账本。它将 HTML 新字节、全部现有补丁从旧选择器真实重键到新选择器、同一 UUID 的 ledger 重键、单条 `kind=rebind` 可逆命令、项目修订收据、预设和原始 ZIP 备份作为**同一个事务**持久化。
- 新增「撤销最近 DOM/SVG 重绑定」「重做最近 DOM/SVG 重绑定」入口，只对当前历史栈顶确实为 `rebind` 且没有未保存 HTML/CSS 草稿时启用。历史回放一次恢复 HTML 文件、补丁键与完整 UUID 登记；重做再完整恢复，均需精确项目 ID、当前修订和原子存档。
- `src/source-history-operations.js`、`src/history-journal.js`、`src/m1-command-snapshot-audit.js` 与 M1 receipt/完整快照格式识别 `rebind`。独立源工程 ZIP 可来回打开，撤销与重做可全栈审计。被改坏的映射、重复目标、源字节不符合历史预期一律拒绝。
- **消除旧入口绕过问题**：旧 `prepareReviewedSourceHTMLUpdate()` 的原 HTML-only 受信任交接在出现 `toSelector !== selector` 时主动拒绝提交，而不是将旧补丁与新源码拼接；B1 纯 HTML（选择器未变化）流程仍按原历史兼容。

## 真实验收

| 验收 | 结果 |
|---|---|
| 新增 D1 Node 历史/收据/UUID/伪造状态契约 | **5/5 PASS** |
| Node 全套单元与契约 | **348/348 PASS** |
| `node scripts/build.mjs` | **PASS** |
| D1 新增浏览器逐项重绑定 | **Chrome/Edge 各 15/15 PASS** |
| 原 B1 逐项审核 UI | **Chrome/Edge 各 13/13 PASS** |
| M1 正式工作台与双库连续流程 | **Chrome/Edge 各 92/92 PASS** |
| B3 路径原位更名与撤销 | **Chrome/Edge 各 22/22 PASS** |
| M1 完整修订数据库事务 | **Chrome/Edge 各 24/24 PASS** |
| 旧 M0 正式 HTML 工作台 | **Chrome/Edge 各 19/19 PASS** |

D1 浏览器测试在真实 Chrome/Edge 里让 `<h1 id="headline" class="old-title">` 和原生 SVG `<path id="trace" class="old-vector">` 更改 class 而**保留稳定 ID**。用户分别确认后，系统生成 `#headline` 和 `#trace` 的新补丁键，保留每个节点原 UUID，原有原始 ZIP 与预设不变；修订 `r1→r2`，撤销 `r3`，重做 `r4`；既有全历史审计 PASS，最新 M1 ZIP 反复读取后 UUID 和补丁键一致。

同时将新已保存项目导出为实际 HTML，并在隔离浏览器的 iframe 中运行该工程自身可信的 Webcraft 渲染脚本，**观察到标题文本为原补丁 `Studio title`，SVG 路径实际属性 `fill="#55ccaa"`**，不是只凭数据库键名称推断视觉操作可用。脚本来自项目内本次专门制作的测试 fixture，不运行用户上传的第三方未知脚本。

拒绝性验收包含：重复新锚点、新旧 SVG 元素类型不同、稳定元素移出原父级、未确认全部对象、已失效的绑定缓存、不能保留完整历史、过期修订 CAS、注入 PUT 后 ABORT 的整份修订回滚，以及旧 HTML-only 接口未同步改键时的强制阻断。全部使用临时浏览器 profile 与自建工程，不读取真实用户作品。

## 仍未解决的边界

1. **本功能依赖已有真实、唯一、可对照的稳定 HTML/SVG 锚点和用户逐项确认**；不能从任意无 ID 的匿名 DOM/SVG 对象、父级移动、删除/新增、跨文档复制中自动推出永久身份。
2. 限于已有同路径 HTML 源和已有的稳定补丁对象。关系中存在指向旧选择器的父子层级、组成员、克隆源或交互行为目标时安全拒绝，仍需未来明确的图级重绑定协议；不是整站任意结构图的迁移。
3. 原生 M1 隔离 v2 IDB 完成了原子 `rebind` 修订和完整撤销链，但**尚未接管正式工作台生产数据库的自动保存**；正式工作台仍有自己的历史/权威，M1 C2-C4 承认跨两库不存在原子事务。
4. 未通过 AT-10/AT-18 的整站现实业务多入口/多页面及自由画布 v3 统一模型验收。浏览器 fixture 的一致性不能代替用户的真实大工程可用性签收。

下一步建议集中于 D2：**多对象引用图的显式改键审核**，同时补全真实网页的 DOM/SVG 结构依赖/视觉回归。优先保证当前已完成的 D1 不因更复杂的重绑定而失去数据安全边界。
