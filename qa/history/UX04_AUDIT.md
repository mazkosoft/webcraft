# Webcraft UX04 验收

2026-11-30 · 独立解压目录 · 仅验收。实际启动本地服务、Chrome 与 Edge 使用独立浏览器资料。构建 167 模块，单测 565/565。已有旧版本成绩不计入本版。当前不能按 spec-v3 放行。矩阵为 PARTIAL 16、PASS 8、FAIL 6、NOT RUN 10。

## 缺陷与差距

| 编号 | 严重程度 | 复现与实际结果 | 定位与证据 |
| --- | --- | --- | --- |
| UX04-01 | 高，画布定位／选择 | 导入集成用例的 index.html → 点击 Card → 外观填充透明度 45 → 轮廓 → 设计 → 点击 Other。选区或属性未在 12 秒内切到预期 100；失败画面画板只露右下区域，Card 仍高亮。尚需区分画布被拖离导致点击落空、与成功选中后面板未同步。 | tests/e2e-v3-ux-integration.mjs:25–39；src/dom-workspace.js（轮廓切换、选区交接）、src/viewport.js（适应与滚动）、src/appearance-panel.js（透明度同步）。[失败截图](test-results/v3-ux-integration/failure.png) |
| UX04-02 | 高，蒙版来源路径验收阻断 | 恢复蒙版工程 → 为外层应用关联蒙版 → 点蒙版缩略图 → 编辑来源路径 → 读取画布锚点位置。Chrome 当时未获得锚点可见矩形，用例在实际拖动前失败。需要等待锚点重测区分时序和功能故障。 | tests/e2e-v3-masks.mjs:44–52；src/dom-workspace.js（蒙版对话框）、src/dom-canvas.js（路径选择及锚点绘制）。[专项日志](test-results/ux04/gui.log) |
| UX04-03 | 中，视觉与便利性 | 对照图 01 选择 HTML 容器。实际已有中性深灰、三层顶区、左右分组和底部设备入口。选中文字时顶部可见并列的「更多」，右面板选区与外观层、样式详情、常用属性分层较多。五尺寸验证只证明顶栏无横向溢出，窄屏可达性仍需操作覆盖。 | src/source-ui.js、src/context-properties.js、src/studio-workspace.css、src/appearance-layers.js。[1440](test-results/ux04/chrome-1440.png) · [390](test-results/ux04/chrome-390.png) · [失败时可见的重复更多](test-results/v3-ux-integration/failure.png) |
| UX04-04 | 高，规范实现缺口 | 图 07 与 I-03 要求逻辑组蒙版、关联／解除、混合与嵌套一致。当前交接仅确认 HTML 蒙版移动入口，逻辑组及断点局部位置没有完整链路。图 08 对任意复杂资源真实缩略图与类型浏览的覆盖也未闭合。 | UX04_RESULT.md；src/visual-mask.js、src/dom-workspace.js、src/left-dock.js、src/native-export.js。此行为文档／源码边界，不冒充实测结果。 |

| UX04-05 | 高，Frame 布局 | 空白项目绘制嵌套与自由 Frame → 移动自由 Frame → 用结构手柄拖进普通流目标。等待 4 秒，实际仍为 position:absolute。用例成功创建三个 Frame，失败发生在转换环节。 | tests/e2e-frame-design.mjs:91–102；src/dom-canvas.js:25、1036（拖动源与手柄），待定位具体拒绝条件。[拖动截图](test-results/frame-design/chrome/free-to-flow.png) · [失败图](test-results/frame-design/chrome/failure.png) |

| UX04-06 | 中，回归用例入口 | 运行 responsive-audit，直接点响应式检查按钮超时。按钮实际已移入「视图」，用例没有先展开；此日志不足以认定产品入口失效。独立 CSS 来源专项在等待字号来源按钮时也超时，待用当前界面操作确认。 | tests/e2e-responsive-audit.mjs:15、tests/e2e-s3-style-provenance.mjs:38、src/source-ui.js:935、src/dom-workspace.js。[日志](test-results/ux04/extra.log) |

| UX04-07 | 高，引导流程阻断 | 跟做建站 → 绘制并分栏 → 拖分栏手柄进入间距步 → 拖间距手柄。专项找到了手柄节点，但读取屏幕位置时为 null，未进入内容步。需复测手柄是否被刷新替换或被隐藏。 | tests/e2e-guided-creation.mjs:53–57；src/guided-creation.js、src/dom-canvas.js、src/layout-gap-geometry.js。[分栏演示实图](test-results/guided-creation/real-divider-demo.png) · [日志](test-results/ux04/extra.log) |

## 运行证据

默认 GUI Chrome 67 通过、0 失败；Edge 67 通过、0 失败。 此回归覆盖常用链路，不能替代逐项规格验收。

母版、导航、左栏专项均在 Chrome／Edge 通过，product-master 在 Edge 通过。通过项目的逐步断言见同名测试与 GUI 日志。Frame、蒙版、集成专项失败。实际翻转与撤销见 [翻转截图](test-results/ux04/chrome-flip.png) 和 [计算样式日志](test-results/ux04/geometry.log)。

[构建](test-results/ux04/build.log) · [单测](test-results/ux04/unit.log) · [V3 专项](test-results/ux04/gui.log) · [默认 GUI](test-results/ux04/default.log) · [五尺寸](test-results/ux04/viewport.log)。设计以 spec-v3 的 01–06 为主，07 图集用于构图和控件对照。已浏览图集总览并对图 01 做实图对照。其余图未全部逐控件核验；没有对未执行的行为判通过。

[设计图索引截图](test-results/ux04/design-contact.png) · [轮廓模式实图](test-results/v3-ux-integration/outline.png) · [独立填充实图](test-results/v3-ux-integration/solid-fill.png)。

## V01–V40

| 编号 | 状态 | 操作 | 规范预期 | 当前观察／证据 | 相关源码（src/，或测试） |
| --- | --- | --- | --- | --- | --- | --- |
| V01 | PARTIAL | 新建两个项目、保存、首页点击缩略图/标题/空白 | 正确打开；菜单不误触；重开恢复；无工程代号污染 UI | 首页截图与 Edge 创作专项通过实况封面和列表；双项目与三个打开落点未逐项验证 | concept07-home.js / project-covers.js |
| V02 | PARTIAL | 从空白或两类模板开始，跳过教程 | 项目/版式真实可编辑；无强制样式或教程 | 创作专项通过九种基础布局选项、非对称模板、DIY 网站模板及跳过教学；全路径独立性尚未逐项记录 | guided-templates.js / basic-layouts.js |
| V03 | PARTIAL | 1280×720、1440×900、1920×1080及600/390窗口 | 顶部固定工作区独立、紧凑三层；无桌面窗口按钮；无重叠；设备底部中央；窄屏可找回低频操作 | Chrome、Edge 五尺寸顶栏 scrollWidth 等于 clientWidth。图 01 对照仍有双「更多」、属性列额外层级；见视口截图与 UX04-01 | source-ui.js / studio-workspace.css |
| V04 | PASS | 建20个页面、总览/聚焦、打开多个母版 | 页面不占文档标签；面板唯一管理入口；标签横跨且溢出；关闭母版不删资源 | 双浏览器母版专项实测新增 18 页到 20 页、文档标签与资源操作，导航专项覆盖总览／聚焦 | artboard-overview.js / source-ui.js |
| V05 | FAIL | 画布/图层/新建/键盘选容器、文字、图形、图片、按钮 | 三处同步且属性自动可编辑；不适用固定禁用；多选混合值可辨 | UX04-01：设计/轮廓往返后切换对象未得到预期属性值 | dom-workspace.js / appearance-panel.js |
| V06 | NOT RUN | 收起属性、再选；锁定/隐藏/删选中节点；Esc/取消 | 能恢复编辑入口；无失效 ID；不误清选区；无静默按钮 | 当前版本无足够逐项实测证据 | source-ui.js / dom-workspace.js |
| V07 | NOT RUN | 长按/右键切工具、拖指针松开、切回、文字输入 | 最近工具记忆，键盘正常，既有快捷键保持，图标一致 | 当前版本无足够逐项实测证据 | source-ui.js / dom-workspace.js |
| V08 | PARTIAL | 拖停靠/组合/调整/折叠面板，保存并恢复；专注模式 | 布局恢复，临时窗口可避让，Tab 不中断文本编辑 | 双浏览器验证左右侧栏中左侧分割持久化、独立标签；组停靠、浮动与输入 Tab 未覆盖 | workspace-layout.js / left-dock.js |
| V09 | PARTIAL | 绘普通容器、设置默认外观再画、选择完整模板画 | 普通框不自动增结构；明确模板才有完整结构；默认引用正确；空白可用 | Frame 专项绘出普通与自由容器；模板预设和默认外观继承未完整验证 | dom-canvas.js / layout-model.js |
| V10 | FAIL | 四种布局，拖 gap/padding/分栏，固定/内容/填满与单位 | 画布、顶部、属性同步；流布局真实；转换有预览、可撤销；不擅自像素化 | UX04-05：自由 Frame 拖回普通流后仍是 position:absolute，未走完四布局和尺寸组合 | dom-canvas.js / layout-panel.js |
| V11 | FAIL | 自动容器里创建自由定位装饰；跨容器拖动、取消/非法嵌套 | 兄弟保持排列；目标/插入线准确；无非法提交；内容/选择保留 | 已运行自由 Frame 拖放，但转入流失败。取消与非法嵌套未完整验收 | dom-canvas.js / native-dom-reparent.js |
| V12 | PARTIAL | 绘图、钢笔、锚点、布尔、SVG导入导出 | 可编辑路径保持；未知 SVG 原样保留且提示；原有透明 PNG 等能力不退化 | 双浏览器真实 SVG 锚点操作通过；布尔及完整导出组合未覆盖 | dom-canvas.js / left-dock.js |
| V13 | PARTIAL | 字符/段落、图片适配、裁切、旋转、原点、数值拖动与表达式 | 结果真实、单位和位置正确，键盘微调、恢复可用 | Chrome 在 320×180 自由对象实测水平翻转 scale 从 none 到 -1 1、撤销回 none，尺寸不变；九点、多选、比率与离线翻转未验证 | dom-workspace.js / transform-reference.js / dom-canvas.js |
| V14 | PARTIAL | 修改多背景、径向/线性渐变、描边、独立圆角、阴影、混合 | 真实网页与属性同步；详细窗口预览/取消/提交正确；导出效果一致 | 实测独立填充 alpha 为 45%，整对象 opacity 仍为 .8；轮廓不改 CSS。后续切选失败，复杂外观完整链未覆盖 | appearance-panel.js / dom-workspace.js |
| V15 | FAIL | 绘路径与透明度蒙版，嵌套/反相/停用/关联解除 | 双缩略图准确；原内容不破坏；保存重开/导出一致；验证混合上下文 | UX04-02：自动流程未取得来源路径锚点矩形；UX04_RESULT 亦确认逻辑组、断点位置未实现 | dom-workspace.js / dom-canvas.js / visual-mask.js |
| V16 | PARTIAL | 编组、多层双击、路径返回、Esc | 原位隔离；渲染/文档流不因编辑隔离改变；不会新开普通组标签 | 导航专项覆盖隔离现场恢复；不能替代逐级取消及混合行为验收 | dom-canvas.js / page-view-state.js |
| V17 | NOT RUN | 网站样式画板从空白自由绘制复杂窗口、按钮及状态 | 真实编辑而非预设换色；同引擎；保存真实缩略图和可编辑母版 | 当前版本无足够逐项实测证据 | source-ui.js / dom-workspace.js |
| V18 | PASS | 从样式资源拖到兼容对象，选背景/完整外观；非法目标 | 正确预览，内容/位置/链接不被改；错误目标无破坏 | Edge product-master 验证真实拖入、空白拒绝、完整／仅背景、取消与撤销 | site-design.js / dom-canvas.js |
| V19 | NOT RUN | 复杂外观在宽/窄/不同形状、背景及状态测试 | 按锚定/固定/拉伸/等比/平铺规则；测试窗口不改母版；蒙版与混合实测 | 当前版本无足够逐项实测证据 | source-ui.js / dom-workspace.js |
| V20 | PARTIAL | 模板插入2次、普通复制粘贴与吸管、共享实例创建 | 结构独立，保留显式依赖；独立样式不意外跟随；关联语义清晰 | 共享组件拖放和自动选择通过双浏览器；两个独立模板与吸管组合未完整验证 | left-dock.js / source-ui.js / style-clipboard.js |
| V21 | PARTIAL | 转换多层智能对象、双击完整母版、设置暴露字段 | 真实结构保留、无默认栅格化；重复实例同步，独立标题/图/链接保留 | 双浏览器可从实例打开母版并同步；任意多层转换与所有暴露字段未验 | component-master-draft.js / m5-component-model.js |
| V22 | PASS | 从完成首页提取公共版式，选公共/独立区 | 原始内容保留；默认关联可取消；版式进入资源库 | 双浏览器具名正文区提取与原页关联取消通过 | source-ui.js / m5-project-ops.js |
| V23 | PASS | 拖版式到空白及已有内容页，再修改母版/变体 | 对齐同步；有内容映射预览；不丢内容；真实页脚随正文增高 | 双浏览器空页和已有正文映射、700px 变体及离线输出通过 | source-ui.js / m5-project-ops.js |
| V24 | PASS | 公共对象原版编辑、本页调整/隐藏/解绑、恢复 | 影响范围明确；其他页面不被局部操作污染；解绑外观结构不变 | 双浏览器母版同步、当前页高度覆盖、隐藏、解绑与恢复通过 | source-ui.js / m5-project-ops.js |
| V25 | NOT RUN | 多资源关联、局部覆盖一字段、修改母版其余字段 | 未覆盖值同步，来源准确；重置仅目标字段；禁止循环依赖 | 当前版本无足够逐项实测证据 | source-ui.js / dom-workspace.js |
| V26 | PASS | 删除/替换被引用资源、移除母版内容区、取消 | 显示影响，安全映射/替换/取消；无悬空引用；撤销完整恢复 | 双浏览器引用替换、删除保护、改名、取消、正文迁移和撤销通过 | m5-project-ops.js / source-ui.js |
| V27 | PASS | 页面分组、改名、改地址、设置首页、复制/删除 | 分组不变 URL；链接维护或明确报告；根目录首页正确 | Chrome、Edge 页面导航专项实测分组、地址和首页事务，重开与离线输出通过 | source-ui.js / m5-project-ops.js |
| V28 | PASS | 页面切换、独立/同步视图、跨页复制原位粘贴 | 恢复选择/树/视图/隔离；同步视图对齐；普通复制独立 | Chrome、Edge 页面导航专项实测页面现场、同步观察、跨页原位复制、撤销重开 | page-view-state.js / dom-workspace.js |
| V29 | PARTIAL | 连续编辑两页和母版、拖资源、覆盖、解绑、跨页撤销重做 | 全项目事务顺序正确；视图切换不清历史；真实数据、引用、选区一致 | 导航和母版分别覆盖部分历史操作；未完整串联跨页、母版和资源事务 | source-history-operations.js / history-journal.js |
| V30 | NOT RUN | 状态样式+设备覆盖，悬停/按下/键盘焦点及过渡 | 状态和设备独立；仅差异记录；实际访客行为可运行；局部覆盖可恢复 | 当前版本无足够逐项实测证据 | source-ui.js / dom-workspace.js |
| V31 | PARTIAL | 1440、768、390和中间宽度真实响应式测试 | 流布局重排、非截图压缩；视口与缩放分离；无非预期横溢出 | 默认 GUI 实测多页布局三尺寸保留 rem／百分比／minmax、手机重排并静态导出；响应式诊断专项入口待复验。 | viewport.js / native-responsive-layout.js |
| V32 | NOT RUN | 高级 CSS 冲突、继承、导入未知规则 | 来源与 computed style 一致；规则保留或明示限制；无静默覆盖 | 当前版本无足够逐项实测证据 | source-ui.js / dom-workspace.js |
| V33 | NOT RUN | 导入个人资源、修改项目、分享预设/组件、迁移项目 | 默认独立项目副本、依赖闭包完整、无未选个人资产泄露 | 当前版本无足够逐项实测证据 | source-ui.js / dom-workspace.js |
| V34 | PARTIAL | 原生项目保存/另存/重开，损坏或缺素材、旧版迁移 | 完整对象、引用、蒙版、规则和必要现场恢复；失败保留最后完好文件 | 导航保存重开验证通过；损坏、缺素材及旧版迁移组合未覆盖 | source-backup-restore.js / source-project.js |
| V35 | PARTIAL | 标准 ZIP/已有文件夹导出，本地服务打开所有页面 | 独立运行；导航、响应式、效果、字体、交互一致；无编辑器 UI/私有数据 | 导航专项重新打开实际静态 ZIP 页面成功；文件夹导出与全部组合未覆盖 | native-export.js / source-project.js |
| V36 | PARTIAL | 重新导入导出的网站及旧 HTML/CSS/SVG | 可继续编辑支持部分；未知内容明确保留/限制；预览安全隔离 | 实测 HTML 文件夹和粘贴导入，静态输出重新导入未验 | source-ui.js / source-project.js |
| V37 | FAIL | 完成一次真实引导，暂停/退出/恢复、手机目标 | 操作真实生效才能前进；提示可拖可避让；无第二编辑器 | Edge 创作专项的暂停、重开与跳过有证据。专门完整教学链在间距手柄处中断，见 UX04-07 | guided-creation.js |
| V38 | NOT RUN | 5/20/100页与大量资源、多层蒙版测试 | 记录耗时/内存/错误、无卡死和陈旧缓存；活动画板真实、导出不栅格化 | 本版本未量测 5／20／100 页与多层蒙版压力 | artboard-overview.js / project-covers.js |
| V39 | NOT RUN | 安全预览异常脚本、缺字体、资源失败、自定义光标 | 编辑器不被污染，错误可恢复；原有光标预览/导出一致 | 当前版本无足够逐项实测证据 | source-ui.js / dom-workspace.js |
| V40 | FAIL | 完整回归旧版 A/B 与新增 V01–V39 | 每项对应证据；未测/失败不报完成；无未授权部署 | 当前专项已有失败，不能放行全量回归 | tests/e2e-suite.mjs |
