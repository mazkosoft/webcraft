# 当前工作台功能基线 · 0.21

> 0.28 起的完整能力与边界见 [WORKFLOW_AUDIT_028.md](WORKFLOW_AUDIT_028.md)；本表保留 0.21 基线，未逐项覆盖 0.22–0.28。

本表面向默认启动的原网页工作台，不以旧画布测试代替新版功能。用户明确要求删除的模板不恢复。

| 能力 | 当前入口 / 行为 | 验收 |
|---|---|---|
| 应用内样式文档 | 同一原iframe/原工具/原属性；浮动停靠、规则标签、原视图恢复 | css-document |
| 原生CSS手势 | 八向/移动/旋转/对齐、Ctrl+T取消、伪元素、CSS d/rx/ry | css-document / css-gesture |
| 外观堆栈 | 多背景、指定层渐变、删除保留其他层；普通阴影参数；四侧与四角 | css-document / css-paint-model |
| 样式性能 | 声明预览、提交写回、最多4个可见活样本、隐藏卸载；不自动缩小网页 | css-workspace / 性能归档 |
| 样式查找 | 源文件、语法类型、收藏、别名/文件夹搜索；6/12/24/48项和页码跳转 | css-library / css-workspace |
| CSS 活样本画布 | 真实 DOM/CSS、独立样本与同屏网页 | css-artboard |
| CSS 直接操作 | 尺寸、定位、圆角、留白、间距、渐变；保留单位/变量关系 | css-artboard / css-artboard-tools / 模型单元 |
| 样式资产组织 | 命名、文件夹、变体；指定测试载体、隐藏样本预览；独立元数据回读 | css-artboard-tools / css-assets |
| 动画样本 | 播放/暂停/定位、CSS 时长缓动和关键帧外观 | css-artboard-tools |
| 导入竞态 | 最新文档请求获胜，过期会话释放 | startup-import |
| 共享 CSS 规则 | 左侧图层/样式切换；搜索选择器、源文件、属性、变量、条件；从对象反查 | shared-css / css-source 单元 |
| 共享参数 | 复用属性、颜色、渐变、数值拖动；显示范围与竞争；当前页多对象高亮 | shared-css |
| CSS 新建/源写回 | 追加规则、首次新建 style、声明重要性、类名应用、共同历史与导出回读 | css-resources / shared-css |
| 条件和状态 | 媒体、supports、layer、常用嵌套及关键帧；临时 hover/focus/active 预览 | shared-css / css-resources |
| 共享伪元素 / SVG | 定位式伪元素边界写回源规则；SVG 多形状共享填描边 | css-resources |
| 网格显示 | 画布底栏「网格」；与吸附独立 | precision 浏览器 |
| 吸附目标 | 底栏「吸附 / 辅助设置」；对象、画布/父级、参考线、网格分开配置 | precision + precision 单元 |
| 智能辅助线 | 移动/调整边界时显示边缘和中心线，阈值为6屏幕CSS像素 | precision |
| 精确标尺 | 随缩放/平移、页面内部滚动更新真实文档坐标 | precision |
| 手动参考线 | 从标尺拖入；辅助设置数值添加/编辑/删除；双击删除、拖出删除；取消回滚 | precision / layout-backup |
| 参考线保存 | 每页独立，随项目保存与备份，撤销重做 | precision / layout-backup |
| Shift约束 | 已选对象拖动锁水平/垂直；旋转15°；形状等比与直线45°方向 | precision / 既有绘制 |
| 临时关闭吸附 | 拖动中按Ctrl，释放恢复 | precision |
| Alt拖动复制 | 原件不动，副本移动，单步撤销，不替换剪贴板 | precision |
| 六向对齐 | 顶部，参照选区/画布/最后选中的关键对象；组整体对齐不打散 | precision / designer-ux |
| 等距分布 | 顶部水平/垂直；默认固定两端均分空隙，可指定像素间距 | precision + 单元 |
| 图层选择 | Shift范围、Ctrl跳选，普通容器默认展开；Ctrl画布选择内部对象 | precision / layout-backup |
| 图层组织 | 逻辑文件夹、多层整体排序、隐藏/锁定、F2命名、颜色标签、轻量预览缩略图 | precision / workflow |
| 智能对象 | 明确封装与取消封装；双击进入内容编辑；同一网页内部作用域 | designer / layout-backup |
| 对象排版 | 属性变换内「跟随排版 / 自由摆放」；明确切换，可撤销 | layout-backup |
| 容器尺寸 | 边界调整和内容缩放分开、重置尺寸；内部遵循原CSS排版 | html-objects |
| 绘制与渐变 | 基础形状、圆角、钢笔/路径、填描边透明度/类型、可移动渐变窗口与命名预设 | workflow / designer / workspace-ux |
| 动画与响应式 | 标准动画载入/关键帧、三档断点、同画布设备切换 | designer / import-workflow |
| 完整项目备份 | 新包装携带项目/素材/网格/参考线/渐变库，兼容旧项目JSON；预设按ID合并 | layout-backup + gradient-presets 单元 |
| 保存与导出 | 多文档、恢复、ZIP回读；不导出标尺/网格/参考线/选择框 | workflow / import-workflow / layout-backup |
| 界面稳定性 | 标签/图标/堆叠/浮动、密度、保持画布位置、焦点与连续改参 | workspace-ux |

边界：逻辑文件夹不改写原站DOM父子结构；自由摆放改变对象定位并可能引起其他内容重排，切换可撤销。缩略图为图像/矢量预览或背景文字摘要，不是完整浏览器光栅截图。新普通容器不自动封装，已有项目明确的smart标志保留。

完整布尔运算、通用蒙版、共享链接智能对象、完整多轨时间轴及任意JS交互逆向仍未实现。原站复杂堆叠上下文、Canvas/WebGL和跨域iframe内部不按普通HTML图层承诺。

## 0.11 新增可靠性基线

对象层级路径、普通父子层连续选择、显式折叠保持、复合变换拖动、数值Esc/指针取消、陈旧尺寸预览隔离、智能对象跨停靠布局返回与参考线输入容量，均由 tests/e2e-interaction.mjs 验证。详见 UX_AUDIT_011.md。


0.14 入口变更：双击图层缩略图打开对象、名称重命名；设备尺寸在画布底栏，通用透明度在变换模块；低频原始结构选项位于项目文件折叠区。desktop-workflow浏览器组覆盖新的入口及顶部参数事务。

0.15：CSS伪元素通过右侧外观列表编辑，未作为真实DOM子层；底色和高光独立，删除高光只隐藏。实际MAX.OS验收见appearance浏览器组。

0.16：真实匿名节点映射、混合Text节点、原始SVG属性/路径/渐变色标、当前作用域真实父级归属、通用CSS/变量和来源、失效绑定诊断与导出回读，由 source-faithful / scoped-structure 浏览器组覆盖。普通容器与副本不再根据内容猜测智能对象或自动命名；显示真实标签、ID和用户命名。完整边界见 UX_AUDIT_016.md。

0.17：独立定位伪元素的画布移动/缩放/旋转/渐变/对齐；原始SVG变形、节点、圆角及局部渐变；原生SVG顶部颜色/线宽工具；取消封装作用域和副本内部选择。新增direct-editing真实鼠标测试，条件限制见UX_AUDIT_017.md。
