# E7–E8 · 实际工作台与实战证据

批准基线 `364d22bd9e6b63c99514731dbcb73f20d1204e02`；改后使用收录本证据的候选提交。依据 [#38 放行指令](https://github.com/mazkosoft/webcraft/issues/38#issuecomment-7312678231)、决策追踪及下方既有确认稿。非独立视觉签字，未部署。工作台样式不以复刻测试站点为目标。

## 同条件视觉矩阵

Chrome 151，100% 浏览器缩放、DPR 1、同一 ART STUDIO 导入目录和 `#hero` 选区，同样的 viewport、资源与初始状态。249px 为实际拖动分隔条，不是模拟缩图。无像素偏移夸大。1:1 是无损截取原像素。

| 原稿或场景 | 改前 | 改后与检查重点 |
| --- | --- | --- |
| [01 网页设计主界面](../../../spec-v3/visual/approved/01_网页设计主界面.svg) | [1280](before/1280-workbench.webp) · [1440](before/1440-workbench.webp) · [1920](before/1920-workbench.webp) | [1280](after/1280-workbench.webp) · [1440](after/1440-workbench.webp) · [1920](after/1920-workbench.webp)，已接受的页签、工具、右栏和底栏维持 |
| [02 多画板总览](../../../spec-v3/visual/approved/02_多画板总览.svg) | [全部卡片已就绪](before/overview.webp) | [同状态](after/overview.webp)，保留页面属性/选中；按 Esc 或 Enter 回单页；不清空对象与历史，也不保留可操作的旧对象控件 |
| [03 网站样式](../../../spec-v3/visual/approved/03_网站样式工作区.svg) | [批准阶段空画板](../e5-e6/after/styles.webp) 不能作为非空验收 | [真实非空样式画板](authored/01-styles-real-assets.webp)，编辑示例对象、实存五个样式与跨页实际使用，不冒充同一个非空项目的前图 |
| [04 公共版式母版](../../../spec-v3/visual/approved/04_公共版式母版.svg) 与 [09 全站对齐](../../../spec-v3/visual/approved/09_公共版式与全站对齐.svg) | [改前母版](before/public-master.webp) | [改后母版](after/public-master.webp)；实战三页共享导航、跨页更新与 Archive 本地高度；母版与全站对齐的原功能不在此次改动范围 |
| [07 图层和嵌套蒙版](../../../spec-v3/visual/approved/07_图层与嵌套蒙版.svg) | [多选](before/layer-states.webp) | [同选区](after/layer-states.webp)，空/多选与锁定隐藏原逻辑；[已验收的路径和嵌套蒙版真实证据](../e5-e6/README.md#e5-对照已确认的画板资源和图层原稿) 与当前回归并列复查 |
| [08 资源浏览与拖放](../../../spec-v3/visual/approved/08_资源浏览器与拖放.svg) | [249px 列表 1:1](before/249-resource-list-1to1.webp) · [网格](before/249-resource-grid.webp) | [列表 1:1](after/249-resource-list-1to1.webp) · [网格](after/249-resource-grid.webp)，对照真实列表/网格切换、收藏、拖入 |
| 249px 布局 / 专业窗 | [布局](before/249-layout-1to1.webp) · [独立](before/floating-layout.webp) | [布局](after/249-layout-1to1.webp) · [独立](after/floating-layout.webp)，九宫格与 E3–E4 结构不动；额外确证更新期间输入原生禁用，恢复后仍做原业务编辑/重开/导出 |
| 图片内容与交互 | [图片内容](before/image-content.webp) · [交互停靠](before/interaction-docked.webp) · [浮窗](before/interaction-floating.webp) | [图片内容](after/image-content.webp) · [交互停靠](after/interaction-docked.webp) · [浮窗](after/interaction-floating.webp)；只显示适用字段，保留图片应用、CSS 色值和独立色块 |
| [10 完整创作目标](../../../spec-v3/visual/approved/10_完整创作目标.svg) | 不是此项目的模板 | NIGHT INDEX 从空白创建，验证版式先行与样式先行、共享与局部并行，最终图、动作与局限独立列在下文 |

## E7 引导
真实点击引导入口，看到样式入口后选「先搭版式」，执行画布拖拽、按真实动作进入分栏。按键移动、拖拽悬浮窗、Esc 暂停、恢复、关闭后无残留边框，演示在系统减少动态效果时不播放动画。1440px 故意把浮窗放到下一步分栏控件上，基线遮挡 2,152.94px²，新版让开至 0。手动放置仍是首选，挡住控件时才临时避让。

| 尺寸 | 改前 | 改后 |
| --- | --- | --- |
| 1280×720 | [版式](before/1280-guide-draw-demo.webp) · [分栏](before/1280-guide-split.webp) | [版式](after/1280-guide-draw-demo.webp) · [分栏](after/1280-guide-split.webp) · [恢复](after/1280-guide-resumed.webp) |
| 1440×900 | [版式](before/1440-guide-draw-demo.webp) · [分栏](before/1440-guide-split.webp) | [版式](after/1440-guide-draw-demo.webp) · [分栏](after/1440-guide-split.webp) · [恢复](after/1440-guide-resumed.webp) |
| 1920×1080 | [版式](before/1920-guide-draw-demo.webp) · [分栏](before/1920-guide-split.webp) | [版式](after/1920-guide-draw-demo.webp) · [分栏](after/1920-guide-split.webp) · [恢复](after/1920-guide-resumed.webp) |

[真实控件尺寸与截图位置（改前）](before/metrics.json) · [改后](after/metrics.json) · [引导逐步测量（改前）](before/guide-metrics.json) · [改后](after/guide-metrics.json)。`capture.cjs`、`extra.cjs`、`guide.cjs`、`projects.cjs` 和 `offline.cjs` 为采集脚本，使用产品入口与浏览器原生动作，不往编辑器内存或导出文件写项目状态。

## 说明
已见到的复杂行为边界：显式高级 CSS `display:block` 在预览中可形成行内 `!important`，优先于访客切换显示的样式，即使命中行为并写入 `hidden` 也不一定消失。真实创作复测目标保留自然显示值，不把这一组合宣称修好。此区别需总负责人决定是否另开极窄补正，不通过改 UI 或关闭门禁掩盖。

## E8 实战：从空白制作 NIGHT INDEX
[动作记录](authored/actions.json) · [静态 ZIP](authored/night-index-static.zip) · [离线测量](offline/offline-report.json)

- 从空白项目实际确认 0 个新增对象，使用 Webcraft 建样式、插入原生区块、通过内容属性输入排版和文字，从本地置入原创海报，不直接写工程 JSON 或事后编辑 ZIP。实战允许用产品自带高级 CSS 做精确数值，在画布上选择样式和对象；另在独立引导场景用实际拖拽创建内容区。五个实存样式包含颜色、标题、主按钮、展板和叠层渐变。站点名称用作此测试站而不是 Webcraft 新的默认样式。
- 修订共享导航后，首页、档案、来访都获得真实链接和新颜色；仅档案页增高到 74px，首页为 48px，来访为 64px。三页采用共享叠层背景；主页主按钮真悬停变色、真点击切换海报，先编辑器测试再用解压 ZIP 重试；没有在离线文件中伪造动作。
- 独立无网络文件模式从三页真实链接往返，1440/768/390 宽度无横向溢出；头图载入、按钮点击并恢复。第一次在 768 发现插图绝对偏移造成横向溢出，用户端步骤改成流内位置后重做与重新导出，未单独编辑任何网站结果文件。
- [工作台首页](authored/02-index.webp) · [档案](authored/03-archive.webp) · [来访](authored/04-visit.webp) · [真实交互样式](authored/05-main-button-hover.webp) · [重开后](authored/07-editor-reopen.webp)。
- 离线：[首页桌面](offline/night-index-1440.webp) · [平板](offline/night-index-768.webp) · [手机](offline/night-index-390.webp) · [档案](offline/night-archive-1440.webp) · [来访](offline/night-visit-1440.webp)。
- 记录 211 个事件，含进入页面、点击、精确输入、提交、校验和导出，不等于 211 次点击，也不是新手平均耗时。精确参数在高级 CSS 中需要逐项键入，首次画布双击正文没有保留所输内容，改用内容属性后可靠；两处是实测摩擦，不把工作台测试等同于已经满足所有平面设计师的独立创作。次页内容和组件复杂度低于首页，本轮没有做外部受试者测试。

## E8 实战：修改现有 ART STUDIO
[修改前](imported/01-import-original.webp) · [修改后](imported/02-import-refined.webp) · [保存重开](imported/03-import-saved-reopened.webp) · [无网络打开](offline/import-edited-offline.webp) · [动作记录](imported/actions.json) · [静态 ZIP](imported/art-studio-edited-static.zip)。导入既有三页 HTML 文件夹，实际快捷外观把 `#hero` 圆角从 0 调到 18px，撤销与重做可复验，重开后仍保留；三个页面的原内嵌样式逐字节比对不变，无导出告警。

## 补充工程验证范围
- `tests/e2e-e78-workbench.mjs`：总览完成后，不显示旧任务栏/层；退回恢复真实选区；切换页面、按 Enter/Esc、快速开关；249px 列表一列、资源全名与独立收藏，切回网格仍多列，真实拖入；图片输入和交互色值排版可见/可编辑。
- 原多页 Grid 用例现直接观察加载间隙的真实禁用与恢复，仍覆盖原始 rem/%/minmax、三尺寸、保存重开及离线 ZIP。S1 更新原生启动入口和文件菜单，原五项验收不删。引导与全站尺寸覆盖依赖本证据、现有测试和正式 CI，不能代替总负责人及用户签字。
- [1440 引导缩放与 249px 面板（改前）](before/1440-guide-zoom-narrow.webp) · [改后](after/1440-guide-zoom-narrow.webp)。并未测完每一个浮窗方向与所有字体组合，仍请独立核对用户的实际素材与高密度工程。
