# E5–E6 工作台精修与实拍证据

批准基线 `1c2437bfe54725b854fd4b8f6f4a716c77aef8af`；改后为收录本说明的提交。对照 #38、提案 08 §09、UI-01／04／05、06 决策追踪。没有使用示意图冒充运行结果，视觉签收由总负责人完成。

## 同条件比较

使用真实 Chrome 151，浏览器缩放 100%、DPR 1。页面来自相同 ART STUDIO 导入文件夹，主界面选中 `#hero`。249px 使用真实分隔条拖动；字体、菜单、项目内容与浏览器设置两边一致。1:1 为原像素裁切，不放大。主截图矩阵：

| 场景 | 修改前 | 修改后 |
|---|---|---|
| 1280×720 主工作台 | [全图](before/1280-workbench.webp) · [1:1](before/1280-workbench-1to1.webp) | [全图](after/1280-workbench.webp) · [1:1](after/1280-workbench-1to1.webp) |
| 1440×900 主工作台 | [全图](before/1440-workbench.webp) · [左栏 1:1](before/1440-workbench-1to1.webp) | [全图](after/1440-workbench.webp) · [左栏 1:1](after/1440-workbench-1to1.webp) |
| 1920×1080 主工作台 | [全图](before/1920-workbench.webp) · [1:1](before/1920-workbench-1to1.webp) | [全图](after/1920-workbench.webp) · [1:1](after/1920-workbench-1to1.webp) |
| 249px 左栏 | [全图](before/249-left.webp) · [1:1](before/249-left-1to1.webp) | [全图](after/249-left.webp) · [1:1](after/249-left-1to1.webp) |
| 249px 狭窄布局 | [全图](before/249-layout.webp) · [1:1](before/249-layout-1to1.webp) | [全图](after/249-layout.webp) · [1:1](after/249-layout-1to1.webp) |
| 独立布局浮窗 | [全图](before/floating-layout.webp) · [1:1](before/floating-layout-1to1.webp) | [全图](after/floating-layout.webp) · [1:1](after/floating-layout-1to1.webp) |
| 顶栏／选项／文档标签 | [1:1](before/top-1440-1to1.webp) · [打开菜单](before/main-menu.webp) | [1:1](after/top-1440-1to1.webp) · [打开菜单](after/main-menu.webp) |
| 状态栏和设备控制 | [1:1](before/status-1440-1to1.webp) | [1:1](after/status-1440-1to1.webp) |

### E5 对照已确认的画板、资源和图层原稿

| 确认稿 | 真实前后对照 | 可见差异及保留 |
|---|---|---|
| [01 主界面](../../../spec-v3/visual/approved/01_网页设计主界面.svg) / [02 多画板总览](../../../spec-v3/visual/approved/02_多画板总览.svg) | [总览前](before/overview.webp) / [总览后](after/overview.webp) | 同一条紧凑页面导航，画板有独立图标；名称截断且可查看全名，组标签用细线分隔，选中不移动文字，普通页面仍不产生文档标签。ART STUDIO 实际页面数量保留，不补虚拟画板。 |
| [03 网站样式工作区](../../../spec-v3/visual/approved/03_网站样式工作区.svg) | [样式画板前](before/styles.webp) / [样式画板后](after/styles.webp) | 浏览器仅弱化外框、保留真实样式预览和各动作。CSS 技术规则继续显示来源，长名称标题补全。样式画板内容由项目决定，不复制提案的示例卡片。 |
| [04 公共版式母版](../../../spec-v3/visual/approved/04_公共版式母版.svg) | [母版前](before/public-master.webp) / [母版后](after/public-master.webp) | 同一 ART STUDIO 原生导航提取为共享版式并用完整工作台打开；保留文档、页面／母版区别和正文。没有为了截图新增共享区域。 |
| [07 图层与嵌套蒙版](../../../spec-v3/visual/approved/07_图层与嵌套蒙版.svg) | [混合／锁定／隐藏前](before/layer-states-1to1.webp) / [后](after/layer-states-1to1.webp) · [蒙版前](before/nested-mask.webp) / [后](after/nested-mask.webp) · [路径前](before/path-active.webp) / [后](after/path-active.webp) | 文件、容器、文本节点、矢量路径与母版采用不同形状，保留对象与蒙版双缩略图。缩进保留层级，深层窄栏给名称和状态保留空间。锁定和隐藏图形不同，另有 aria 状态；两列保留在文字右侧以避免挪动原命令顺序，并不逐像素复制确认稿。路径恢复原按钮的 Enter / Space 激活，不新增路径行为。蒙版此处为专用同夹具。 |
| [08 资源浏览器与拖放](../../../spec-v3/visual/approved/08_资源浏览器与拖放.svg) | [网格前](before/resources.webp) / [后](after/resources.webp) · [列表前](before/resources-list-1to1.webp) / [后](after/resources-list-1to1.webp) · [拖入场景前](before/resources-drag.webp) / [后](after/resources-drag.webp) | 网格以固定预览、清楚名称为主；列表的收藏按钮置于自己的列，不叠到图或名称上。保留原分组、收藏、大小、范围、资源类型和拖放；保持原有工具列，没有增加图库配置。 |

### E6 专业窗覆盖

| 既有工作台 | 改前 | 改后 |
|---|---|---|
| 图片（选中真实导入素材，沿用外观窗） | [停靠](before/appearance-docked.webp) · [浮窗](before/appearance-floating.webp) | [停靠](after/appearance-docked.webp) · [浮窗](after/appearance-floating.webp) |
| 图层效果 | [停靠](before/layer-effects-docked.webp) · [浮窗](before/layer-effects-floating.webp) | [停靠](after/layer-effects-docked.webp) · [浮窗](after/layer-effects-floating.webp) |
| 状态／交互 | [停靠](before/interaction-docked.webp) · [浮窗](before/interaction-floating.webp) | [停靠](after/interaction-docked.webp) · [浮窗](after/interaction-floating.webp) |
| 高级编辑／CSS | [停靠](before/advanced-docked.webp) · [浮窗](before/advanced-floating.webp) | [停靠](after/advanced-docked.webp) · [浮窗](after/advanced-floating.webp) |

沿用同一标签、模块分隔和色系，顶部文档标签、命令、工具、状态按角色取尺寸，不全局缩字号。设备仍居于底栏正中；保留浮窗和原按钮。249px 下主轴分布换到九宫格下一行，实测分布区由 52px 扩到 171px；九宫格保持 112×112px，分布按钮排成规整的两列，仍可点击，字号不缩；去掉无效的重复 ID 及相冲突的旧样式定义。普通宽度仍并排。

[改前 DOM 几何](before/metrics.json) · [改后 DOM 几何](after/metrics.json) · [截图脚本](capture.cjs) · [扩展场景脚本](extra.cjs)。嵌套蒙版图由既有 `tests/e2e-v3-masks.mjs` 的真实操作链生成。浏览器断言检查完整名称、页面键盘焦点、隐藏/锁定、资源收藏列命中、主轴 computed 栅格与实际字宽、路径原生键盘激活、底栏中心。并保留 E2–E4 断言。此矩阵不代替全部母版与交互状态的逐项人工签收；旧 S1 辅助脚本按指令留 E7/E8。
