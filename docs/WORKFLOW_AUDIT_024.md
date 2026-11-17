# 0.24 全功能流程审查

本轮目标是统一编辑行为。以现有源文件实现与完整工作流测试为依据，区分改动、保留验证和未实现，不以测试数量代表体验已经完善。

| 功能 | 实现检查与本轮处理 | 验证 / 边界 |
|---|---|---|
| 导入、资源、文件 | source-project/source-ui/source-server 保留源文件、绑定与独立预览；不把页面转成截图 | startup-import、import-workflow、compatibility；远程资源和任意脚本状态不保证可迁移 |
| 选择、图层定位 | edit-context 统一父页面工具可用性与目标反馈；native selection 提供实际节点/外观，切换不匹配对象回局部，防止旧规则拉回 | direct-appearance、contents、interaction；无视觉分类 |
| 图层、编组、内部 | dom-canvas 分组使用成员关系；smart 标记与 scope 分开，保留普通容器进入能力 | scoped-structure、contents、html-objects；现有智能对象不是完整PS外部链接资产系统 |
| 变换、排版 | 同画布共享接入 cssFromGesture 原生手势，隔离显示独立控制；调整边界、缩放内容和flow/free保留各自语义 | direct-appearance、css-document、designer；三维/复杂流式伪元素边界仍有限制 |
| SVG 与绘制 | 普通对象和共享样式使用同一工具可用条件，源SVG与新绘制对象保持原工具 | direct-editing、source-faithful；CSS没有points等对应属性时仍使用网页模式 |
| 填充、渐变、颜色 | 保留原颜色/渐变模型，局部与共享参数继续相同；目标状态防止串写，CSS变量关系不擅自固化 | appearance、css-artboard-tools、direct-appearance；复杂变量渐变尚未完整图形化 |
| 文字、图片 | 共享T继续定位文字样式，局部新增内容与共享设计分清；不提供会被共享模式拒绝的置入入口 | contents、source-faithful；CSS模式不编辑HTML文本内容 |
| CSS 样式库 | 来源选择优先显示真实声明的设计用途，选择器作为同一行的具体来源；原库筛选/分页/样式对象视图保留 | shared-css、css-assets、style-workview；匹配规则列表不是完整级联求胜器 |
| 网格、吸附、参考线 | 保留 precision-geometry / precision-ui 的统一几何参考，没有因新范围切换移除 | precision、layout-backup |
| 响应式 | viewport 设备宽高与同画布预览保留；共享原规则条件不改为局部断点覆盖 | designer、compatibility、css-artboard-tools；不自动生成完美响应式布局 |
| 动画、交互 | animation-panel 保留触发、时长、关键帧与原动画检查，未重写原脚本 | interaction、designer；不是任意JavaScript逻辑编辑器 |
| 历史、预览、取消 | 同画布共享用现有begin/end与sourceGestureCSS事务映射，每次手势写源并恢复临时实例补丁；更换目标保留真实选择 | direct-appearance、css-document、interaction；不新增另一套历史栈 |
| 面板、参数 | 属性顶部唯一主目标标签；删除重复目标文字和单节点面包屑；保留多级路径、参数分类、拖数值和工作区 | workspace-ux、desktop-workflow、designer-ux；没有完成整套PS/AI界面重绘 |
| 性能 | 新目标契约是纯数据推导，反馈只在标签变化时写文字；原卡片延迟加载、限制活跃iframe保留 | css-workspace；本机基准不等于任意文件性能保证 |
| 保存、导出、启动 | 原文件/补丁历史保留，运行时编辑标记不导出；BAT服务生命周期与版本检查保留 | workflow、import-workflow、launcher-lifecycle |

## 仍然重要的限制

本轮没有宣称任意HTML/CSS都可无损图形化，也没有把已有智能对象升级成完整可链接实例库。现有系统仍以真实DOM与源文件为基础；编辑目标契约覆盖工具入口和范围一致性，尚不是全应用的单一文档数据库重写。后续工作必须沿用这些明确的语义和完整任务验收，不能继续另建不一致的编辑分支。
