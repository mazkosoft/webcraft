# Webcraft M3 · 布局、容器与响应式工程验收

**状态：M3 工程自动化退出条件通过（AT-03 / AT-12）。** 本记录仅代表以下可复现的工程范围，**不代表 M0–M7 整体完成**，也不代替 M7 的真实用户试用、正式部署及人工签收。

## M3 任务覆盖

| 任务 | 已验证能力 | 证据 |
|---|---|---|
| TASK-M3-01 容器/编组/父子关系 | 虚拟组和真实 HTML 父子关系分开管理；新增流式布局容器与导入的稳定 HTML 图像/文字节点均可移动；锁定、循环、未知目标拒绝；源文件不被覆盖 | `tests/native-dom-reparent.test.mjs`, `tests/m3-reparent-safety.test.mjs`, `tests/blank-canvas-ui.mjs` |
| TASK-M3-02 自动布局与几何 | 源文件 Grid/Flex 保留文档流；目标选择和图层树拖放按一次提交；Esc 取消不生成历史；撤销/重做及重开恢复；移动后几何仍有效，无意外转 absolute | `src/layout-panel.js`, `tests/layout-model.test.mjs`, `tests/blank-canvas-ui.mjs` |
| TASK-M3-03 Grid/Flex 与单位 | 保留 rem、%、fr、minmax、repeat 的原文表达式；拒绝无效 CSS、不安全跨容器转换；布局溢出属性可单独设置 | `tests/grid-track-expression.test.mjs`, `tests/breakpoint-scope-noop.test.mjs`, `tests/blank-canvas-ui.mjs` |
| TASK-M3-04 响应式预览与发布 | 桌面、平板、手机独立编辑覆盖；只产生有意义的局部断点；多页面静态 HTML/CSS 与实际预览保持一致；纯静态导出无编辑器运行脚本 | `tests/responsive-layout-preset.test.mjs`, `tests/native-responsive-layout.test.mjs`, `tests/blank-canvas-ui.mjs` |

## AT-03 · 导入网站的真实 DOM 拖放与撤销恢复

**测试文件：** `tests/fixtures/m0/site-b/`；实际多页面 HTML、图片与外部 CSS。

验收通过：

- 在图层面板选择原站点的 **img.cover** 与 **main 内文字段落**，把它们移入真实 **aside HTML 容器**，而不是仅移动虚拟图层分组。
- 图层树拖放产生真正的 HTML 父子变更；Esc 取消尚未提交的拖动，结构保持不变。
- 单次移动可以由**一次撤销**恢复，重做恢复；保存、关闭编辑器、重新打开后关系仍正确。
- 图片移动后保持正常流式布局，边界坐标有效，未暗中改写为 `position:absolute` 或 `transform`。
- 严格纯静态 ZIP 中，图片与文字均位于 **aside** 内，文字内容与图片资产未丢失，**无 Webcraft 运行时脚本**。
- 安全拒绝不稳定 nth-child 地址、锁定祖先、循环、absolute/fixed、位移与旋转缩放、不可编辑组件等危险操作；不修改原始用户网站文件。
- 新增布局容器的“旧对象 → 新容器”父子依赖也能以正确 DOM 顺序发布，并支持移回网页根节点。

## AT-12 · 多页面、长内容与多断点真实显示

**测试文件：**

1. `tests/fixtures/m0/site-b/`：三页网站；原始媒体查询、图片区与文字内容。
2. `tests/fixtures/m3/long-site/`：两页网站，首页 **45 个长文本卡片**，关于页 **25 个独立长内容章节**，有侧边栏及重复长段落。

验收通过：

- 原页面可编辑 Grid 的 `minmax(14rem, 2fr) minmax(30%, 1fr)` 与行高 `minmax(8rem, auto)` 按原单位保留；平板独立修改为 `repeat(2, minmax(9rem, 1fr))` 等表达式，手机端单列。
- 对独立长内容站点编辑 Grid 列宽与手机覆盖，桌面两列、平板两列、手机单列；浏览器预览和发布 HTML 中的轨道数量一致。
- 将已导出的 HTML 与其自带 CSS 在隔离 iframe 中，以 **375px / 800px / 1100px** 重渲染，对长内容测量页面水平溢出（允许 5px 测量误差）；45 卡片、25 个关于页章节原样保留。
- 原有多页面路径可用，图片资源保留，响应式规则编译为真正的 CSS `@media`；不为无法识别的 CSS 位置或单位强制猜测像素值。
- 每次修改只作用于用户指定的断点作用域；无关元素不会生成空断点记录。保存/重开/撤销与静态发布均保留原信息。

## 跨浏览器与回归记录

- `node tests/blank-canvas-ui.mjs`：**Chrome 35/35，Edge 35/35**。
- `node tests/m0-acceptance-browser.mjs`：**Chrome 18/18**。
- `node tests/m1-multipage-workbench-browser.mjs`：**Chrome 39/39**。
- `node --test tests/*.test.mjs`：**413/413**。
- `node scripts/build.mjs`：**PASS**。

这些数字是自动化验收，不是对任意外部 HTML/CSS 的无条件兼容承诺。对复杂/无稳定定位/不能安全换算的元素，产品应明确拒绝或说明原因，而不是伪装为成功。

## M3 以外仍须完成

- M1/M2 全部正式签收和更广泛真实用户项目回归。
- M4 图形/样式高级编辑、M5 组件/资产、M6 发布工作流。
- M7 真正用户试用、性能/安全检查、生产环境部署和人工验收。

本文件供后续 AI、开发者与验收人员复现，不可用测试数量替代真实用户签收。

## 2026-11-19 补充：导入节点移回根层的完整复验

此前“导入图片选择 `body` 后仅保存补丁、预览位置不变”的缺陷，现已在 `src/dom-effects.js` 修复，并重新启用 `src/native-dom-reparent.js` 的安全根层目标。无须改变原始 HTML。新增独立 Chrome/Edge CDP 测试 `tests/m3-imported-root-browser.mjs`：两浏览器分别 **5/5**，涵盖根层移动、另一容器、撤销时恢复兄弟顺序、重做时保留 DOM 身份与事件、严格静态输出与运行时输出。

新增真实完整 UI 验收 `tests/blank-canvas-ui.mjs`：从 FIX-B 选择原站图片，移至 `aside`，再选择 `body`；检查正常流式布局、撤销重做、保存重开、下载后的严格静态 ZIP 中元素的真正父层及无编辑器运行时。其后继续完成原有 M3 Grid/长内容三断点复验及 M4 样式复制场景。**Chrome 38/38、Edge 38/38、Node 418/418、构建 PASS**。

验收环境注意：必须从当前工作树新启动 Node 开发服务。长期运行的旧开发服务保留了内存中的旧画布注入代码，会产生“目标列表为空”的假回归；之前旧端口的失败记录不视为最新源码的失败。此工程自动化覆盖属于 M3 AT-03/AT-12 范围；**不替代 M0–M7 所有退出条件、真实用户试用与部署签收**。
