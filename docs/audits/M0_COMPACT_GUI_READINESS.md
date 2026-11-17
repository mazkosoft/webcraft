# Webcraft M0 — 窄窗口 GUI 可操作性与验收脚本可信度

- 日期：2026-11-17
- 基线：`test/m0-preview-endurance-20261117`，远程提交 `8380fa3`
- 工作分支：`test/m0-compact-ux-20261117`
- 用户要求的 M0 浏览器范围：Chrome、Edge；Zen/Firefox 不作为阻塞项
- 本轮改动范围：**仅修订端到端自动化验收脚本**，不修改生产代码或工程格式

## 目的和已解决的自动化误报

原 `tests/m0-acceptance-browser.mjs` 的“点击 FIX-A h1”检查把 iframe 内部 DOM 坐标直接加到外层 iframe 的物理位置上，没有考虑画布按比例缩小。例如 800px 左右的窗口中，iframe 内 `h1` 是 1440 CSS 宽度上下文里的坐标，外层预览实际只有 17% 左右的显示比例。因此在 1024px 窗口首次得到 **17/18**（标题点击后属性栏未打开）。

更严重的是旧脚本曾把单独的父容器 `editable-area` 的选中误视为“标题点击成功”，因为原断言只要求属性栏可见，不核对具体文字和对象。现在通过 iframe 的真实 `innerWidth/innerHeight` 与 iframe 在主页面的 `getBoundingClientRect()` 做坐标投影，点击后明确要求 `#source-text` 启用，并含有 FIX-A 目标标题“我的个人主页”。否则判定失败。

原“多选属性栏同步”测试用 `window.parent.postMessage(...)` 人为构造 `source-selection` 消息，不更新 iframe 内真实选择状态，可能与编辑器随后发来的真实 `source-select` 消息竞争，导致看起来出现“先是 2 个对象，马上变成 h1”的虚假失败。现改为操作**真实图层树**：通过图层按钮选中 h1、发送实际浏览器 Escape 取消、再次选择 h1、使用原生 CDP 带 Ctrl 修饰键的鼠标点击段落图层，验证双选状态以及单对象属性区隐藏。

同时新增两个可选测试参数，保留与以往脚本的默认兼容：
- `WEBCRAFT_VIEWPORT='800,650'` 控制独立 Chromium 测试窗口，默认仍为 1440,900。
- `WEBCRAFT_TEST_OUTPUT_DIR='test-results/m0-acceptance-800'` 将不同尺寸的截图和 JSON 结果隔离，默认仍为 `test-results/m0-acceptance`。

## 全链路结果

| 验证环境 | 项目首页、创建/导入、真实 h1 点击、多选、修改/撤销、保存、备份/导出、多页 | 有效 h1 高度 |
| --- | --- | ---: |
| Chrome 1440×900 | **18/18 PASS** | 19.3px |
| Chrome 1024×768 | **18/18 PASS** | 7.5px |
| Chrome 800×650 | **18/18 PASS** | 7.1px |
| Edge 800×650 | **18/18 PASS** | 7.0px |

所有截图都通过独立无头 Chrome/Edge 的 CDP `Page.captureScreenshot` 取得；不是从用户日常桌面截图。相关测试输出保存在**本地忽略目录**：
- `test-results/m0-acceptance-800/04-import-a.png`
- `test-results/m0-acceptance-800/05-selected.png`
- `test-results/m0-acceptance-800/06-real-layer-multi.png`
- `test-results/m0-acceptance-edge800/06-real-layer-multi.png`
- `test-results/m0-acceptance-1440/05-selected.png`
- 各目录 `interactive-report.json` 记录实际选中对象、缩放比、有效点击面积与测试结果。

Node 全部单元/契约测试 **223/223 PASS**；`node scripts/build.mjs` **PASS**。

## UI 观察与待改进风险

**M0-UX-RISK-COMPACT-01：小窗口下网页文字几乎无法直接用鼠标精确点选（功能正常，体验风险）。**

在 Chrome 800×650 下，视觉预览缩放约 0.174，FIX-A 的 `h1` 物理高度仅约 7.1px（Edge 约 7.0px）；1024×768 下约 7.5px。虽然 CDP 精准点击测试能命中该标题，真实使用者不容易准确点选，尤其在工具和图层树分占两侧时。

建议后续 UI/交互阶段考虑：
- 明确的“放大到选中对象”命令或可发现的快速放大入口；
- 允许从图层树快速定位并自动放大目标；
- 不要仅依靠 7px 高的页面文字区域完成选择；
- 右侧属性面板在 800px 下多个分类标签横向滚动，可考虑更明显的溢出提示。

以上是**截图与几何数据支持的可用性风险**，不是“当前功能无法使用”的生产缺陷。本轮不在 M0 基线中无依据地整体重做 UI。

## 验收边界

- 自动化使用浏览器原生输入事件，但脚本知道控件的确切位置，**不能替代真实设计师不经提示独立完成五任务**。
- `docs/audits/M0_HUMAN_UX_CHECKLIST.md` 中任务 1–5 依然 **NOT_RUN**；未产生全程人类操作录屏，不能宣称人工签收通过。
- 本机查询 `GetDpiForSystem()` 为 **96 DPI / 100%**；物理 Windows 125% 显示缩放仍 **NOT_RUN**。此前的 CDP 模拟设备缩放不是同一件事。
- `main` 保持不变，Draft PR 评审后才决定合并；M1 仍未启动。

## 复现

从工程目录 `M:\git clone\webcraft`，启动新版本本地服务：

```powershell
$env:PORT='43159'
node scripts/server.mjs
```

另一窗口分别运行：

```powershell
$env:WEBCRAFT_TEST_URL='http://127.0.0.1:43159'
$env:WEBCRAFT_VIEWPORT='800,650'
$env:WEBCRAFT_TEST_OUTPUT_DIR='test-results/m0-acceptance-800'
node tests/m0-acceptance-browser.mjs

$env:WEBCRAFT_CHROME='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$env:WEBCRAFT_TEST_OUTPUT_DIR='test-results/m0-acceptance-edge800'
node tests/m0-acceptance-browser.mjs
```

切回 Chrome 且设 `WEBCRAFT_VIEWPORT='1024,768'` / `'1440,900'` 即可验证另外两组。
