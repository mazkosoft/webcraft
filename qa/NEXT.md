# 当前任务：UX09 画布焦点和真实命中

UX08 Actions 46424946400：构建与单测通过，窗口专项（含 UX07 独立布局窗口、窗口菜单）通过，左栏回归通过；新增 UX04 集成链失败。轮廓切换前后画板位置 (336,256) 完全相同，随后 locator.click Other 时画板跳到 (992,721)，选区仍为 #card，alpha 未更新。

UX09 将 iframe 内编辑模式的 window.focus() 换成 preventScroll 的显式文档焦点，吸管入口亦使用 preventScroll。测试以已经可见的画布真实物理鼠标坐标点击，验证 iframe 内外命中、选区、画板位置和原始 alpha 断言，避免 locator 对 CSS transform iframe 的隐式 scrollIntoView 干扰。此举不能证明旧 locator 路径的偏移完全来自产品或自动化；需观察本次结果，另待人工复核、全 V05/V08 与基础属性窗口。不部署。
