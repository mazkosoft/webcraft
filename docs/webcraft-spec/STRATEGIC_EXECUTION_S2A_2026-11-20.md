# Webcraft S2-A — 画布直接布局操作与事件可靠性改造

日期：2026-11-20  
工程：`M:\git clone\webcraft`  
依赖：本地 M7 功能基线 `725f70e`，S1 布局意图计划器、Concept 07 未提交界面迭代  
状态：**S2 第一批已完成源码修改和专项验收；S2 全阶段未完成。未提交、推送或部署。**

## 目标与真实问题

针对画布上的 Flex/Grid 间距、容器内边距和 Grid 轨道直接操作，提升命中准确性、可逆性、键盘精调效率和视觉一致性。

在真实 Chromium 自动化中发现了两个可复现问题：

1. Grid 轨道调整手柄与间距调整手柄重叠，前者遮挡后者；有控件却无法通过真实鼠标操作。
2. 全局画布 Arrow 快捷键在捕获阶段吞掉布局手柄的方向键，导致手柄不能键盘精调；补丁提交后的异步重绘还会导致手柄失去焦点。

测试程序最初还因未计算 iframe CSS 缩放、Esc 后没有释放鼠标键而出现假失败。已将测试改为正确的实际屏幕坐标映射和完整鼠标释放序列。

## 本批源码修改

- `src/layout-gap-geometry.js`：增加可选的 `expectedGaps` 和容差，只有真实视觉相邻间距与计算的 CSS `column-gap`/`row-gap` 匹配时才显示对应手柄。避免将 margin 或 `space-between` 的剩余空间错认为 CSS gap。未改变未传入可选参数的原有使用方式。
- `src/dom-canvas.js`：将 Grid 轨道控制柄移至容器边缘独立交互带，保留原 Grid 轨道编辑能力而不遮挡间距手柄；使用中性灰控制柄色值；有几何变换的容器禁用不安全的直接测量型手柄。
- `src/dom-canvas.js`：保留原有拖动即预览、Esc 回滚、松开提交一次历史的机制；增加拖动过程中的明确数值提示。
- `src/dom-canvas.js`：为间距和内边距加入键盘方向键精调，Shift 10px、Alt 0.1px；修复全局快捷键在捕获阶段抢占布局手柄方向键的问题。
- `src/dom-canvas.js`：在异步 `source-patches` 应用后恢复刚才的布局手柄焦点，避免每输入一个方向键就无法连续调整。焦点恢复限制于 2 秒内的当前手柄，以减少误聚焦。
- `tests/layout-gap-geometry-038.test.mjs`：在原有 3 项基础上补充两项 CSS gap 与视觉空白差异测试。
- `tests/e2e-s2-layout-handles.mjs`：使用隔离的临时 Chrome 浏览器用户目录、真实 iframe、鼠标和键盘验证 7 项专项行为；不会修改现有用户工程。

## 测试与验收

- `node scripts/build.mjs`：通过，142 个 JS 模块语法检查。
- `node --test --test-concurrency=1 tests\*.test.mjs`：**489/489 通过**。
- `node tests/e2e-s2-layout-handles.mjs`：**7/7 通过**。验证内容：间距手柄及提示、Grid 轨道手柄独立命中、拖动实时预览并 Esc 回滚、方向键微调与焦点保留、容器内边距键盘微调、鼠标松开一次提交及撤销重做、保存并重新打开后保留结果。
- 旧版 `tests/blank-canvas-ui.mjs` 完整 Chromium 工作流：**67/67 通过，0 失败**。
- 同一 S2 专项浏览器检查在 Microsoft Edge **7/7 通过**，记录见 test-results/strategy-s2-edge-20261120.log。
- 真实浏览器缩放坐标来自 `#source-frame.getBoundingClientRect()` / iframe `innerWidth`，测试必须按实际缩放映射，不能直接相加像素。
- 本地服务 `scripts/server.mjs` 在 Node 端加载 `source-project.js` 及 `dom-canvas.js` 一次，源码改动后必须**重启服务**，仅刷新浏览器可能仍执行旧的已注入脚本。

## 原有功能与边界

保留原版 `src/icons.js`、画布绘图、图层、Grid 轨道调整、SVG、共享样式、组件、响应式和导出。没有更换编辑器引擎，没有生成整套源码副本。

当前仅完成 S2-A。**未完成、不得宣称已完成的事项：**

1. 跨容器移动与子项插入位的设计意图预览；现有 M3 结构操作继续保留，不等于已升级为新的统一语义事务。
2. CSS 来源及共享规则影响范围检查；拖动生成局部 CSS px 覆盖，与共享样式间的关系还需明确。
3. 根据“当前断点/全局”选择进行直接画布手势的精确作用域管理及连续宽度验收。
4. 批量键盘按键是否应该合并为一次撤销事务，需要用户测试决定；目前每次键盘微调作为独立更改。
5. 多层嵌套容器、CSS transform、极端 zoom、滚动偏移、复杂网格的可用性与碰撞验证。
6. Undo/Redo 后仍需保证布局操作栏的状态连续性；本次 S2 专项将键盘验证放在撤销前，历史恢复行为单独验证。

## 下一步

**S2-B** 优先解决交互语义：对象拖入/拖出 Auto Layout、目标容器插入位置、画布预览和撤销；其次完善断点作用范围提示与继承行为。所有新增直接操作应共用 S1 的变更计划语义，避免重复开发平行机制。

## 回退和版本状态

修改前的 `dom-canvas.js` 和 `layout-gap-geometry.js` 备份：

`M:\git clone\webcraft-strategy-s2-rollback-20261120`

原始 M7 Git 提交仍为 `725f70e`。保留了本机全部未提交的 M7/Concept07/S1 工作。没有 Git reset、commit、push 或部署。

本机开发预览：`http://127.0.0.1:48178/`，在对应 Node 进程运行期间可访问。
