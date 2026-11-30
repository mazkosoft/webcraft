# Webcraft 产品主规范与验收矩阵

2026-11-27《Webcraft 产品总规格与交付验收契约 v2.1》是当前交付依据。本文的 2026-11-22 条款仅在与新契约一致时继续适用。当前源码与验收证据见 [v2.1 需求覆盖与原功能保护矩阵](./WEBCRAFT_V21_ACCEPTANCE_2026-11-27.md)。

2026-11-22 用户重构契约为本文件的执行依据。项目使命、旧项目兼容、原创图标与 Concept 07 中性界面继续有效。旧蓝图、审计和 AGENTS 中要求保留所有历史交互的条款，由本文件的删除与合并决议取代。旧验收报告只作历史证据。遇到同主题冲突，依用户最新契约解释。

详细执行批次与验收协议采用用户于 2026-11-22 批准的 [Webcraft 产品与工程全面重构规范](./WEBCRAFT_RESTRUCTURE_2026-11-22.md)。本文件继续维护总矩阵和实测状态。若旧条目与批准规范冲突，以批准规范为准。

## PRODUCT_MASTER_SPEC

面向平面设计师，在真实网页画布上完成设计、结构、复用、交互和交付。设计修改能从画布回到原生 HTML/CSS，具备可预测的影响范围以及撤销、保存和独立发布。完整模板基础设施与真实的基础布局属本轮交付，完整模板视觉作品由用户后续制作。

## UX_INTERACTION_SPEC

1. 主页两个项目视图都显示保存后的页面预览，默认首页，允许用另一页作封面。模板入口按基础布局与完整网站分开。新页面从名称、布局和公共区域的决定开始。
2. 一个画布、一份编辑目标。Frame 支持绘制、进入、拆合、拖放、重排和直接调整。流式文档保持原生顺序；自由摆放、随内容、填满和限制范围都对应具体网页行为。属性栏负责精准补充。
3. 样式从作品中保存和应用。项目与全局库具备视觉分类、搜索、命名与传递能力。更新此处、同步使用位置和另存的结果明确，高级源码入口按需展开。
4. 顶部显示工作所需的少数常用设置，窄窗用折叠菜单；文件、编辑、对象、视图、窗口、帮助各自承担同类命令。
5. 指引通过真实控件、画布定位、模拟指针和实际命令反馈推进，可暂停、折叠、移动、关闭、重新打开。项目保存的是进度。模板的 DIY 步骤走同一控制器。
6. 已导入页面保守保留原貌和资源。一个页面响应多个视口，允许检查并清除局部修改。组件以具名槽、变体、状态和触发行为支持视觉化复用。

## REMOVAL_AND_MERGE_SPEC

| 表面 | 决定 | 理由 |
| --- | --- | --- |
| 主页最近、所有项目与网格/列表 | 保留，替换假封面 | 用真实作品识别工程 |
| 主页新建、基础布局与旧文件导入 | 保留，去掉并行导览 | 用户先选择创作任务 |
| 功能导览、引导创作、创作助手 | 合并到唯一实操入口，旧进度字段用于兼容 | 统一目标和完成条件 |
| 文档头、命令区及文件菜单 | 合并同类操作 | 顶部留给当前任务 |
| 图层、对象属性、画布快捷操作 | 保留，合并重复入口 | 稳定选择与直接编辑 |
| 样式库中的选择器、原文件与诊断 | 移至高级编辑 | 默认路径使用视觉样式 |
| 打开、本机备份、独立导出与旧项目恢复 | 保留，高级恢复分组 | 保证原有作品可用 |
| 技术预览、源文件和实验功能 | 高级区保留必要能力 | 普通菜单服务创作 |

控件级实查与运行证据应登记在矩阵。此表当前仅记录已经明确的产品取舍。

## ACCEPTANCE_CRITERIA 与 REQUIREMENTS_MATRIX

“待验收”表示尚无本契约下的完整证据。每项关闭需有源码定位、可运行的任务脚本、结果和证据路径。

| 范围 | 必须完成的真实任务 | 源码和检查入口 | 实际结果 |
| --- | --- | --- | --- |
| P0 | 空白非对称首页与旧网页改造，测时间、操作、面板、错误，逐控件审计 | tests/e2e-product-task-benchmark.mjs | 自动基线与回归已记录四个任务、实际错误、用时、步骤及侧栏切换。可见控件实录覆盖主页、空白编辑器、六个菜单、新建、模板和导出。未对每一种导入项目的上下文弹窗逐项人工验收。 |
| P1 | 一个指引；上下文工具与分组菜单精简；窄桌面皆无横向滑轨；可见入口有效 | src/source-ui.js、src/context-properties.js、src/dom-workspace.js、src/design-workflow.css | 已验证 1360/1024/600/390 px 编辑器宽度、窗口恢复、帮助焦点回退与 File 菜单。保留所有需要的操作，旧教学和样式画布入口已移除。 |
| P2 | 真画布上绘制、深入、拆合有内容的框、嵌套拖入拖出、分隔线与间距、四种排列、尺寸语义、撤销重做 | src/dom-canvas.js、src/layout-structure.js、tests/e2e-s2b-container-drop.mjs | 通过编辑器对象、导入的真实原节点拆分与合并、节点身份与 DOM 顺序、取消、撤销重做、保留范围并独立静态输出。锁定、固定网格位置及不稳定地址按提示拒绝危险移动。 |
| P3 | 保存并三次主要操作内复用样式，一次明确操作全站同步，另存和仅此对象可区别；项目/全局库及传递 | src/site-design.js、src/shared-styles.js、tests/e2e-product-task-benchmark.mjs | 项目样式真实 CSS，项目与个人预设同一个视觉库。复用 3 次主要操作，修改同一共享样式作用在两个页面，验证 SVG 双渐变预设及原 HTML 后置外观。在我的样式中导入导出便携预设；项目级源样式随工程备份与网站导出。 |
| P4 | 两主页视图真实封面、新建页面、九种基础布局、公共导航页脚、用户完整模板及自定义 DIY、多页静态输出 | src/concept07-home.js、src/source-ui.js、src/guided-templates.js、src/m5-ui.js | 两个项目视图实际渲染，换封面后重新打开仍正确。九种基础结构均编译为独立静态 HTML。实际多页测试创建非对称/网格页，沿用公共导航，保存并从带 DIY 的完整模板新建副本。 |
| P5 | 唯一入口与控制器；真实目标、模拟鼠标、快捷键、命令完成、恢复进度与 DIY | src/guided-creation.js、tests/e2e-guided-creation.mjs | 实际光标覆盖原画布和真实分割把手，完成凭真实编辑命令和测量。完整引导实际走过主题、外观、组件、三种视口、悬停、备份与独立导出并重开。模板 DIY 使用相同的步骤与控制器。 |
| P6 | 旧 HTML 安全往返、响应式范围、组件状态与独立输出，身份/事务/性能 | src/source-project.js、src/m5-component-model.js、src/native-export.js、tests/e2e-product-scale.mjs | 合成旧项目和 MAX.OS 2.5 都通过。浏览器规模验证 1/10/50 页及 50/500/2000 对象。高级脚本兼容、多尺寸与复杂 SVG 操作走现存边界；原站任意外部请求与动态重排依赖具体项目。 |
| 发布关卡 | 空白和导入双链路、保存重开、静态输出、构建、单元、全 GUI；真人复核单列 | npm run build、npm test、node tests/blank-canvas-ui.mjs | 最终源码构建通过（156 个 JS 模块），527 个单元用例全通过，67 个 Chrome GUI 回归全通过，专项及独立导出浏览器验证通过。真人认知、质感与耗时验收待执行。 |

## EXECUTION_PROTOCOL

读取并保留已有未提交改动，审查并发任务后增量修改真实源码。现有命令和数据格式优先复用。开发期间只跑受影响测试，最后执行构建、单元与全量 GUI。每轮给独立验收方提供实际截图与测量定义；自动测试时间不代表真人完成时间。禁止重置、清理、提交、推送或部署。遇中断，把未通过的项目与下一具体动作更新在本文件。

## 实施记录与恢复点

Git 基线为 725f70e。开始时工作区已有大量已跟踪和未跟踪修改。本线程保持原工作树，继续增量编辑。桌面任务检查没有发现同一检出目录中的另一项正在改代码的任务，当前协作树只剩主代理。测试服务使用独立端口，测试数据位于 test-results。

| 核对面 | 实际代码取舍 | 证据 |
| --- | --- | --- |
| 主页 | 替换占位图与重复项目入口，两个视图共用真实已保存页面封面。封面可改为当前页，渲染使用隔离浏览器预览。 | src/project-covers.js、src/concept07-home.js、test-results/product-master/real-saved-cover.png |
| 文件、编辑、对象、视图、窗口、帮助 | 重组现有动作。工程恢复及实验迁移在高级披露中。新建页面在页面条；主题和组件在对象菜单；导览合并至帮助。 | src/source-ui.js、src/dom-workspace.js；菜单实际清单由专项 GUI 生成 |
| 上下文工具与属性 | 保留填充、排列等常用动作。其他同一参数输入进「更多」，去除每个快捷参数重复的源码入口与顶栏横向滑轨。 | src/context-properties.js、src/design-workflow.css |
| 图层与直接布局 | F 松开后直接创建。分栏保持受支持内容的原身份与阅读顺序，可合并并撤销。版式选项保留给需要指定结构或自由摆放时。 | src/dom-canvas.js、src/dom-effects.js、tests/e2e-product-task-benchmark.mjs |
| 样式库 | 合并项目共享样式、浏览器个人预设与原画布作用范围。移除旧样本画布及样式窗口入口，保留高级原始样式列表、引用诊断与兼容数据。 | src/site-design.js、src/shared-styles.js、src/css-canvas.js |
| 交付 | 文件菜单保留导出及备份。严格静态编译支持拆分框及布局变体，保留原生交互脚本与主动兼容模式。 | src/native-export.js、src/static-added-export.js、src/native-responsive-layout.js |
| 教学 | 既有旧进度字段向后兼容，实际只挂载建站指引控制器。模拟光标和高亮画在编辑器，布局滑块坐标由原画布返回。 | src/guided-creation.js、src/m6-guide.js、test-results/product-master/guide-overlay.png |
| 建站与模板 | 基础布局包含九种真实可改的结构，配色独立。完整模板来自用户已有项目，可连同多页、资源与自定义指引建立副本。 | src/basic-layouts.js、src/guided-templates.js、src/website-templates.js、src/m5-ui.js |

## 最终实测记录

| 任务 | 改前自动测量 | 改后自动测量 | 备注 |
| --- | --- | --- | --- |
| 空白首页至重新打开和静态导出 | 5.883 秒，31 次主要操作，5 次面板变化 | 7.226 秒，35 次主要操作，5 次面板变化 | 文件等菜单归组增加了部分点击 |
| 导入旧项目、共享圆角、移动端及导出 | 3.300 秒，17 次主要操作，4 次面板变化 | 4.162 秒，23 次主要操作，3 次面板变化 | 共享圆角只提交一次，其他页面和静态成品均生效 |
| F 画框并创建两栏 | — | 0.712 秒，4 次主要操作 | 画框松手直接提交，后续分栏走同一事务 |
| 将已保存的样式应用到另一个对象 | — | 3 次主要操作 | 选择对象、打开样式库、应用 |
| 旧网页中有内容的容器拆分与合并 | — | 3.581 秒，18 次主要操作，3 次面板变化 | 包含静态导出、撤销重做和保存重开 |

四条任务均通过且无脚本错误。这是同一机器上的自动浏览器任务结果，耗时受录制和本机负载影响。两条完整流程的操作数较基线上升，需和后续真人试用一起复核入口的取舍。双栏一分钟的真人目标仍待确认。

| 复核项目 | 实际命令或结果 |
| --- | --- |
| 基准 | node tests/e2e-product-task-benchmark.mjs，证据 test-results/product-task-benchmark/master-before/results.json 和 master-after/results.json。每条任务另有浏览器追踪 ZIP 和终态截图 |
| 建站、样式、菜单、封面、模板、静态手机站点 | node tests/e2e-product-master.mjs，证据 test-results/product-master/shell-gallery-guide.json、visible-controls.json、layout-export-matrix.json、real-saved-cover-grid.png、exported-mobile-site.png |
| 真实 MAX.OS 2.5 | 设置 STUDIO_REVIEW_FOLDER 后运行 node tests/e2e-product-master-legacy.mjs，证据 test-results/product-master/legacy/result.json 及 legacy-pseudo-edited.png。原视图调整共享高光渐变，撤销重做后保存重开并安全导出 |
| 教学从结构到交付 | 设置 WEBCRAFT_TEST_GUIDE_SITE=1 后运行 node tests/e2e-guided-creation.mjs，证据 test-results/guided-creation/real-divider-demo.png、site-complete.png |
| 规模 | node tests/e2e-product-scale.mjs，证据 test-results/product-master/scale/results.json。50 页、2000 对象，打开 1.648 秒、5 次选中中位 0.793 秒、导出 0.529 秒、重开 4.443 秒 |
| 发布关卡 | npm run build、npm test、node tests/blank-canvas-ui.mjs。证据 test-results/product-master/unit-final.log、verified-gui/interactive-report.json |
| 安全封面 | node --test tests/source-server.test.mjs，实际验证封面独立策略、关闭远端资源及移除页面自动跳转，即使工程允许原站交互测试也不能在封面启用作者脚本 |

## 仍需独立复核

- 由平面设计师亲自完成空白非对称多页站、基础布局 DIY、旧网站精确改色三个任务，记录发现入口所需操作、误操作恢复和界面观感。重点复核因菜单归组而增加的点击，以及双栏一分钟目标。
- 控件清单覆盖上述真实场景。罕见的高级导入和资源诊断的全部上下文变体仍可按证据清单逐项人工复核。旧样本画布的历史脚本中要求第二画布或独立样式窗口的断言已随产品取舍废止，现由原画布、源样式、撤销与导出专项覆盖这些目标。
- 真实封面目前渲染本地资源和保存状态。依赖远端或作者脚本动态生成的内容，封面会有限制。完整网站的视觉作品由用户制作，系统已提供保存、复用及 DIY 引导。
