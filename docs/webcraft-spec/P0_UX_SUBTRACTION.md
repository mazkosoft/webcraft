# P0 UX 减法修复 · 实施前控件台账

以用户最新反馈和 PRODUCT_MASTER_SPEC 为准。检查时 HEAD 为 725f70e，Git 状态列出 133 项变更。桌面同时间执行列表和本线程代理列表均只见当前任务。保留工作树现有内容，在实际入口上增量修复。

| 控件 | 决定 | 理由 |
| --- | --- | --- |
| 主页「跟着做一个网站」 | 保留 | 打开文档并启动唯一的建站指引 |
| 属性栏「从这里开始」、关闭卡片、三项插入 | 删除 | dom-workspace 自建；与指引并存，插入命令已在画布下方 |
| 属性栏「从画布开始」、选择/文字/矩形 | 合并成「未选中对象」状态 | source-ui 另建整张卡片，工具和插入重复 |
| 指引的开始、示范、拖动、折叠、前后、跳过、暂停、退出 | 保留 | 唯一浮窗，由实际命令和画布反馈推进 |
| 顶部「命令」 | 移到帮助 | 已有 Ctrl+K，无需常驻 |
| 顶部「专注」 | 移到视图 | 已有 Alt+Shift+F；视图内注明结果 |
| 对齐工具 | 保留在所选对象附近 | 直接编辑尺寸、排列与对齐 |
| 文件中的关闭、主页缺失 | 关闭移到右上，主页在右上文字可见 | 两个离开入口调用同一保存保护；主页保留当前会话，关闭后从已保存项目重开 |
| 文件的新建、打开、保存、导出、备份、封面、模板 | 按任务顺序排列与保留 | 从进入到交付，低频恢复继续折叠 |
| 编辑中的编组、改名、置顶、置底 | 移至对象 | 编辑专管历史和剪贴板，对象专管选区 |
| 窗口、视图、帮助 | 保留；视图负责显示方式，窗口负责面板，帮助负责学习与查找 | 保持任务分组 |
| 「更新全部」「另存样式」及「返回网页」 | 改明确范围、结果；合并返回与仅此对象 | 提示已知当前页匹配数与撤销，避免误以为已提交 |
| 样式卡、保存外观、应用、同步编辑 | 保留现有视觉库和事务；调整文字 | 从作品取样、看预览、应用 |
| CSS 类、来源诊断、网格表达式 | 移入或留在高级披露 | 详细参数可访问，普通流程按视觉结果命名 |
| 排列、两栏/上下分区、间距 | 保留直接画布与现有上下文动作；不强制跳右侧 | 操作后仍能看见画布 |
| 「展开全部」、布局示意里重复技术说明 | 删除总展开；保留按需组 | 降低默认阅读负担 |
| 新建页面名称、起点、沿用公共区域 | 保留 | 默认空白页，鼠标与 Enter 走同一创建；技术路径留高级 |
| 组件与资源中的创建页表单 | 收至高级操作中 | 常规新建从页面条开始；兼容组件旧操作 |

参考 Framer 对选择对象后显示相关设置和画布内调整排版的做法，以及 Webflow 的共享外观作用范围。工程继续使用已有画布、样式库和历史服务。

- https://www.framer.com/academy/lessons/framer-interface
- https://www.framer.com/academy/lessons/frames-vs-stacks
- https://university.webflow.com/videos/web-styling-using-classes
## 批准后的 R1 控件取舍

现行工作树以 `approved-status.txt`、`approved-tracked.txt` 和 `approved-hashes.csv` 为本轮基线。首张选中对象截图和运行时控件列表在 `test-results/ux-subtraction/r1-before/`。另外有逐文件静态索引 `source-map.json`。索引覆盖范围不等于行为验证。

| 控件 | 调用与状态 | 取舍及任务理由 | 风险和验证 |
|---|---|---|---|
| 图层底部的两组编组、取消编组、复制、删除 | dom-workspace 的 localAction → iframe；desktop-workflow 已有同一命令的图层菜单 | 删除两排重复按钮，右键和键盘保留 | 验证右键以及多选状态，检查不会改到其他对象 |
| 上移、下移、重命名 | moveLayersByCommand、beginLayerRename | 移到右键；双击和快捷键保留 | 流式 DOM 顺序与视觉叠放分别回归，检查 F2 |
| 智能对象两项、交互动画 | smart 命令、动画面板 | 右键按对象显示；交互属性入口继续使用同一处理 | 检查锁定、外观编辑和多选状态 |
| 原始结构、颜色标签、移动目标 | dom-structure、label 命令、moveDisclosure | 颜色标签与搜索相邻；原始结构放项目文件；移入由右键打开 | 检查展开、关闭和拖动功能 |
| 区域与矩形 | frameTool 与 tool 命令 | 区域用带分隔线的原图标并标记名称，矩形归形状组 | 检查 F/Shift+F、U/Shift+U、真实布局 |
| 圆角矩形、椭圆、直线、多边形 | 同一 tool 命令 | 合入一次展开的具名形状组 | 验证选择、提示、快捷键和焦点 |
| 抓手、缩放、渐变 | tool 命令 | 分别收入选择和形状的工具组 | H/Z/G 以及点选仍可用 |
| 置入图片、两种 SVG 导入 | 现有图片和 SVG 文件选择器 | 图片独立，SVG 归路径组，明确区分保留外观和强制转路径 | 验证图片、SVG 导入和复杂 SVG 兼容 |
| 钢笔与路径选择 | tool 命令 | 同一组内保留具名两项 | 验证 P/A 和原路径交互 |
| 常规项目备份 | source-backup-open / source-backup | 保留文件菜单备份，方便恢复与转移项目 | 既有备份格式及兼容行为 |
| 旧工程迁移、M1 打开/捕获/写回/校对/导出/审计 | source-ui 的既有独立处理器 | 归帮助下的恢复与诊断；涉及来源的原守卫保留 | 检查无入口回流、旧工程恢复 |
| 当前页、保存、退出、撤回和预览 | source-ui 事件和历史队列 | 保留项目导航与保存状态，文件/视图各管本职 | 真浏览器检查窄窗口、草稿确认、撤销、重做和静态输出 |

这批只调整现有入口、控件挂载和命令调用。回退以本轮基线为参照，只逆向处理本轮差异，保留用户其他文件与改动。

## 本轮证据与恢复位置

| 工作 | 源码 | 验收证据 |
|---|---|---|
| 现有改动和控件基线 | 原分支 feat/m1-integration，起点 68+68 项。未跟踪、已跟踪和已索引路径分别核对 | `approved-status.txt`、`approved-hashes.csv`、`source-map.json`、`r1-before/controls.json` |
| 默认入口减法 | `dom-workspace.js`、`desktop-workflow.js`、`source-ui.js`、`design-workflow.js`、`design-workflow.css` | `r1-chrome/result.json`、`r1-msedge/result.json`，含 1280×720、1440×900、1920×1080 和 390×840 截图 |
| 分割即时预览 | `context-properties.js`、`dom-canvas.js`、`dom-workspace.js` | `after/results.json`，验证预览无内容写入、Esc、三栏、撤销、重做、合并 |
| 外观范围和网格用语 | `shared-styles.js`、`site-design.js`、`context-properties.js`、`layout-panel.js`、`css-artboard.css` | `after/results.json`、`after/scope.png`、`product-release.log` |
| 建站引导、项目导航、新建页 | `guided-creation.js`、`source-ui.js`、`m5-ui.js`、`m5-project-ops.js` | `guide-final.log`、`after/results.json`、`after/guard-return.png`、`after/guard-close.png` |
| 静态交付与旧 HTML | 继续使用现有静态编译、持久化、历史和安全导入路径 | `legacy-final.log`、`product-release.log`、浏览器回归中独立 ZIP |
| 工程规模 | 不含人为思考和鼠标寻找时间；数据通过真实浏览器加载 | `scale.log`，三种规模至 50 页、2000 对象，并测选择、导出和重开 |

证据均位于 `test-results/ux-subtraction/`。R0 同时保留对未查部分的边界。静态索引覆盖 569 个文本路径、另有 45 个资源或其他路径记录大小。手工定点追踪覆盖本轮修改关联的 UI、命令、历史与项目保存入口。尚未对全部历史试验入口、每个资源字节的运行语义、每个操作组合完成逐项人工复核。

### Chrome 的固定任务对照

| 任务 | 改动前主要操作 | 改动后主要操作 | 可观察的结果 |
|---|---:|---:|---|
| 开始教学、查看画布演示、关闭 | 3 | 3 | 属性栏重复卡片从 1 变为 0 |
| 返回主页 | 2 | 1 | 清洁状态可直接返回 |
| 画框并分栏 | 4 | 4 | 完成后属性栏保持原分类 |
| 创建页并切回原页 | 4 | 4 | 名称可直接用 Enter 确认 |
| 保存当前外观 | 4 | 4 | 命令说明保存和应用结果 |
| 应用已有外观 | 3 | 3 | 选对象、切到样式库、点击预览卡 |
| 进入共享编辑并返回单对象 | 3 | 3 | 改动后选择具名外观，确认为本页 2 个对象，显示可撤销。改动前脚本点第一项导入规则，两次的匹配数不可直接比较 |
| 关闭保存好的项目 | 2 | 1 | 独立入口 |
| 草稿保护 | 未测出结果 | 两条路径均实测 | 取消保留草稿，保存后重开读到修改 |

同一任务脚本的耗时是自动化样本，包含等待和部分截图。清洁返回分项的改动后计时还包含等待自动保存，不能直接用两次毫秒值判断用户是否更快。旧 JSON 的 `missteps` 是脚本记录的重复卡片或间接入口，不能当作真人误操作率。自动化测量数据与真人验收分开。

### 后续验收范围

本轮实现了 R1 默认工作区减法，并改进了 R2 的直接分割、R3 的外观范围、R4 的教学/新建/安全退出。仍需完成 R2 的全部拖放与合并边界矩阵、R3 的复杂 CSS 来源矩阵、R4 面向设计师的完整任务观察，以及 R5 的架构收束和真人验收。旧版兼容工具本轮保留处理器并调整入口，验证范围以实际回归记录为准。

### 下一次回归的具体入口

- R2 从 `tests/e2e-s2-layout-handles.mjs` 的拖动场景扩充三栏与导入混合 Grid/Flex。断言撤销前后 DOM 顺序、内容与样式，并分别检查 390px 与桌面静态输出。
- R3 用一个导入夹具覆盖 `@layer`、变量、继承、`!important`、`@media`、`:is()` 与 `:where()` 的叠加。按对象记录浏览器计算值、外观匹配范围、CSS 差异、撤销与导出；对远程和脚本生成样式标记不可确定的范围。
- R4 跑基础布局 DIY 与已有网站两条完整任务。单独记录教学每个目标是否命中真实可点击控件、哪些编辑命令推动进度，以及网站质量检查的结果。
- R5 从导航、画布、图层、属性、撤销和导出的实际入口记录同一操作的事务轨迹。用真实设计师任务采集寻找入口、犹豫、误操作和修改范围理解数据。

### 已复核的回归结果

- `npm run build` 成功，156 个 JavaScript 模块经过语法检查。见 `build-delivery.log`。
- `npm test` 527 项通过。见 `unit-delivery.log`。
- `node tests/blank-canvas-ui.mjs` Chrome 67/67。曾发现脚本在「继续上次编辑」之后误读关闭工作区的旧图层 DOM，随后进入下一个用例。补充等待新工作台真正打开后复跑。完整原始日志和截图在 `gui-accepted.log`、`gui-accepted/interactive-report.json`。
- `node tests/e2e-ux-subtraction.mjs` 12 个任务通过，三栏在 390px 真实画布上排为单列。见 `after/results.json`。
- `node tests/e2e-s2-layout-handles.mjs` 7/7，覆盖真实把手拖动预览、Esc、键盘、一次撤销、重做和保存重开。见 `layout-handles.log`。
- `node tests/e2e-workspace-subtraction.mjs` Chrome 和 Edge 均通过工具、图层、四个窗口尺寸与恢复入口。见 `r1-chrome/result.json`、`r1-msedge/result.json`。
- 多页面、当前模板、跨页共享样式、组件槽位和条件交互、完整教学、独立 ZIP 及 MAX.OS 原始伪元素往返，分别见 `product-release.log`、`component-release.log`、`guide-final.log` 和 `legacy-final.log`。旧的 `e2e-guided-template-workflow.mjs` 与现行九种布局和新建站起点的假设不一致，单独尝试未通过；当前模板验收使用 `e2e-product-master.mjs` 及完整建站教学。
- Git 路径核对显示批准前的 136 项工作树状态均保留。没有执行提交、推送或部署。

- 追加 `node tests/e2e-ux-style-cascade.mjs` 的真实浏览器验收。导入的外部 CSS 同时包含 `@layer`、`:is()`、`:where()`、继承变量、行内 `!important` 以及媒体条件。画布共享编辑更新两个对象并保留第三个对象的独立外观，覆盖撤销重做，以及从导出 ZIP 在独立页面实测 390px 和 1440px。原始规则结构与 CSS 差异在 `cascade/result.json`、`cascade/exported-theme.css`。动态样式、远程样式与上述特性的全组合仍需分项验收。
