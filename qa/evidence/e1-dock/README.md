# E1 · Windows M6 工作区标签复核

**待总负责人验收**。基线 `b3b4e12a76c60a70f9d6b1440f6566e6b636469a` 实际 Windows Chrome 与 Edge 都是 71/72。整表日志显示“交互”按钮外层 `SECTION.dock-panel.is-tab-inactive.is-tabbed` 的 `display:none`，该按钮及纵向导航自身未隐藏。错误是验收直接点进了当前未展开的标签内容；日志没有记录当时活动标签的具体名称。

在 Linux Chromium 中用现有「窗口 → 响应式检查」让另一个合法标签处于活动状态，复现同样的面板不可点击条件。然后以正常鼠标选择「属性 → 交互」，原生交互面板打开。测试保留旧 hover/focus/pressed、点击菜单切换和可移植 ZIP 检查，新增备选标签与「属性」可见、可点的断言。未改产品代码、布局或设计稿，不以撇开窗口状态的脚本点击绕过断言。

| 同一页、同一按钮、同一窗口 | 真实运行截图 |
| --- | --- |
| 响应式检查活动，隐藏属性内容 | [01](01-responsive-active.webp) |
| 鼠标点「属性 → 交互」，打开「状态操作」 | [02](02-interaction-open.webp) |

图片来自现有 CDP 验收脚本，实际 viewport 见原图，未重画，只转换 WebP。原[失败日志](https://github.com/mazkosoft/webcraft/actions/runs/46589555961/job/142443732906)和[截图包](https://github.com/mazkosoft/webcraft/actions/runs/46589555961/artifacts/15459755954)。候选的同 SHA Windows 全表仍需复验，不把 Linux 结果当作 Windows 或视觉签字。
