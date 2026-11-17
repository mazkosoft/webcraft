# 架构与决策

## 研究结论
- [SpaceHey](https://spacehey.com/about)：保留资料模块与 HTML/CSS 个性表达，而非只做统一配色。
- [SpaceHey Layouts](https://layouts.spacehey.com/)：模板应开放全部内容编辑；不复制社区贡献代码或素材。
- [Neocities](https://neocities.org/)：导出的文件应独立于创作平台。
- [mmm.page](https://mmm.page/)：自由摆放是核心创作方式。
- [GifCities](https://gifcities.neocities.org/)：作为历史装饰文化参考，不打包未知授权图片。
- MySpace/Xanga/LiveJournal、早期中文空间的资料、侧栏、日志和装饰组合是产品需求提供的历史方向；本次不声称验证失效的历史站点。
- [GrapesJS Editor API](https://grapesjs.com/docs/api/editor.html) 包含 getHtml/getCss/getJs、Pages、Storage 和 setDragMode。它是后续结构化编辑候选；第一阶段不引入第二套模型，避免其 DOM 编辑与自由定位历史状态相互冲突。未来对嵌套和断点做独立技术验证后再决定接入。
- [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) 用于结构化项目与上传素材，避免 localStorage 容量和同步写入限制。

## 模块
`model.js`：版本化数据、组件注册、模板、历史与导入验证。
`render.js`：编辑器与导出共享节点内容和样式；只输出白名单类型及属性。
`storage.js`：IndexedDB 项目与活动项目键；以事务完成作为保存成功条件。
`zip.js`：标准 ZIP STORE 文件归档、CRC32；无需网络或第三方运行依赖。
`export.js`：生成网站各页、样式、脚本、资源与 JSON 备份。
`app.js`：应用状态、动作与工作台面板。
`canvas.js`：指针交互、选择、缩放及拖放。
`scene.js`：层级关系、世界坐标、选择边界、组合、父级变更、多选变换、子树复制与对齐吸附。
`drawing.js`：SVG 命令规范化、基础形状、结构化渐变、数据校验、受限 SVG 导入与安全 SVG 输出。
`studio.js`：图层缩略图/颜色/拖放、面板尺寸、绘图手势、路径节点及渐变 UI。
`html-import.js`：HTML 文件夹到图层模型的转换；本地资源解析、CSS 合并、白名单 DOM、隔离布局测量与页面链接映射。原文件不执行脚本、不进行网络抓取。

## 数据与一致性
Project { version:3, id, name, updatedAt, activePageId, pages[], assets[], gradientPresets[], mobileStrategy }。
Page { id, name, path, title, description, width, height, background, nodes[] }。
Node { id, parentId, type, name, x,y,w,h, rotation, opacity, hidden, locked, text, href, assetId, style, vector, gradient, labelColor }。
Asset { id, name, type, data:DataURL, width,height,size }。
节点数组保存稳定 ID，parentId 决定树结构；同父级数组顺序决定层叠。x/y 为父级局部坐标，旋转绕中心。版本 1 项目缺省 parentId 为 null，加载后升级版本 2；校验禁止跨页父级、循环和超过 12 层嵌套。素材以稳定 id 引用；JSON 包含数据，ZIP 将其提取为 assets/id.ext。小型本地作品使用 DataURL 简化原子备份，文件和项目设大小限制；大规模素材库未来改 Blob 独立存储及垃圾回收。

0.4 将版本 1/2 读取为版本 3；旧节点的 vector/gradient 为 null，标签及预设缺省为空。Vector 保存 viewBox 和路径数组；路径规范化为 M/L/C/Q/A/Z 数值命令、矩阵、填充/描边及渐变。Gradient 保存线性端点或径向中心/半径，以及位置、hex 颜色和透明度色标。

SVG XML 只在未连接的文档中解析，不直接插入 DOM；内部 CSS 仅解析静态绘图属性，外部引用、脚本和事件不执行。输出 SVG 由受校验数值命令及白名单颜色重新生成。图层与页面使用同一渐变模型，SVG 渐变和 CSS 渐变分别输出；图层缩略图不进入导出。SVG 复杂效果的兼容范围见 README。

编辑器将节点世界位置展开为平面 DOM，便于稳定指针事件和手柄覆盖；预览/导出递归生成真实父子 HTML。子级承载层抵消父级边框偏移，使局部坐标以父级外边框原点为准。浏览器测试对比嵌套导出与画布中心坐标。组合和多选缩放使用统一比例并同步字号等像素样式，避免必须额外表示的 skew；普通容器改宽高不缩放子项。组合、取消组合、重归属及集体变换以事务式快照回退越界操作。

保存使用串行队列，防止慢写覆盖新版本。历史记录存完整快照（最多 60 项）；拖动合并为一次操作。预览使用 sandbox iframe，禁止脚本。当前导出脚本只提供可信时钟，不接受用户脚本。用户文本转义，URL 只接受 HTTPS/HTTP、页内和项目页面路径；普通素材上传仅支持光栅图片/GIF/WebP。SVG 和 HTML 使用各自的受限转换入口。导入严格验证字段、路径及资源上限。自定义 CSS/HTML 不直接注入编辑器 DOM。

## 取舍
原生模块使开发、离线运行和审查不依赖依赖下载；无框架并非最终技术承诺。构建是语法检查与静态文件复制。当前阶段节点数量以数百为目标，未声称完成性能基准。无商业 SDK、无外部字体或外部素材依赖。

## HTML 文件夹导入（0.2）
目录选择使用 [webkitdirectory](https://developer.mozilla.org/en-US/docs/Web/API/HTMLInputElement/webkitdirectory) 取得相对路径。资源只在所选文件映射中解析，越界和网络地址不加载。

原文先经 inert template 解析，仅静态白名单标签和属性进入 `sandbox="allow-same-origin"` 的临时 iframe，**不授予 allow-scripts**；额外使用 [CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy) 限制网络、字体、表单及脚本。父页面仅读取计算样式和边界，最终保存受验证的项目图层，不保存可执行 HTML。隔离策略依据 [iframe sandbox 文档](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe#sandbox)。

静态转换是当前架构的明确取舍：保留常见桌面外观与可编辑内容，不能承诺任意站点的 DOM、脚本行为、嵌套、响应式规则或像素级一致。布局和路径映射均有浏览器回归测试。SVG 文件先进行元素/属性白名单清理，再用浏览器图像解码器转为 PNG；不把原始 SVG 注入编辑器。

## 0.7 文档与编辑契约

原网页补丁新增 css（appearance-panel.js 白名单属性）、variants.css、variants.vector，以及 snapshot 元素。snapshot.js 校验受限 DOM 树（tag/attrs/styles/children 或 text），不接受脚本、事件属性、可执行 URL 或任意 HTML 字符串。复制图层组保留完整成员树并重建独立 id；剪贴板资源由父工作台合并并处理路径冲突，预览 data URI 只在编译结果中生成，保存前移除，导出按页面路径重写资源引用。

DOM 编辑采用统一 source-change 事务；普通撤销发送补丁，不重载原站；文件修改撤销才重新加载。设计器 UI 的输入焦点保护避免异步选中状态回传覆盖输入值。原位与普通粘贴、图层 z 排序、虚拟分组均由文档运行时处理，导出复用同一个 dom-effects.js。虚拟分组不改变原站 DOM 层级，不消除浏览器 stacking context 的固有限制。

新文档与导入网站共用工作台；关闭返回文档首页。旧模型保留供兼容项目使用，默认入口不再显示旧界面。Windows 启动器 Job Object 控制其创建的 Node 服务，关闭窗口终止整组进程。


## 0.8 参数 UI 与容器编辑

color-model/color-picker 共享 sRGB 颜色与透明度模型，预览不写历史，应用提交一次。menus 用顶层 popover 限制视口；parameter-ui 只转换短枚举，持久化模块顺序。

默认尺寸路径设置 CSS 边界，内容缩放显式选择；dom-effects 对显式尺寸解除原网页的固有 min/max 限制，但尊重用户 CSS 覆盖。复制从当前 DOM 生成受校验的 typed snapshot，按原节点与新绝对定位包含块的矩阵变换计算位置。原 ID 独立前缀化并重写 SVG 引用；资源按 src/backgroundSrc 携带和导出。快照仅保存可视属性白名单，不执行复制来的脚本。


## 0.9 密度、标签与视图

desktop-ui.css 是最后加载的桌面控件规范，使用 ui-font/ui-field/ui-row 变量统一密度。workspace-layout 保留面板 DOM，维护每侧 modes/active 与临时 iconOpen；浮动尺寸只在实际可见时记录，恢复布局兼容旧配置。渐变预设经 drawing.validateGradient 校验，单独存 localStorage，删除与文档历史分离。渐变渲染有重入防护，重建输入时恢复焦点且 preventScroll。

viewport 自动重排读取旧画布中心设计坐标和缩放，更新布局后恢复同一中心；只有明确导航才居中/适应。空白工作区留出平移余量。普通 patches 保持 iframe 实例和原 DOM，图层列表在内容不变时不重建。


## 0.10 设计辅助与图层基线

precision-geometry 提供自包含吸附/分布和辅助状态规范化；source-project 将纯函数显式序列化注入隔离DOM画布。precision-ui在父工作台绘制真实坐标标尺，观察frame变换和滚动，并以命令同步网格/参考线；当前页参考线保存在editorPrecision.guides。预览不写项目，落下通过commitPrecision纳入源文档历史；取消回滚，辅助状态不参与网页导出。

图层label为全局元数据，缩略预览按节点签名缓存；范围选择与多层排序使用可见树顺序。智能对象仅显式封装；逻辑文件夹不重写原站DOM。free/flow切换是明确的CSS定位覆盖并可撤销。项目备份包装同时携带预设，旧项目JSON仍可读取。


## 0.11 操作事务与视图恢复

普通容器pick不提升到已选祖先，显式智能/逻辑组保持封装；source-select携带限定作用域的对象路径，父工作台仅在选择改变时展开父链。

数值字段使用焦点值/提交值处理Esc，变更抑制仅覆盖取消时的失焦事件；共享scrub在window捕获Esc，并统一pointercancel/blur回滚与捕获释放。渐变/参考线有各自预览清理，画布尺寸取消恢复viewport快照。

活跃原生手势不整图restore迟到patch，SVG预览仅在几何与路径身份匹配时合入。视图capture记录设计中心，scope只滚动iframe内部，返回时可跨面板尺寸恢复。参考线upsert以显式结果拒绝无效值或满容量，行DOM按id复用。
