# UX28 稳定基线与完整工作台验收（2026-11-30）
UX27 `953663a` Actions [46441195441](https://github.com/mazkosoft/webcraft/actions/runs/46441195441) 全绿：169 个生产 JS 模块检查、583/583 单测、Chrome 7/7 专项。direct-appearance 完整通过创建/撤销/离线静态导出、局部透明度/圆角/填充/画布渐变、共享尺寸与透明度、撤销、返回实例以及另选对象清除目标。引导式布局比例/间距及保存重开通过。第一阶段专项门禁关闭。
UX28 新增独立 Windows 工作台全量 Chrome/Edge CI：仅首次工作流文件提交触发，之后可手动运行，不被常规定向 CI 并发取消。全量结果尚未取得；不等于人工试用、真实 Windows 本机或发布验收。下一阶段基于实际完整任务失败点优化 CSS 可视化，不增加冗余面板。
本地可通过独立 worktree 验收稳定基线 `953663afcb5d91b1caf55ebb7f70bb9716c5b7ca`；勿覆盖已有工作区。仍有限制见下文。

# UX27 共享样式入口路由（2026-11-30）
UX26 run 46439938950：单元与构建通过，Chrome 6/7；失败诊断明确为 category=appearance、transform open=true 但 category-excluded、scope=rule、part=after。根因是 chooseFromLibrary 在 renderShared 后调用 inspectLibraryRule，按背景声明重新切换到外观分类。UX27 对直接共享伪元素规则保留统一属性分类并展开变换/效果；测试明确选择 .card::after，继续保留共享尺寸、透明度、撤销、返回局部与选择隔离断言。等待 CI。

# UX26 共享装饰属性连续性（2026-11-30）
UX25 run 46439223821：构建与单元通过，Chrome 6/7；工具组切换已通过，失败推进到共享装饰变换控件不可见。UX26 在进入新的共享伪元素规则时恢复统一属性分类、展开变换模块；返回时保留原分类恢复机制。新增控件可见性诊断及共享 opacity 可达性断言。等待本提交的实际 CI。

# UX25 验收与收尾交接（2026-11-30）
基线 UX24 `3d22015`，Actions 46438342973：583/583 单测通过，构建通过；Chrome 6/7 专项通过。引导式布局（比例、间距、保存重开、移动端）、静态装饰导出、创建/撤销、装饰颜色与渐变已走过此前失败步骤。唯一失败 direct-appearance：测试直接点击已迁入选择工具组弹出菜单的隐藏 cursor 按钮，而非可见主工具按钮。UX25 改用真实工具组入口，保留切换后对象及样式隔离的断言；新提交验收尚待 CI。
## 收尾门禁
1. 本次定向 Chrome 7/7 通过；不能以单测通过代替交互验收。
2. 完整 GUI 回归 Chrome/Edge，并检查本地 Windows 真实运行。
3. 用真实三页网站测试从空白创作和复杂 HTML 导入：布局、共享样式、装饰、响应式、交互、历史、保存与离线导出。
4. 根据任务失败点优化 CSS 视觉编辑与工具可达性，不以新增按钮代替工作流。
5. 任意嵌套装饰、动态渐变/断点覆盖的纯静态导出及未定位容器仍有限制；不得宣称全部 CSS 已可视化。Firefox、屏幕阅读器、人工试用、授权审核未完成。部署需另行授权。
## 本地验收（保留原工作区）
在已有仓库执行 git fetch origin dev/chatgpt；git worktree add --detach "M:\\Webcraft-Review-UX25" origin/dev/chatgpt；进入新目录，PowerShell 设置 $env:PORT='48190'，运行 npm start，浏览器打开 http://127.0.0.1:48190。先备份真实项目。
