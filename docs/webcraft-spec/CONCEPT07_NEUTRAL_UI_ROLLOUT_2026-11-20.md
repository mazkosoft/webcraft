# Webcraft Concept 07 — 正式版中性 UI 一致性修复

日期：2026-11-20
工程：`M:\git clone\webcraft`（当前未提交的 Concept 07 UI 迭代；M7 功能基线已在 `725f70e` 提交）

## 本轮目标

- 将已经选定的 Concept 07 黑灰白视觉规范真正落实到正式 Webcraft，而不是继续堆叠高优先级覆盖。
- 保留原版 `src/icons.js` 小图标，保留工具、图层、停靠面板、属性、响应式、SVG、导入和发布逻辑。
- 只统一软件工作台的视觉状态，**不修改用户所设计网页的源内容和颜色**。

## 已修改

1. `src/theme.css` 作为全局唯一中性主题变量来源：工作区、面板、控件、悬停、焦点、选中全部使用黑灰白。
2. 从 `src/concept07-ui.css` 删除重复的 `:root` 主题变量定义，保留 Concept 07 主页与工作区的组件样式。
3. 直接清理 12 份 UI 样式表里共 459 处偏冷蓝、蓝绿或青灰色硬编码，包括 `design-workflow.css`、`css-artboard.css`、`workspace-layout.css`、`desktop-ui.css`、`desktop-workflow.css`、`workbench-ui.css`、`studio-shell.css`、迁移界面等。
4. 保存按钮、HTML 导入确认按钮、颜色面板确认按钮改为共用 `--ui-selected`、`--ui-selected-border` 等变量；错误提示、暖色警告及颜色工具中的实际色彩示例予以保留。
5. 编辑器顶部操作栏和右侧属性分类统一高度、间距、字号、焦点反馈；原版工具位置、图标、事件不变。
6. 底部画布工具栏桌面默认单行，设备切换强制横排；窄屏以设备/尺寸/适应为首行、辅助设置/快速插入/缩放为第二行，并保留尺寸设置的横向滚动可达性。
7. 更新原 `tests/ui-theme-041.test.mjs` 的旧蓝灰色硬编码断言；新增 `tests/concept07-neutral-ui.test.mjs` 防止后续再次引入蓝绿色。

## 验证

- `node scripts/build.mjs`：构建通过（140 个 JavaScript 模块语法校验）。
- `node --test --test-concurrency=1 tests\*.test.mjs`：481 项全部通过，0 失败。
- Chromium GUI 完整回归：见 `test-results/concept07-neutral-final2-chrome-20261120.log`。
- Chrome / Edge 的 M7 窄屏键盘、弹窗、抽屉验证均通过，390px 工作区没有跨屏溢出；已截图核对桌面和窄屏底部工具栏。
- 原版 `src/icons.js` 无修改；没有触及 Webcraft 的文档存储格式、源码编辑逻辑和静态网站发布代码。

## 需要注意

- 现有项目缩略图仍是主页的占位封面，不是真实 HTML 截图；本轮不扩张成项目管理功能开发。
- 高级 CSS/布局/渐变编辑过程中，真实色彩预览与警告色保留原来语义，不应一律转成灰度。
- 390px 宽度下画布尺寸栏会横向滚动以保持所有控制可访问；这不等同于完整触屏 UX 人工验收。
- 仍需真人在不同显示缩放、Firefox、屏幕阅读器下检查排版与操作连续性。

## 回退、Git 与运行

- 本轮编辑前已备份上述 12 份 CSS 文件：`M:\git clone\webcraft-ux-rollback-concept07-neutral-20261120`。
- M7 基线 `725f70e` 不受影响；本轮 Concept 07 的源文件修改**未执行 Git commit、push 或部署**。
- 本机预览地址：`http://127.0.0.1:48178/`（仅在 Windows 本机服务运行期间可用）。
- 回退时请做逐文件增量修复，不要使用 `git reset --hard` 或覆盖掉后续新改动。
