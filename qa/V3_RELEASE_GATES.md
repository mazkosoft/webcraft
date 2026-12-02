# Webcraft v3 收尾验收账本
依据 [v3 强制矩阵](../spec-v3/05_开发与验收规范.md)。「石与竹」作品站是从空白项目用真实交互创作的测试项目，不是产品内置模板。下方保留历史验收证据，最新 E8-R 同 SHA 覆盖映射及旧脚本重跑见文末；不是整体验收签字。除注明外是 Linux Chrome for Testing 142；没有新版 Windows 人工验收。旧回归基线：36 个脚本中 3 个通过、33 个止于断言或运行环境；首个阻塞大多是旧入口，另有专用 Windows 字体依赖和需要深入排查的行为断言。D5 恢复其中样式分页的现行入口并通过整条原测试。旧入口失败不代表功能通过，仍须逐项恢复运行后分类。完整报告应补充人工与原规格对照。

| ID | 当前证据 | 尚缺或待复核 |
| --- | --- | --- |
| V01 | 专项：从实际界面建立、改名并保存两个独立项目；最近/所有项目、缩略图/列表，点击封面、标题、日期、空白与键盘 Space 都打开正确项目，验证实际画布内容不串 | Windows 实机、误触与人工操作 |
| V02 | 专项：空白、基础布局、完整模板副本、可跳过引导 | 完整模板与空白在人工使用中对照 |
| V03 | 部分：页面导航专项含五种窗口尺寸；CSS 来源 1280/1440/1740 | 固定入口与触控可发现性人工对照 |
| V04 | 专项：母版文档测试真实创建多页、总览、母版标签重排 | 人工验证导航与标签溢出 |
| V05 | 部分：画布/图层选择和属性编辑；真实多选时两种透明度显示「多个值」，统一填写后两层一起更新，撤销恢复两个原值、重做显示共同值，Esc 无选区后禁用；纯 CSS 多选透明度撤销、重做保留两层选区且不重载画布 | 全对象、键盘和混合值矩阵 |
| V06 | 专项：空白画板两形状，收起后在图层选中会恢复属性，可继续改正确对象；锁定、隐藏/显示、Esc、删除、撤销均保持有效对象及尺寸 | 混合与嵌套选区、不同窗口、Windows 实机 |
| V07 | 专项：右键、长按拖放、键盘、轻点和实际画形状 | 全工具组、跨重开记忆与 Windows 操作 |
| V08 | 部分：D3 Actions 停靠回归通过 | 保存恢复及焦点态人工覆盖 |
| V09 | 专项：画框、默认外观、模板、空白 | 用户自制复杂结构模板与普通绘图对照 |
| V10 | 部分：基准含画布分栏、间距、导入容器合并；手机档共享排列保留参照对象的局部覆盖 | 四类布局、全部尺寸模式、转换撤销 |
| V11 | 部分：画框流布局；真实 Flex/Grid/普通流插入，跨容器、取消、非法情况、键盘、撤销、持久化和严格导出 | 带复杂布局和 Windows 实机 |
| V12 | 部分：多边形边数、角点、变换、撤销；原生 SVG 锚点、图片蒙版编辑与再导入；从空白钢笔绘制闭合曲线、改锚点、原生导出 | Windows 实际操作及组合业务场景 |
| V13 | 部分：母版替换图、撤销，直接外观专项 | 裁切/原点/键盘与精确 CSS 全项 |
| V14 | 专项：直接外观、多层背景、渐变和阴影 | 混合模式、四角、真实用户组合 |
| V15 | 专项：嵌套蒙版、反相、取消、历史和离线导出；重绘后键盘蒙版控制连续；矢量图片蒙版严格导出、离线解码与再导入；嵌套蒙版正反相、偏移与正片叠底在桌面/390px 的画布和独立 ZIP 一致 | 更多作者实际复杂组合和其他浏览器 |
| V16 | 专项：进入两层、Esc 逐层与面包屑退出；隔离前后 DOM 位置和内容相同；不增项目标签 | 私有复杂资产和预览侧交叉验证 |
| V17 | 部分：空白样式画板手绘金属面板（径向渐变、内阴影、独立圆角），保存后仍正确显示，继承并跨页修改 | 复杂按钮与状态，组合蒙版 |
| V18 | 部分：合法目标可预览完整与仅背景，空白目标被拒绝，取消保留内容，应用、撤销隔离 | 真实设计者现场操作 |
| V19 | 部分：真实绘制两层材质，固定像素纹理、左上锚定、横向平铺和叠底；父框填宽、装饰百分比伸缩，在 1050 / 390px 画板及 file:// 静态 ZIP 样式和几何一致 | 等比适配、多形状、多状态和蒙版组合；人工视觉比较 |
| V20 | 部分：从原创图文链接卡片捕获资源，重复插入两个独立结构副本且分配独立 ID；另插入并修改共享实例，母版更新不会污染原作与副本；另从结构模板分类拖入独立副本，预览和取消均不改页面；严格静态导出保留各自内容 | 与吸管、普通复制和复杂样式依赖的综合验收 |
| V21 | 部分：母版文档、组件同步与撤销；嵌套组件的图文链接、独立实例覆盖、子组件捕获与导出 | 从空白创作同一卡片的正文、按钮、可配置图像和站内链接，到多个页面复用和独立导出已验；仍待 Windows 和尺寸组合 |
| V22 | 专项：五页作品站从真实首页提取公共版式；母版专项验证取消关联选择 | 人工可发现性 |
| V23 | 专项：真实拖入四页、正文未被替换；母版专项验证内容区变体和页脚流动 | 人工视觉一致性 |
| V24 | 专项：母版、单页显隐、解绑、撤销 | 用完整用户成品再验 |
| V25 | 专项：共享主件跨页；覆盖标题、图片和链接同时，仅恢复简介会随母版且其他覆盖不变；界面与辅助技术明确区分继承与实例覆盖；循环引用有模型回归 | 大型真实项目与 Windows 实机 |
| V26 | 部分：母版替换、在用删除保护及正文区迁移/撤销 | 复杂引用依赖人工复核 |
| V27 | 专项：从空白创建站内链接，目标改名及交换首页后离线跳转正确；撤销换首页、阻止删仍被引用的页面；页面管理专项另验复制、删除未被引用页面后撤销 | 模板、组件、原始代码依赖与真实项目组合 |
| V28 | 部分：专项目标页标题、同步/独立视图恢复；跨画板原位粘贴坐标不变且副本编辑不污染原始画板 | 实际跨页恢复两层隔离已验；复杂对象组合及 Windows 尚待验 |
| V29 | 部分：跨页母版撤销、正文区历史 | 一次包含资源拖入、单页覆盖与解绑的连续录制 |
| V30 | 专项：真实编辑、预览、离线核对悬停、按下、键盘焦点及过渡；移动端宽度覆盖可撤销/重做，桌面保持原有 important 媒体声明 | D62 另验从空白原创按钮捕获、两页实例与母版更新，保存重开且三页离线 ZIP 都保留悬停、按下和键盘焦点；更复杂状态组合和 Windows 实机待验 |
| V31 | 专项：五页独立 ZIP 在 1440/768/390 逐页不过宽；共享手机档排列撤销、重做与独立导出；单个对象仅手机档改为纵向排列，静态 ZIP 保留桌面原有重要方向声明和其他对象 | 12 个宽度并排诊断，定位并修复溢出，返回宽度与撤销验证；仍待各类真实成品和 Windows |
| V32 | 专项：字号来源入口、源规则、继承变量、行内样式、复杂冲突的不确定提示；局部/手机撤销重做、两页共享、原始 CSS 严格导出；325 条样式分页 | 其他复杂规则和人工实际项目 |
| V33 | 专项：真实资源包默认省略未用私有工程样式；M1 原生独立工程默认不含私有渐变预设，可明确勾选，导出仍保留已应用的画布渐变；旧版迁移保持隔离；带原始 PNG 的组件从另一个浏览器上下文导入，依赖字节相同、未用图片不外传且重新分配主件 ID | 嵌套组件的多媒体闭包、真实跨设备人工验收 |
| V34 | 专项：五页工程重开、旧版迁移及损坏拒绝、数据库隔离；原生 ZIP 预览明确列出原始文件中缺的本地引用，不把远程 URL 错报为缺失；取消保留原项目，确认后独立打开；M1 真实浏览器迁移/历史/同步/断点恢复 94/94，已有本地视图不阻挡安全 CSS 回放、对象绑定篡改仍被拒绝 | D63 已在同一浏览器不同端口用真实三页可编辑 ZIP 验证隔离导入，不修改原库；跨设备实机和动态资源仍待人工核验 |
| V35 | 专项：从五页项目导出静态 ZIP，三种宽度实际导航；鼠标、键盘交互专项通过 | 复杂视觉原样性、导出再导入及真实环境 |
| V36 | 部分：真实 HTML、CSS、原生 SVG 的选择与修改、保存/重开、静态导出和再导入通过，丢失目标拒绝导出并可安全手动重绑和撤销 | 更复杂旧站及 Windows 实机 |
| V37 | 专项：实际拖动浮动引导、提交才推进、暂停与恢复、移动端单栏、重开恢复及严格导出；同一编辑器的独立版式规划可绘根层和嵌套语义区 | 更多设备、人工引导易用性 |
| V38 | 专项：5/20/100 页，50/500/2000 项内容；100 页总览最多 8 个预览、打开 2183ms，保存重开 4730ms、导出 284ms | 另测含 100 SVG 和嵌套源蒙版的 100 页工程：D29 Linux Chrome 中位选择 1188ms、重开 8716ms，符合 2/12 秒目标并保留素材；Windows 实机待测 |
| V39 | 专项：刻意缺失的字体与图片在画布正常回退；原项目与导出清单只含实际缺资源；原站脚本仅在明确许可的测试模式运行，普通脚本异常后仍可回到画布并选择图层；自定义光标地址、热点、位图数据和解码在预览及离线 ZIP 一致 | 真实站点的其余格式与 Windows 实机光标显示 |
| V40 | **E8-R 未签收发布门禁**：现行同 SHA 构建、单测、维护专项与托管 Windows GUI/S1 见 Issue #38 报告；本轮另外保留 36 项历史脚本真实重跑结果。 | 不以托管或自动化替代用户实机、未通过的旧矩阵和独立视觉验收；不冻结、不部署。 |

## 下一步
1. 旧浏览器回归已发现多处旧入口（页面尚在首页时等待已过时自动编辑器 iframe），在不移除原断言的情况下按当前入口重跑，停在第一个真实缺陷处修复。
2. 在空白样式画板自绘复杂材质、可复用控件和状态；经过保存、拖入页面、共享传播、局部覆盖与导出，补齐 V17–V21 的组合证据。
3. 在实际 Windows Chrome / Edge 及真实设计者操作上验收；本轮无连接中的 Windows 工作区，不改用户原项目。

### 提案 08 主界面对齐 · D65

基准：`spec-v3/visual/approved/01_网页设计主界面.png`（提案 08 §09 的还原稿）与 `spec-v3/02_UI界面规范.md`，不是旧概念图。用同一 ART STUDIO 风格的 HTML 测试页与同一作品卡选区对照前后。首屏顺序恢复为变换、基本外观，再到装饰栈；装饰和原 CSS 来源入口仍可用。普通画框拖动时先显示网页流式落点；Alt 自由摆放单独显示。布局用同一组作用范围和精确尺寸输入，当前宽度档明确标记；高级尺寸适应与断点清除仍独立可用。新增 `approved-workbench` 回归，保留已有原始断言。

仍须逐屏比对多画板总览、网站样式、资源浏览器及全站版式，不以主工作台初步修订代替全部视觉签字。无真实 Windows 操作或原生用户工程签字，无上线。

### D66 · 按提案 08 整理属性区视觉层级

修正默认属性视图的实测表现：填充和描边色块由 2 像素窄条恢复为实际 30×30 色块；透明底色保留棋盘提示，不伪装成黑色；W/H、X/Y 与正方形九点定位并排；样式详情并入对象标题行；填充透明度、描边粗细、四角示意和来源入口仍连接既有编辑逻辑。增加真实 Chromium 1280×720 / 1440×900 / 1920×1080 的几何与可交互回归，覆盖键盘 Enter 打开颜色面板而不被画布快捷键抢走。没有修改用户作品、默认主题或导出文件格式。

D65 开发检查里的产品任务脚本还在点击已删除的二级尺寸展开；D66 改为直接操作现有尺寸输入，保留尺寸值、响应式与独立输出的所有断言。真实多页 Art Studio 测试样本核实总览可加载三个不同页内容；仍需让总览选中画板后右侧呈现页面属性，并继续逐屏核对样式画板和资源浏览器。无全量视觉验收、Windows 实机验收或部署。

### Workbench type and control rhythm

The approved Figure 01 reference sets the visual hierarchy for the live editor, not for imported page CSS. At normal browser zoom, standard editing actions and inputs are 28 px high with 13 px labels and an 18 px line. Panel tabs are 32 px, icon rail cells are 36 px square, page and layer rows are 30 px, and status copy is 12 px. Artwork-specific handles, color swatches, and units are not standard command buttons.

`e2e-inspector-visual-baseline.mjs` measures the common controls in an opened HTML project at 1280×720, 1440×900 and 1920×1080, including the device/grid collision that the smaller footer used to allow. Check a real rendered capture against Figure 01 too: numerical agreement is not visual sign-off. Keep panel presentation separate from the project format and authored page CSS.


## E8-R 当前候选的 V01–V40 覆盖映射

「维护专项」是本分支 CI 的 ux05-docking / v3-left-dock 组合回归；「完整工作台」是托管 Windows Chrome 和 Edge GUI 及 S1。实际同 SHA 运行结果见 Issue #38 的交付报告和 [E8-R 实测索引](evidence/e8-r/README.md)。表格定位当前覆盖，不把旧证据自动升级为同 SHA 通过，更不代替提案08与用户实机。历史条目保留不变。

| ID | 当前脚本或证据 | 尚缺、仅历史证据或限制 |
| --- | --- | --- |
| V01 | 完整工作台：首页独立项目与重开 | 用户实机与菜单误触 |
| V02 | current-template-workflow / guided-creation | 两类模板现场选用 |
| V03 | inspector-visual-baseline / v3-page-navigation / E7–E8 视觉档 | 触控和极窄窗口 |
| V04 | v3-page-navigation / artboard-page-properties / product-master | 20 页与复杂标签本机组合 |
| V05 | selection-command-hierarchy / selection-recovery / e8r-text | 各对象×键盘与混合选中组合 |
| V06 | selection-recovery / 完整工作台 | 嵌套多选和本机可发现性 |
| V07 | tool-family-gestures / pen-from-blank / e8r-text | 重开工具记忆与本机输入法 |
| V08 | ux05-docking / inspector-visual-baseline | 长时间停靠恢复与焦点 |
| V09 | guided-creation / current-template-workflow / frame-flow-regression | 自制复杂模板 |
| V10 | S1 / guided-layout-regression / shared-responsive-layout / local-flex-static | 所有单位、尺寸与真实组合 |
| V11 | s2b-container-drop / frame-flow-regression / layout-backup | 复杂导入站与本机拖拽 |
| V12 | pen-from-blank / path-image / live-shapes | SVG 全组合与本机操作 |
| V13 | e8r-text / responsive-size-workflow / direct-appearance | 真实 OS 输入法候选窗与图片变换全组合 |
| V14 | direct-appearance / blank-material-workflow / E8-R 样例 | 全部效果组合及审美 |
| V15 | v3-masks / path-image / appearance-source-placement | 更多复杂素材组合 |
| V16 | nested-isolation / scope-feedback / cross-page-in-place | 复杂原始组的手工应用 |
| V17 | blank-material-workflow / style-board-first-use / authored-style；E7–E8 样式画板 | 从空白绘制全部复杂窗口与状态组合 |
| V18 | appearance-source-placement / reusable-card-from-blank / direct-appearance | 人工选择与异常目标组合 |
| V19 | blank-material-workflow / v3-masks / responsive-states | 更多形状上的混合材质 |
| V20 | reusable-card-from-blank / component-content / E8-R 创作动作 | 复制、吸管和复杂依赖的综合手测 |
| V21 | component-content / product-master / reusable-card-from-blank | 复杂嵌套的本机协作 |
| V22 | product-master / authored-portfolio | 设计师发现提取入口 |
| V23 | product-master / component-content / authored-portfolio | 复杂成品的视觉一致性 |
| V24 | product-master / component-content / E8-R 三页导航 | 显隐/解绑复杂组合的现场体验 |
| V25 | product-master / component-content / authored-interactive-component | 大型项目本机载入与审查 |
| V26 | product-master / component-content / native dependency 单元 | 复杂真实引用手审 |
| V27 | authored-site-links / v3-page-navigation / product-master | 复杂源应用链接 |
| V28 | cross-page-in-place / nested-isolation / e78-workbench | 复杂对象、多屏与本机回归 |
| V29 | product-master / authored-portfolio / cross-page-in-place | 资源拖入、局部覆盖、解绑的单次手测 |
| V30 | e8r-visibility / native-behavior-export / responsive-states / authored-interactive-component | 用户 Windows 手测及自定义脚本组合 |
| V31 | responsive-size-workflow / local-flex-static / responsive-audit / E8-R 离线三尺寸 | 更多真实作品和个人设备 |
| V32 | s3-style-provenance / style-pagination / e8r-visibility / source-faithful | 复杂作者级联的人工对照 |
| V33 | component-content / reusable-card-from-blank / M1 原生 ZIP 单元 | 跨设备迁移与多媒体闭包 |
| V34 | layout-backup / 完整工作台 / e8r-text / E8-R 可编辑验收副本 | 用户实机迁移与动态原始资源 |
| V35 | authored-site-links / native-behavior-export / e8r-visibility / E8-R 文件模式验收 | 不等同于任意内容完全保真 |
| V36 | source-faithful / import-entries / e8r-text / E8-R ART STUDIO | 不承诺任意 HTML/CSS/脚本无损 |
| V37 | guided-creation / guided-site-coach / e78-workbench / E7 已验收证据 | 用户首次独立完成整站 |
| V38 | 历史 D29 100 页与多资源性能记录；现有测试不能冒充重跑基准 | 本阶段未重跑 100 页基准，非同 SHA 性能，用户 Windows 未测 |
| V39 | preview-resilience / source-faithful / 完整工作台 | 真实旧站脚本、配置、实机光标 |
| V40 | Linux 构建、单测与维护专项；Windows GUI 和 S1；见同 SHA 的 Issue 报告 | 不冻结：旧脚本阻塞/失败、Windows 实机和独立视觉未签字 |

历史 V40 记录（D63）：

**未通过发布门禁**：D63（dfc9839）同一提交的 Linux Chrome、托管 Windows Chrome / Edge 完整工作台各 71/71；Linux 开发专项、605 单测、构建通过。独立验收包解压后启动、根级画框工程备份和附带三页示例导入均在本地 Linux 测试通过（Windows 46523517835，Linux 46523517920）。托管环境不是用户实机。；旧矩阵兼容性、人工操作体验与真实设计工程；不得以托管测试替代

### 36 项历史浏览器脚本：本轮真实重跑

在 Linux Chromium 上以独立进程和 loopback 端口重跑原名单（旧入口原断言不变）。10 项通过，23 项停止在旧入口/控件或加载前置步骤，1 项明确缺失 Windows 字体，1 项断言失败，1 项超时；**不能把 26 个非通过套件记成已覆盖**。这些状态仅指该配置，不归因为全部都是产品故障，也不删历史测试。

| 状态 | 旧脚本 |
| --- | --- |
| 通过（10） | style-pagination, path-image, scope-feedback, live-shapes, direct-appearance, startup-import, import-entries, source-faithful, interaction, layout-backup |
| 旧入口、旧选择器或加载前置（23） | unified-workflow, responsive-design, site-design, simplified-workspace, whole-drag, style-workview, css-document, css-workspace, css-artboard, css-assets, shared-css, css-resources, direct-editing, scoped-structure, appearance, contents, precision, workspace-ux, designer-ux, html-objects, workflow, import-workflow, compatibility |
| 环境不具备（1） | css-artboard-tools：脚本直接读取 Windows Arial 字体，Linux 没有该路径 |
| 旧断言失败（1） | desktop-workflow：原工具图标选择器查不到 SVG，未证明全套旧桌面工作流已复签 |
| 超时（1） | designer：原脚本 54 秒预算内未终止，未判断产品结论 |

优先试跑了与本轮有关的 contents、direct-editing，只在临时副本把“加载即出现 iframe”前置换成当前首页入口，不动历史业务断言。contents 到达并通过原“原生语义容器进入嵌套编辑及改子文字”“嵌套副本仍能选子项”，随后阻于已迁入工具组的旧矩形按钮；direct-editing 通过旧服务拒绝检查后，阻于旧指针按钮。**这两条不是整套 PASS。** 现行 e8r-text 新覆盖画布输入生命周期、中文组合事件、纯/富文本边界、保存/导出和视觉图片尺寸；e8r-visibility + native-behavior-export + interaction 覆盖本次真实显隐缺陷。历史未测内容继续保留，不以此替代。

原运行逐项退出状态见 [legacy-status.tsv](evidence/e8-r/legacy-status.tsv)，相关试跑保留原始日志。V40 发布门禁仍未签收。

### V10 导入预览与历史 contents 复验

- **V36 / V39（本地 Chromium）**：真实目录 `活动 %20/100% 完成.html` 在 49ff741 中可导入但无法打开该页，画布返回 `Invalid request`。预览 URL 现按路径片段编码：相对样式、标准编辑选区、预览模式及来回切页均已用真实浏览器验证。并入现行专项包，原导入断言不变。
- **历史 `contents`（本地 Chromium）**：按当期界面进入导入、形状工具组和专业窗口，使用任务栏自身的关闭键后再真实命中画布。原嵌套文字、独立副本、零尺寸父容器、850+ 图层两次定位、单位中心对齐和切换属性不重载画布的检查均通过；其余历史条目不由此改判。
- **Windows Edge 仍未验收**：现行 GUI 回归只连接实际工作台标签；分别记录 CDP 断开/命令超时、预览 HTTP／iframe／ready 和条件失败。不会把调试连接失效算成产品条件通过，也不放宽任何原业务断言。M3 FIX-B 原夹具不含百分号；上述产品修复不等同于解决旧 Edge 失败。Linux 版 Edge 在当前环境无法启动；未触发远端 CI，等获得可用的 Windows Edge 环境再独立复现。
