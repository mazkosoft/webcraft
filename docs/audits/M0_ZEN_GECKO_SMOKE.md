# M0 Zen / Gecko 首轮自动化兼容性验收

- 日期：2026-11-17
- Webcraft 基线：`fix/m0-keyboard-splitters-20261117`，`9827150`
- 本轮分支：`test/m0-zen-gecko-20261117`
- 浏览器：`M:\zen\zen.exe`，Zen 1.24.1b / Gecko 159（Marionette 会话能力字段中的 userAgent）
- 系统：Windows 10/11 环境，由 Zen WebDriver capabilities 确认 platformName=windows
- 模式：Zen **headless**，隔离配置目录，不使用日常登录中的个人 Zen 配置

## 技术验证

已直接连接 Zen 自带的 Marionette 远程控制接口，协议握手返回 `applicationType=gecko`、`marionetteProtocol=3`，无需安装 Chrome DevTools 驱动或 Geckodriver。脚本 `tests/m0-zen-gecko.mjs` 使用 Node 标准 `node:net` 实现长度前缀协议，直接发出 `WebDriver:NewSession`、`Navigate`、`ExecuteScript`、`PerformActions` 等命令。

**当前通过 5/5 测试：**

1. 打开 Webcraft 项目首页，页面标题与新建按钮存在。
2. 新建空白项目，编辑器、预览 iframe、12 个工具和布局正常。
3. 点击矩形工具并通过 Gecko 原生 WebDriver pointer actions 在 iframe 区域拖动。图层数量至少 1，选中对象名称为“形状”。
4. 从“窗口”菜单隐藏属性检查器，核实右侧栏宽度归零；再重新显示，宽度恢复且勾选状态同步。
5. 保存项目、关闭编辑器、通过首页继续编辑。确认先前的形状图层仍存在，工具条和属性栏也能恢复。

## 可重复执行：Windows PowerShell

在一个 PowerShell 窗口中启动隔离的 Zen Marionette（不触及日常浏览器配置）：

```powershell
$profile = Join-Path $env:TEMP 'webcraft-zen-marionette'
New-Item -ItemType Directory -Force -Path $profile | Out-Null
'user_pref("marionette.port", 29300);' | Set-Content (Join-Path $profile 'user.js') -Encoding ASCII
$env:MOZ_MARIONETTE = '1'
& 'M:\zen\zen.exe' --headless --no-remote --marionette --profile $profile
```

另一个窗口启动 Webcraft 本地服务器：

```powershell
Set-Location 'M:\git clone\webcraft'
$env:PORT = '43155'
node scripts/server.mjs
```

第三个窗口执行 Gecko 真实浏览器测试：

```powershell
Set-Location 'M:\git clone\webcraft'
$env:WEBCRAFT_TEST_URL = 'http://127.0.0.1:43155'
$env:WEBCRAFT_ZEN_PORT = '29300'
node tests/m0-zen-gecko.mjs
```

测试会新建/关闭 Marionette 会话，并以非零退出码报告失败。它要求由上面的隔离配置启动 Zen 且相应服务器可访问，不能直接将 Zen 路径赋给 Chromium CDP 测试的 `WEBCRAFT_CHROME` 变量。

## 尚未完成

本轮仅是 Gecko 首轮 smoke + 原生绘图 + 状态持久化检查，**不等于 Gecko 完整 30 项面板专项、18 项导入编辑、真实 GUI 人工录屏验收**。导入 FIX-A/B/C、撤销重做、全对象属性、全部浮动停靠、原生键盘分隔线、下载静态 ZIP、系统 DPI=125%、Firefox 官方版尚未在 Zen 自动化中验证。Firefox 官方版本和 Zen 并非完全相同，不能自动等价。

本轮未确认生产缺陷；无生产代码修改，不合并 main，不启动 M1。
