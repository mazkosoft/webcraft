# 0.28 功能全表与已知边界

本表面向默认启动的原网页工作台，按 0.28 实际通过的浏览器场景与单元测试整理。入口名称以界面当前文字为准；「回归覆盖」列给出对应测试组，逐条断言见 `VALIDATION.md` 引用的日志。

未列出的能力不代表已实现；表中「边界」一列写明的条件优先于功能名称。

## 1. 启动、文档与交付

| 能力 | 入口 / 行为 | 回归覆盖 |
|---|---|---|
| 启动器生命周期 | 双击启动编辑器.bat；关闭窗口终止它启动的服务与预览，不误杀其他启动器 | launcher-lifecycle |
| 首页入口 | 新建文档、打开 HTML 文件夹、已保存文档、恢复刚才的文档 | workflow |
| 原网页文档 | 选择网站文件夹后保留原目录，元素修改通过导出页面应用 | compatibility / import-workflow |
| 本地保存与恢复 | 顶部保存；刷新后恢复当前文档与面板偏好 | designer / shared-css |
| 导出网站 ZIP | 导出原文件与修改，重新导入后结构不塌平 | direct-editing / shared-css / appearance |
| 多文档 | 命名、切换、恢复与独立导出 | workflow |
| 旧板入口回归 | 新版工作台与 CSS 样式库并存，不互相替换 | css-artboard |

## 2. 画布、选择与视图

| 能力 | 入口 / 行为 | 回归覆盖 |
|---|---|---|
| 真实网页画布 | 原站 HTML/CSS 在隔离 iframe 内实时渲染 | compatibility |
| 普通选择 | 画布点选；普通容器默认展开；点选不提升到已选祖先 | scoped-structure / whole-drag |
| 总层拖动 | 从容器内部开始拖动会移动整个容器及内容；只单击不拖动仍选子层 | whole-drag / unified-workflow |
| 多选 | Ctrl 点选、Shift 范围、图层多选；共同移动、透明度与 Ctrl+T 一次撤销 | whole-drag / unified-workflow |
| 智能对象 | 封装、双击进入内容、返回上层、解除智能对象（保留内容与结构） | designer / direct-editing |
| 作用域 | 对象内部编辑、返回上一层、跨作用域选择不串层 | scoped-structure / direct-editing |
| 视图稳定 | 面板切换、打开样式文档、窄屏选对象不改变缩放与滚动位置 | style-workview / unified-workflow |
| 网格与吸附 | 画布底栏网格、吸附目标、临时按住 Ctrl 关闭吸附 | precision |
| 标尺与参考线 | 随缩放/滚动更新的真实坐标；从标尺拖入、数值编辑、删除、保存与撤销 | precision / layout-backup |
| 智能辅助线 | 移动与调整边界时显示边缘/中心线，阈值为 6 屏幕 CSS 像素 | precision |
| 对齐与分布 | 顶部六向对齐，参照选区/画布/关键对象；等距与指定像素间距 | precision / designer-ux |
| Alt 拖动复制 | 原件不动、副本移动、单步撤销 | precision |

## 3. 顶部快捷属性与编辑范围

| 能力 | 入口 / 行为 | 回归覆盖 |
|---|---|---|
| 按目标切换字段 | 对象、多选、文字、容器、多边形、矢量、渐变、伪元素、锚点、图片内容显示不同高频字段 | unified-workflow / desktop-workflow / quick-properties 单元 |
| 多选直接编辑 | 顶部改坐标、宽高、不透明度；多个对象一次撤销 | unified-workflow |
| 数值一致性 | 顶部输入代理右侧原有输入，共用校验与撤销，不建立第二套数据 | desktop-workflow / unified-workflow |
| 固定范围控件 | 顶部提供当前对象 / 共享样式 / 使用位置 / 对象整体，右侧不再重复一套 | unified-workflow / scope-feedback |
| 固定高度 | 顶部高度不随对象类型变化；1280 宽度横向滚动，不挤压画布 | unified-workflow |
| 危险操作拦截 | 原生 polygon/line 的平滑与增删锚点在顶部禁用并说明先转路径 | unified-workflow / direct-editing |

## 4. 外观与伪元素

| 能力 | 入口 / 行为 | 回归覆盖 |
|---|---|---|
| 外观列表 | 前置/后置外观独立选择、显隐、参数、渐变与恢复 | appearance / direct-appearance |
| 画布直接编辑 | 伪元素移动、八向缩放、旋转、对齐、渐变方向线，均写回源规则 | direct-editing |
| 高光删除 | 删除高光是可撤销的隐藏，不破坏原网页结构 | appearance |
| 局部/共享切换 | 同一套工具在局部与共享之间切换，返回局部只影响一个实例 | simplified-workspace |
| 原生 SVG 外观 | 局部渐变与共享描边作用在原生形状，不污染共享定义 | direct-editing / css-resources |

## 5. 共享样式与样式库

| 能力 | 入口 / 行为 | 回归覆盖 |
|---|---|---|
| 从对象反查规则 | 选中对象后找它实际使用的 CSS 规则并写回 | shared-css / css-resources |
| 共享修改 | 一条声明同步所有匹配实例，保留局部 `!important` 覆盖 | shared-css |
| 局部声明提示 | 参数旁提示存在局部/行内声明，可切回准确对象检查 | scope-feedback / unified-workflow |
| 使用位置 | 顶部「使用位置」列出匹配实例，导航后保留共享目标 | scope-feedback / unified-workflow |
| 规则分页 | 页码跳转、每页 50/100/200、筛选重置，第 300 条之后仍可编辑与撤销 | style-pagination |
| 新建与写回 | 追加规则、首次创建 inline style、类名应用、共同历史与导出回读 | css-resources / shared-css |
| 交互状态 | hover/focus/active 临时预览，选择器保持原样 | shared-css / css-artboard-tools |
| 条件规则 | media、supports、layer、嵌套及关键帧 | css-resources / css-artboard-tools |
| 源文件导出 | 导出的 CSS/HTML 保留原生层与条件，不带编辑器预览 | shared-css / css-resources |

## 6. CSS 工作区与活样本

| 能力 | 入口 / 行为 | 回归覆盖 |
|---|---|---|
| 同画布样式文档 | 打开样式文档复用原 iframe、原工具、原属性和原视点，不换浏览器窗口、不重载 | css-document |
| 真实 CSS 手势 | 八向缩放、移动、数值旋转写回共享 CSS，原子撤销 | css-document |
| 活样本画布 | 真实 DOM/CSS 样本，与网页同屏 | css-artboard |
| 样本参数 | 尺寸、圆角、留白、布局间距、百分比约束、变量 calc 关系 | css-artboard |
| 样本资产组织 | 别名、文件夹、变体、指定测试载体、隐藏预览、元数据回读 | css-artboard-tools / css-assets |
| 动画样本 | 播放/暂停/定位、时长、缓动与关键帧外观 | css-artboard-tools |
| 性能 | 声明预览不写历史，样本按需加载、隐藏卸载，样式库缩放与分页稳定 | css-workspace |

## 7. SVG、路径与图片

| 能力 | 入口 / 行为 | 回归覆盖 |
|---|---|---|
| 原生 SVG 变换 | 缩放、圆角、路径锚点通过变换后的 viewBox 写回，不强制转路径 | direct-editing |
| 锚点编辑 | 选锚点、移动、方向柄、尖角/平滑转换、精确增删与撤销 | path-image / direct-editing |
| 多边形 | 边数与画布侧把手联动、角部样式、Alt 点击循环、缩放后保留参数 | live-shapes |
| 多形状填描边 | 共享 CSS 的填/描边控制影响多个原生形状 | css-resources |
| 转路径 | 明确入口把基础形状转为可编辑路径 | direct-editing |
| 图片导入蒙版 | 直接导入图片成为可编辑圆角蒙版，可撤销/重做 | path-image |
| SVG 图片裁剪 | 轮廓与内部图片分别选择，内部拖动、等比缩放、保存重开、导出重导入 | path-image |
| 大项目资源 | 图片资源分批发送给预览页，避免一次性传输 | dom-workspace（0.28） |

## 8. 布局、响应式与建站

| 能力 | 入口 / 行为 | 回归覆盖 |
|---|---|---|
| 可视布局 | 容器排列方向、换行、间距、四侧留白，画布 gap 拖动 | responsive-design |
| 响应式覆盖 | 桌面/平板/手机分别覆盖，可恢复继承，导出真实 CSS | responsive-design / designer |
| 共享布局 | 移动端改一处，所有匹配实例同步且桌面不受影响 | responsive-design |
| 空白建站 | 空白文档创建可编辑的流动页面骨架，保存并重载 | responsive-design |
| 排版模式 | 跟随排版与自由摆放显式切换，可撤销 | layout-backup |
| 容器尺寸 | 边界调整与内容缩放分开，可重置尺寸 | html-objects |
| 网站设计 | 站点 token、共享样式提取与应用、更新实例并原子撤销/重做 | site-design |

## 9. 绘制、图层与快捷键

| 能力 | 入口 / 行为 | 回归覆盖 |
|---|---|---|
| 形状与钢笔 | 矩形、圆角矩形、椭圆、直线、多边形、钢笔、路径选择、渐变 | workflow / live-shapes |
| 渐变 | 画布方向线、数值、色标、透明度、命名预设，窗口可移动 | designer / workspace-ux |
| 图层面板 | 画布选择自动定位、多选、折叠、重命名、颜色标签、缩略图、多层排序、右键菜单 | desktop-workflow / precision / layout-backup |
| 图层组织 | 逻辑文件夹、隐藏/锁定、拖放进出组 | workflow / layout-backup |
| 快捷键 | Ctrl+C/V/Z/Shift+Z/Shift+V、Ctrl+T、F2、V/H/Z/T/U/P/A/G 等 PS 习惯 | shortcuts 单元 / desktop-workflow / precision |
| 撤销粒度 | 拖动、参数拖动、对齐、渐变预览各自合并为一次操作 | precision / desktop-workflow / shared-css |

## 10. 已知边界

- **共享外观不是主组件**：统一改外观会同步所有匹配实例，但不联动结构，也不替换实例中的文字与图片。主组件/实例体系仍未实现。
- **逻辑文件夹不改原站 DOM**：图层组只是编辑器的组织方式；导出的网页不会因此多出容器。
- **自由摆放会改变定位**：切换可能引起其他内容重排，操作可撤销，但不等于自动布局求解。
- **脚本生成内容**：依赖 JS 渲染的站点内容不承诺成为可选中的 HTML 图层。
- **跨域 iframe 内部**：不承诺作为普通图层编辑。
- **Canvas / WebGL 像素**：不转换为 HTML 图层。
- **原生 SVG 基础形状**：`polygon`、`polyline`、`line` 只能保存点列表，写曲线会丢失，因此必须显式转路径；顶部会在该状态下禁用相关操作。
- **复杂堆叠上下文**：虚拟分组不改变原站 DOM 层级，因此不消除浏览器 stacking context 的固有限制。
- **CSS 变量驱动的绘制**：无法安全解析时保留原值，不替换为默认值。
- **原网页模式**：仍只保存一个本地草稿；打开其他文件夹前先导出。
- **样式列表**：按页渲染真实规则，不是一次性渲染全部；搜索和筛选会重置到第 1 页。
- **图层缩略图**：是轻量图像/矢量预览或文字摘要，不是浏览器光栅截图。
- **性能定位**：以数百节点为目标，未声称覆盖上万节点的大型站点。

## 11. 0.28 的改动范围

本轮只改选择契约、顶部上下文属性、编辑范围入口、反馈刷新与样式列表分页：

- `src/edit-context.js`：多选可编辑，工具可用性按实际目标判定。
- `src/quick-properties.js`（新增）：按目标选择高频字段。
- `src/context-properties.js`：顶部范围控件、代理原有输入、图片渐变预览。
- `src/shared-styles.js`：范围按钮移交顶部、规则分页、返回网页入口恢复。
- `src/dom-workspace.js`：范围控件挂载、反馈按帧合并、资源分批。
- `src/dom-canvas.js` / `src/native-canvas.js` / `src/path-panel.js`：原生形状危险路径写入拦截与撤销回滚。
- `src/css-artboard.css` / `src/desktop-workflow.js` / `src/source-ui.js`：固定高度、标签与版本号。
- 测试：新增 `tests/e2e-unified-workflow.mjs`、`tests/e2e-style-pagination.mjs`、`tests/quick-properties.test.mjs`、`tests/native-path-write.test.mjs`。

未改动导入模型、DOM/CSS/SVG 原结构、保存格式和导出格式。
