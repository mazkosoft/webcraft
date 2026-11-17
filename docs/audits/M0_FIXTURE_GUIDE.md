# M0｜固定演示工程与 GUI 验收操作手册

> 对应 TASK-M0-02 / TASK-M0-03 / TASK-M0-04。所有演示网站是测试输入，不是 Webcraft 生成的项目，也不能据此宣称导入或编辑功能验收通过。

## 1. 输入工程

| 编号 | 目录 | 内容 | 用途 |
|---|---|---|---|
| A | `tests/fixtures/m0/site-a/` | 单文件基本个人主页，空白编辑区 | 验证快速从零开始与基础文本/框操作 |
| B | `tests/fixtures/m0/site-b/` | 三个 HTML 页面、公共外观的导航/页头/页脚、窗口、侧栏、自适应 CSS、两张 SVG | 验证多页、资源、布局变化、静态导出与再打开 |
| C | `tests/fixtures/m0/site-c/` | 外部 CSS 与独立 JavaScript 点击行为 | 验证“外部改动无法保证无损回读”的安全兼容边界 |

**重要**：B 的三个页面重复了外观相似的导航 HTML，但并未建立 Webcraft 原生关联组件关系。它只用于检测共享组件功能实现前后的差异，不是主组件已实现的证据。

## 2. 基础命令（在仓库根目录）

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run dev
# 在另外一个终端（默认端口 4173）
node tests/m0-browser-probe.mjs
# 如本地服务监听了其他端口
$env:WEBCRAFT_TEST_URL = 'http://127.0.0.1:43117'
node tests/m0-browser-probe.mjs
```

浏览器诊断需要本机 Chrome。缺少 Chrome 可以设置 `WEBCRAFT_CHROME` 为可用 Chromium 的完整路径。运行产物默认位于 `test-results/m0-baseline/`，不会提交至 Git。真实基线截图副本在本目录，可通过 PR 查看。

## 3. 无须懂 HTML 的手工操作场景

### GUI-A｜从空白开始
1. 打开 Webcraft，并记录是否首先显示项目首页，还是直接进入画布。
2. 创建一个空白个人网站，加入一个框、标题和图片；用鼠标和属性栏分别调整尺寸。
3. 观察框的边界、图层树、右侧属性和撤销行为。
4. 保存工程、关闭、重开，并记录前后尺寸与对象关系。

### GUI-B｜导入并重构三页站
1. 导入 `site-b` 文件夹，确认首页、关于页、作品页都可访问，资源图不丢失。
2. 选中导航栏或窗口，再尝试更改局部外观、框尺寸及手机预览。
3. 记录是否支持一处修改多页联动；若无，不以普通复制代替。
4. 导出 HTML/CSS 站点与可编辑项目，重新打开后再次尝试修改，并记录差异。

### GUI-C｜外部改动边界
1. 使用浏览器打开 `site-c/index.html`，确认按钮会更新计数。
2. 将整个 `site-c` 导入编辑器，确认外部脚本会被隔离或按可信模式受控处理。
3. 保存/导出后与原文件对照。如果有不支持的脚本，必须明确提示，而不是默默声称 100% 还原。

## 4. 本轮已得到的浏览器事实

通过 `tests/m0-browser-probe.mjs` 的 Chrome DevTools Protocol 启动诊断（非 Playwright）：
- 编辑器工作区的 DOM 成功建立（`#app` 有 4 个子元素，`#app.hidden=true`）。
- `dialog.source-full` 已打开；说明默认直接进入 HTML 编辑界面。
- A / B / C 均可独立渲染且页面 `<main>` 存在。
- B 两张 SVG 图片均加载成功（`brokenImages=0`）。
- 画布 iframe 触发同源沙箱组合警告，需要安全专项审查。
- 仅实现了浏览器启动和页面渲染检查，**尚未在本轮自动执行全部 GUI-A/B/C 的逐步编辑与导出**。

## 5. 本轮快照

- [编辑器启动截图](m0-editor-startup.png)
- [三页样例首页截图](m0-fixture-b.png)

注意：历史独立测试套件中已有 Playwright e2e 文件；此次 Node 环境缺少 Playwright 包，不能把那些脚本的存在当作已经运行。
