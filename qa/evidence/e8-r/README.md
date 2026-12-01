# Webcraft E8-R · 可复验候选证据

[任务单原文](https://github.com/mazkosoft/webcraft/issues/38#issuecomment-7314192902)；基线 cafbf389633e6c5cbd20fadab0940455514352c1，改后为包含本目录的候选提交。E0–E7 已验收的界面结构、工作区和引导不动。**本报告是工程证据，不是视觉或发布签字。** 不冻结、不部署、不合并 main。

## 实际复现与本轮收口

| 实际入口 | 改前 | 改后 |
| --- | --- | --- |
| 快速插入正文 → 画布双击 → 正常输入 | [失败日志](logs/text-red.log)、[截图](before/text-first-input.webp)：带文字补丁的正文触发 DOM observer，旧 patch 立即写回，Ctrl+Enter 时已没有草稿 | 只保护当前 edit target 的文字同步。明确提交、点击离开、取消、撤销/重做、保存/重开/静态输出；先复原原始文本节点建立历史基线；组合输入不提前提交。导入含内联元素的结构不被压平成纯文本。[输入](after/text-first-input.webp) · [重开](after/text-reopened.webp) · [真实回归](../../../tests/e2e-e8r-text.mjs) |
| 动作切换显示，目标有行内 display important | [失败日志](logs/visibility-red5.log)、[截图](before/preview-block.webp)：hidden 已设置，但作者声明赢得级联 | 原选择器已能隐藏时不改样式；目标仍绘制才暂时覆盖该目标 display。恢复原 display 值、优先级与原 style 文本；窗口缩放重新采用当前断点；未删除全局作者规则。已测作者字段与从可视控件生成的 Flex/Grid、自然显示/块、响应式及离线静态行为。[预览](after/preview-block.webp) · [离线](after/offline-block.webp) · [回归](../../../tests/e2e-e8r-visibility.mjs) |
| 新建带共享导航的关联页面 | [旧来访](before/visit-1440.webp) · [命中日志](nav-before.log)：3 个链接中心均点到覆盖在上面的正文。共享新页没有使用已有普通流入口，生成绝对导航 | 新页使用与手动插入导航相同的 flow-start。只改变通过此途径新建的导航实例；不会默默批量改写旧站自定义定位。核对点击命中、键盘 Tab/Enter、各页位置与局部高度，不只检查 DOM 是否存在。 |
| 用现有视觉布局字段调整图片 | 点到图片能回文档流，却不能在布局的精确尺寸里改宽度，容器保护同时屏蔽了图片尺寸 | 只给图片启用现有精确尺寸与同一作用范围；保持子项网格、对齐、排列等禁用。用 100% / 最大 850px / 高度自适应制作三页插图；自动回归确认 65% 可保存导出。[精确尺寸](after/image-dimensions.webp) · [手机宽度](after/image-mobile.webp)。 |

## NIGHT INDEX：按正常入口重走创作

从同一 NIGHT INDEX 概念、原始图资产和原有三页结构重新走空白创作。上一阶段原项目证据未改写；旧流程没有留下可打开的工程备份，本轮实际 UI 新建并另存可独立验收版本。未预注入最终 DOM/工程、未手改静态 ZIP。首页使用原作品海报，档案与来访分别置入新的原始档案图和路线图，三页都有独立正文和两张内容卡。背景、字号、字重、行距、颜色、卡片、纵向/网格排列、间距、图片适配、圆角、投影、渐变均操作具名现有控件。按钮指定目标用图层选择，不输入选择器；文字直接画布双击编辑。两张卡片在每一页重复同一视觉结构，各自改正文。跨页导航用一个关联主件、共享更新配色和链接，档案页单独覆盖高度。普通命名控件的精确值（如 100%）不计作高级 CSS 属性名编辑；动作次数是经过日志登记的操作单位，并非逐击统计。未覆盖任意复杂 CSS、所有动效或真实用户首次独立创作，不是独立用户/审美签字。

- [258 条动作记录（254 可视化、0 高级 CSS、4 流程）](author/actions.json) · [脚本](author.cjs) · [静态网站 ZIP](author/NIGHT-INDEX-static.zip) · [可编辑工程 JSON（ZIP 内）](author/NIGHT-INDEX-editable-backup.zip)
- [编辑器首页](author/editor-0.webp) · [档案](author/editor-1.webp) · [来访](author/editor-2.webp)
- [离线指针命中、Tab/Enter、无横溢出与断点报告](offline/offline-report.json) · [三页测试脚本](offline.cjs)

| 页面 | 1440 | 768 | 390 |
| --- | --- | --- | --- |
| 首页 | [桌面](offline/index-1440.webp) | [平板](offline/index-768.webp) | [手机](offline/index-390.webp) |
| 档案 | [桌面](offline/archive-1440.webp) | [平板](offline/archive-768.webp) | [手机](offline/archive-390.webp) |
| 来访 | [桌面](offline/visit-1440.webp) | [平板](offline/visit-768.webp) | [手机](offline/visit-390.webp) |

## ART STUDIO、回归和候选包

真实导入原三页，在画布修改作品卡标题，同时复验原圆角 0→18；两项可撤销/重做/保存并重新打开。原有内联样式块逐页字节不变，独立文件模式读取正确。不是“任意 HTML、脚本都无损”的声明。

[导入原样](import/01-import-original.webp) · [改后](import/02-import-refined.webp) · [重开](import/03-import-saved-reopened.webp) · [离线](import/04-import-offline.webp) · [交互记录](import/actions.json) · [保真比较](import/offline-report.json) · [静态 ZIP](import/art-studio-edited-static.zip)。

[验收账本](../../V3_RELEASE_GATES.md) · [旧脚本 36 项实际状态](legacy-status.tsv) · [Windows 使用方法和三项手测](../../../README-review.md)。本机验证请解压到新目录并用独立浏览器资料/端口；不要覆盖原 Webcraft。Linux 构建与单测日志已保留，托管 Windows 和 Linux 正式同 SHA 运行见 Issue #38 交付回复。用户真实 Windows/实际输入法候选窗口及独立产品、视觉仍待本人验收。
