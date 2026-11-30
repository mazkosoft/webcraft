# Webcraft — CSS 可视化与布局直接操作重构实施规范

- 日期：2026-11-21
- 性质：基于当前真实源码提出的修改方案，不表示已执行源码修改
- 优先级：CSS 可视化 P0，画布布局 P0，体系整合 P1
- 先决条件：遵守 AGENTS.md、PRODUCT_MISSION.md 和 WEBCRAFT_NEXT_PRODUCT_BLUEPRINT_2026-11-21.md，所有未提交变更保留；不得未经授权重置、提交、推送或部署

## 0. 当前真实实现与阻碍

已存在而必须保留：
- src/appearance-panel.js：文字、间距、背景、边框、效果、四边、原 CSS 高级字段；部分视觉色板和 SVG 投影操作。
- src/css-paint-panel.js：background-image 多层、box-shadow 多层、排序、部分阴影数值、进入渐变。
- src/gradient-editor.js：线性/径向、颜色/透明度色标、角度、范围、预设、画布 G 工具。
- src/appearance-layers.js：对象/前置/后置/外观层入口。
- src/css-artboard.js 与 src/css-style-window.js：共享 CSS 规则样本画布以及独立编辑窗口，样本分页及有限活样本、从规则进入真实对象。
- src/shared-styles.js：CSS 规则搜索、源文件、实例/共享编辑、样式报告、变体、受限媒体覆盖和样式编辑。
- src/style-provenance.js、src/structure-inspector.js、src/context-properties.js：实际计算值、来源分析、快速属性字段的来源入口。
- src/site-design.js：项目主题令牌、共享视觉样式、跨页绑定。
- src/layout-panel.js、src/layout-model.js、src/layout-intent.js、src/dom-canvas.js：Flex/Grid/Flow、轨道、Gap、Padding、宽高行为、可视化预览、跨容器移动、断点、撤销。

代码证据与用户阻碍：
1. 当前 CSS 属性体验跨越对象外观、外观层、独立渐变编辑、背景图层、共享规则、独立样式画布及网站主题。设计师必须判断“去哪个系统”而非直接调整视觉。
2. appearance-panel.js 的 change() 在修改 gap、flex-direction、justify-content 或 align-items 时，在当前计算显示不是 Grid 的情况下可顺带写 display:flex。这会使只修改一个属性的动作隐式改变排版模式，优先消除。
3. appearance-panel.js 存在多个属性以纯 text 字段编辑；数值输入在渲染时依赖 parseFloat(computed/raw)，遇到 clamp()/calc()/var() 表达式时将编辑表达式与计算值混为一谈的风险，需要做独立的 valueMode。
4. css-paint-panel.js 的 HTML 常见阴影编辑受简单数值语法限制，复杂合法声明只能回退 raw；CSS 背景列表与其他 background-* 平行列表有耦合关系，任何排序必须保持同一索引。
5. gradient-editor.js 当前线性/径向且使用独立编辑器；css-paint-panel.js 可以识别 conic 但普通渐变编辑路径未显式提供完整 conic 可视化能力。必须准确显示支持边界。
6. css-artboard.js 的 CSS 规则卡和 css-style-window.js 的独立样式文档适合高级共享规则资产管理，却不应成为普通单对象外观编辑的前置要求。
7. layout-panel.js 已有模式、轨道、间距/内边距、尺寸、断点、溢出、创建区块等多块入口；一些 Grid 轨道复杂表达式只能原 CSS 修改。大量必要能力仍以属性栏而非直接画布为主要发现路径。

## 1. 交互总法则

选择对象 → 在统一对象检查器看到真实视觉与布局效果 → 直接拖动/颜色选取/样式行控制 → 局部实时预览 → 一次提交并可取消/撤销 → 实际 DOM/CSS 浏览器计算值一致 → 保存重开/独立静态导出可重现。

不要新建平行的“CSS 项目模型”或“第二套网页引擎”。源 HTML/CSS 是实际网页定义，编辑器只需要保存可靠、可逆的语义操作和相关源变更。

## 2. CSS-P0.1 统一对象外观检查器（先做）

在现有「视觉」工作区中的唯一对象检查器组织四个常用板块：
- Fills 填充：多背景颜色/渐变/图像层列表，每层含缩略图、眼睛、名称、透明度、拖拽排序、复制、移除；点层直接打开就地悬浮属性。多层合成遵守原生 background-image / background-color / background-* 语义。
- Strokes 描边：颜色、宽度、线型、四边，当前 HTML border 能表达的与 SVG stroke 能表达的能力清楚分开；要求第二道独立描边时提供安全实现方案，不假称浏览器普通 border 支持任意多层。
- Effects 效果：外阴影、内阴影、blur、滤镜、混合模式及可编辑层。普通 HTML 优先 box-shadow，SVG 按对应 filter/appearance 走已有受保护机制；不合并不等价的 shadow/filter。
- Typography 排版：字体、字号、字重、行高、字距、对齐及文本颜色，选中文字时自动置顶。

所有项目共用一个 PropertyRow/ValuePresenter，布局用独立 LayoutPanel 但同一目标。该行拥有：值、单位/模式、computed、author/source、是否 override、当前作用范围、reset、可接受的输入形式、错误反馈和 UI 的本地展开状态。

必要语义：普通用户只看设计术语和缩略图；高级层仍能查看真正的 background-image / box-shadow / CSS 变量表达式。

## 3. CSS-P0.2 真正的视觉编辑器（具体行为）

**颜色**：点击外观行色样在控件附近出现 Popover（RGB/HSB/HEX/Alpha、色板、变量、取色器、复制 HEX）；更改时直接预览真实页面，Esc 取消，确认只有一次 history。关联变量显示链接且更改变量时给影响范围。不能把 var() 值偷偷替换成 computed 的死颜色。

**渐变**：选中渐变填充层时画布出现轴线、两个端点、色标，直接拖动角度与位置；侧栏保留线性/径向及实现后支持的锥形，位置/颜色/Alpha/中点。为高级 CSS 声明（如 repeating-gradient、复杂 var/calc、layer blend）标记保守只读/部分可编辑，绝不序列化后丢失未知参数。多个背景图层同步保持 background-position/size/repeat/clip 的同索引关系。

**阴影**：选择一个 box-shadow 层出现实际偏移控制点，拖动 X/Y；popover 可调整模糊、扩散、颜色与 Alpha，支持 inner/outer、拖拽换顺序。SVG 原 filter/drop-shadow 只在可安全编辑时提供对应控件。画布和字段共用相同一次性预览事务。

**形状/描边**：圆角拖点、四角联动切换、边框四侧选区；显示 CSS border 与 SVG stroke 实际支持的区别。需要额外描边时使用显式受限制的 appearance layer 转换，给出预览和导出方式。

**排版**：直接选择文字输入字号、行高、字距，并提供可视字号滑动/字体预览。继承样式、共享字级、局部覆盖的生效位置可见。

## 4. CSS-P0.3 所见即改 + 来源/作用范围

每个高频属性，只有一个修改入口，标题与字段旁展示：
- computed: 当前浏览器真正呈现的数值；
- authored: 原始声明（例如 var(--accent)、clamp(1rem,2vw,2rem)、calc(...)），不是只保留 parseFloat；
- origin: 仅此对象 / 共享规则 / token / 父级继承 / @media 或“不能唯一确认”；
- scope: 改当前对象 / 改当前共享样式 / 改实际引用的变量 / 在此断点生成或移除覆盖；
- impact: 有精确信息时显示受影响页面和对象数，不可靠时宁可写“范围待确认”。

UI 控件的模式要与来源对应：CSS expr 在高级输入里可原样保留；数值拖动时如果必须生成实例覆盖，给用户明确转换和取消机会。重置只删除**本次层**的覆盖，不重置作者源文件，不意外创建全局变量。

统一通过已有 shared-styles / structure-inspector / style-provenance / history API 提交，不另建 CSS parser 或复制变量库。

## 5. CSS-P1 样式库、全局设计板与源码工作区的关系

- 对象级编辑：默认始终在真实网页中完成，不需要切换 css-artboard 或 css-style-window。
- 共享样式编辑：在对象属性旁选“修改所有匹配对象”；显示匹配范围，直接在原画布看到同步。样式库保留为管理、检索、变体、复用资产入口。
- CSS 样式画布：保留为可选的“样式资产检视/对比/测试”而不是唯一的样式编辑器；保留已有规则卡样本功能和源 CSS 写回，降低首页入口密度。
- 独立样式窗口：保留高级/专注样式工作区选项；不因普通颜色、投影修改强制打开。
- Site Design：做成真正可视设计板（色板、字体标尺、间距、阴影、按钮/卡片实时样本），不是大量 token 表单。所有设计令牌最终写进可导出的项目 CSS。
## 6. LAYOUT-P0：统一真实网页 Frame 的画布操作

不新建一套布局引擎。复用 layout-panel.js、layout-model.js、layout-intent.js、dom-canvas.js、layout-structure.js 和已有跨容器拖放。

**画框和创建结构**：在空白处画出 Frame；在流式父容器中展示真实 DOM 插入位置，不按二维坐标擅自设为 absolute；在 Flex/Grid 里画出子框则根据当前容器给出“新增子框/切分单元/自由摆放”最少必要的选择，拖动落下前预览。

**直接分割、间距与布局**：选中 Frame 的边缘显示新增行/列把手；在画布上拖动 Grid 轨道比例、Gap 与四侧 Padding，显示真实尺寸、单位、约束和 CSS 来源；有复杂命名网格/subgrid 或原式不可安全改写时，保留作者声明并引导高级编辑。画布、快捷栏、检查器要调用同一事务。

**对象放置**：拖入拖出 Flex/Grid/普通流/Free 时显示候选父级、插入位置、是否改变 DOM 顺序；Esc 取消；不能把视觉 CSS order 偷偷当成阅读顺序已更改。为不兼容布局提供明确原因及可预览的安全转换。

**尺寸行为**：宽度与高度均显示 Fixed（固定）、Hug（随内容）、Fill（填满）、Relative（按父级比例）、MinMax（最小最大约束）。只在父容器支持时启用；若用户将复杂原始 rem、%、minmax、clamp 改成固定 px，必须先明确说明。直接调整画布框时，应保留当前模式含义。

**响应式**：默认流式布局；拖动实际视口宽度和并排预览，提示“影响全部宽度/当前断点/源规则不确定”，仅当布局真实断裂时增加覆盖；不把三次设备切换当作页面已经完成。

## 7. 操作入口整理（减少工作区切换）

- appearance-panel.js：不再作为主布局属性操作中心；移交给统一的 Layout Panel；原始 CSS 只在高级层保留。
- css-artboard.js：保留 CSS 规则样本、收藏、资产对比、复杂源样式编辑能力，但定位为可选的“样式库”，不要强制普通填充/阴影编辑进入这里。
- css-style-window.js：可作为高级独立样式空间保留，不是常规改色的必要步骤。
- shared-styles.js 和 site-design.js：继续分别承担源规则编辑和全局令牌职责，但必须提供单一对象检查器上的入口，避免用户为每次改色切换面板。
- appearance-panel.js、css-paint-panel.js、gradient-editor.js、appearance-layers.js：统一呈现同一个对象外观层列表；底层仍按 HTML CSS、SVG 以及已授权的伪元素操作保留不同能力边界。

## 8. 分批执行与源码验收

C0：优先消除外观面板修改 gap/justify-content 等时隐式写入 display:flex 的副作用；记录原始 CSS 来源与作者表达式是否被意外覆盖。补充真实网页和单测。

C1：统一常用 CSS 属性的视觉外观检查器。让填充、描边、阴影、字体及来源与作用范围以相同操作模型出现。不要复制已有编辑业务方法。

C2：做真实画布上的 CSS 渐变轴、投影偏移点、角半径控制点，与右栏、数值输入和撤销事务一致。对当前能力不支持的复杂原式标记只读或局部受限，而非扁平化。

C3：样式来源/共享修改范围就地完成：局部覆盖、共享类、设计令牌、断点覆盖、Reset；使用现有 CSS 来源追踪和历史事务，影响数量不可靠时显示不能确定。

L1：画框、切分、拖放、调整 Grid 比例与 Gap/Padding 的一条画布闭环。先完成一个真实三栏作品展示页；不做演示用第二编辑器。

L2：统一 Fixed/Hug/Fill/Relative/MinMax 的画布和检查器交互，减少同一布局属性在多个面板重复出现；保留 Advanced CSS。

C4/L3：所有入口的修改结果一致性、响应式、静态导出、保存/重开、现有 M0–M7 完整回归和性能基准。

## 9. 最低验收任务

- CSS-01：在导入网页选中普通 HTML 卡片，不进入样式库就能修改颜色、渐变、圆角与投影，误触 Esc 可回退，原 CSS 未被破坏。
- CSS-02：编辑两层背景和两层阴影，拖拽换序、隐藏、移除；最终 background-* 平行列表、box-shadow、静态输出正确。
- CSS-03：一个按钮使用共享类与 var(--accent)；能分别改此对象、全站共享样式、引用变量，准确显示影响范围，撤销和还原不误写其他页面。
- CSS-04：导入 var()/calc()/clamp()/!important 与复杂层叠，普通操作不能暗中转换成 parseFloat(computed) 的 px 值，也不能把不支持的外观伪装成可无损编辑。
- CSS-05：选中背景渐变层后可直接调整真实画布上的方向/色标，Esc 后恢复；浏览器输出与 CSS 一致。
- LAYOUT-01：从空白画导航、40:60 首屏、三列作品格、页脚，主要通过画框和分割完成，不需要输入 CSS Grid 文本。
- LAYOUT-02：Flex/Grid 跨容器移动、内部分割与撤销重做可用，DOM 顺序与键盘阅读顺序明确，非法拖放零修改。
- LAYOUT-03：编辑 gap 不会静默更改 display；调整尺寸不隐式覆写 rem/%/minmax。
- RESPONSIVE：320、375、480、481、640、768、991、992、1440、1920px 连续检查，异常可解释、可修复。
- DELIVERY：所有关键任务需覆盖保存重开、Chrome/Edge 真网页检查、严格静态导出和资源/对象关系一致性；真人 UX 验收独立于自动化测试。

## 10. Codex 执行指令

请阅读本规范、PRODUCT_MISSION.md、AGENTS.md、WEBCRAFT_NEXT_PRODUCT_BLUEPRINT_2026-11-21.md 和实际最新代码。以 C0→C1→C2→C3→L1→L2→C4/L3 的依赖关系开发，不要为了让测试变绿而增加并行假面板。先实际用编辑器完成 CSS 编辑和创建真实页面，收集操作失败/切换频繁的位置，再实施原代码修改。保留所有未提交文件、原版图标、Concept07 深灰中性风格、完整导入导出与历史。禁止破坏性 reset/clean、未经批准的 commit/push/部署。每个工作流必须有可复现的实际浏览器行为证据与单测，阶段完成后全量回归。用户最后验收必须能不看教程完成实际设计任务。
