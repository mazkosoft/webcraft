# Webcraft M0 — Chrome / Edge 预览连续切页与会话释放耐久性回归

- 日期：2026-11-17
- 基线：`fix/m0-preview-session-replace-20261117`，提交 `449305d`
- 本轮分支：`test/m0-preview-endurance-20261117`
- 浏览器验收范围：Chrome、Edge（用户已同意 Zen/Firefox 不作为 M0 阻塞）
- 本轮**只扩展自动化测试**，未修改生产代码、网站对象格式、保存格式及 M1 模型

## 目的

此前预览工作台在运行较久的服务下曾出现一次 `about.html` 已选择但 iframe 仍呈现首页的超时。上一轮修复了 8/8 会话满载时无法创建替代预览的确定性缺陷。为了调查是否仍有**连续刷新导致旧预览服务未释放**的问题，本轮将多页切换、 iframe 实际内容和旧监听端口关闭组成单一可重复执行的端到端验收。

## 新增浏览器测试

在 `tests/m0-acceptance-browser.mjs` 中增加可选开关：

- `WEBCRAFT_PREVIEW_ENDURANCE=1` 启用耐久性流程（在 FIX-B 多页面成功导入后执行）。
- `WEBCRAFT_PREVIEW_ENDURANCE_COUNT=18` 控制循环次数，允许 1–80；默认 18。
- 可同时启用上一轮 `WEBCRAFT_PREVIEW_CAPACITY_STRESS=1`，以便在确认 8/8 会话满载能够换页后，再进行连续切换。

每次在真实浏览器里触发 `#source-entry` 的 `change` 事件，在 `index.html → about.html → works.html` 间轮换，并断言：

1. 页面下拉框已切到目标页面且恢复可用（预览请求完成）。
2. `#source-frame.src` 指向目标页面，且与上一轮不同（创建替代预览）。
3. 真实 iframe DOM 的 `h1` 内容符合所选页面，避免只检查 URL 而漏掉旧页面仍然显示。
4. 上一轮的预览 HTTP 端口已停止接受新请求，防止关闭工作台后留下会话服务。
5. 循环结束后再次向真实 `/api/source-project` 创建占位预览：恰好能增加 **7 个**，第 8 个新增请求返回 400。加上当前工作台的 1 个，仍保持 8 会话限制；这确认连续切换未占满容量。
6. 无论测试成功或失败，均在 `finally` 中 DELETE 所有创建的占位会话。

测试使用 Node 自带 `fetch`、`AbortSignal.timeout` 与已经存在的 CDP 驱动，没有引入依赖或通过特权浏览器 API 修改系统配置。

## 实测结果

| 环境 | 页面切换次数 | 已释放旧预览 | 余量 | 浏览器流程 |
| --- | ---: | ---: | ---: | --- |
| Chrome（正常循环） | 18 | 18 | 7 | 20/20 PASS |
| Edge（正常循环） | 18 | 18 | 7 | 20/20 PASS |
| Chrome（延长循环） | 36 | 36 | 7 | 20/20 PASS |

测试结果记录在本地 `test-results/m0-acceptance/interactive-report.json`。最后一次 Chrome 延长验收实际返回 `switches=36`、`oldPreviewsClosed=36`、`freeSlots=7`。

单元与契约测试：`223/223 PASS`；工程构建：`PASS`；独立服务端 8 会话替换测试：`PASS`。本轮没有新增生产代码缺陷修复。

## 复现方法

从项目目录 `M:\git clone\webcraft` 在一个新 PowerShell 窗口启动**新实例**（不要复用修改服务端代码前启动的旧进程）：

```powershell
$env:PORT='43158'
node scripts/server.mjs
```

另一个 PowerShell 窗口：

```powershell
$env:WEBCRAFT_TEST_URL='http://127.0.0.1:43158'
$env:WEBCRAFT_PREVIEW_CAPACITY_STRESS='1'
$env:WEBCRAFT_PREVIEW_ENDURANCE='1'
$env:WEBCRAFT_PREVIEW_ENDURANCE_COUNT='18'
node tests/m0-acceptance-browser.mjs

$env:WEBCRAFT_CHROME='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
node tests/m0-acceptance-browser.mjs
```

可将循环次数调整为 36 或 60；不设置 `WEBCRAFT_PREVIEW_ENDURANCE` 时，原有 Chrome/Edge 19 项（如果已启用 capacity stress）或 18 项普通验收保持不变。

## 服务端进程与旧实例注意

`scripts/server.mjs` 在 Node 进程启动时导入 `scripts/source-server.mjs`；但编辑器静态 `src/*.js` 文件可以被正在运行的服务重新读取。因此 **更新 `scripts/source-server.mjs` 后，必须重新启动 Node 服务**，否则可能出现“前端使用新代码，后端却仍是内存中的旧模块”的版本混用。本轮服务 `43158` 在最新分支创建后才启动。

该现象可能解释此前旧服务 `43155` 的不一致，但**没有取得当时的服务端请求日志证明相同根因**，不可将所有旧服务偶发切页问题标记为已根治。

## 仍需完成

- M0 五项独立真实设计师 GUI 使用性测试和连续屏幕录制仍待执行，不能以程序自动化替代。
- 物理 Windows 125% DPI 未验收（现有模拟设备比例及紧凑视口回归已经通过）。
- `main` 不修改；保持 Draft PR；M0 未最终签收，M1 未启动。
