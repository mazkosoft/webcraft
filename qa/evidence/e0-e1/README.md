# Issue #38 · E0 视觉基线 / E1 变换字段复核

状态：**待总负责人验收**。基线是 `cc4de9c6e2527adecf053c439aa4f8bb5d831ae1`；修改后是包含本报告的提交。以 `spec-v3/06_决策追踪.md`、V3 UI / 交互规范及[提案 08 确认图 01](../../../spec-v3/visual/approved/01_网页设计主界面.png)为准。本报告列的是差异和运行证据，不是新的视觉标准。

需求定位：UI-01（工作台与设备控制）、UI-02（停靠与浮动）、UI-03（属性与视觉控件）、UI-07（层级和状态），E-04（验收证据）。

## 复现步骤和截图

1. 在两个工作目录分别启动基线 / 候选 Webcraft，使用独立的浏览器上下文。
2. 导入本目录的合成 ART STUDIO 文件夹，打开 `index.html`，通过图层点选同一张「作品卡片」`#card`。不打开母版，不人为删减生产 UI。原稿示例的导航、母版标签和精确卡片素材并非此测试工程数据；它们不应当被当成像素或功能缺口。
3. 截取同一个默认工作台。1280 下另从「窗口」打开独立变换面板，再用停靠菜单浮动并以真实鼠标缩窄。所有图是浏览器直出位图，存档版本只转成原尺寸 WebP。

| 状态 | 修改前（E1 基线） | 修改后（E1 修正） |
|---|---|---|
| 1280 × 720 | [原尺寸](baseline/1280-docked.webp) | [原尺寸](current/1280-docked.webp) |
| 1440 × 900 | [原尺寸](baseline/1440-docked.webp) | [原尺寸](current/1440-docked.webp) |
| 1920 × 1080 | [原尺寸](baseline/1920-docked.webp) | [原尺寸](current/1920-docked.webp) |
| 1280，缩窄右停靠 | [原尺寸](baseline/1280-narrow-docked.webp) | [原尺寸](current/1280-narrow-docked.webp) |
| 1280，独立右停靠 | [原尺寸](baseline/1280-independent.webp) | [原尺寸](current/1280-independent.webp) |
| 1280，浮动 | [原尺寸](baseline/1280-floating.webp) | [原尺寸](current/1280-floating.webp) |
| 1280，缩窄浮窗 | [原尺寸](baseline/1280-narrow-float.webp) | [原尺寸](current/1280-narrow-float.webp) |

可复跑：已安装 QA 依赖 Playwright + Chromium 时，先启动 Webcraft，再用 `WC_URL=http://127.0.0.1:4173 WC_OUT=/tmp/wc-e0 node qa/evidence/e0-e1/capture.cjs`，预先创建输出目录。如 Playwright 在项目外，设置 `STUDIO_PLAYWRIGHT` 为其模块路径。

浏览器：Linux 无头 Chromium 151.0.7922.34，浏览器 100%，DPR 1，CSS 视口与图片像素一一对应。应用画布保持同一个 1440 × 900 设备，以适应窗口缩放，分别为 40%、51%、84%；实际缩放不等于系统缩放。布局声明字体为 Segoe UI / Microsoft YaHei UI / system-ui；本轮 CDP 检查右侧中文标签实际使用 Noto Sans CJK SC，不等于 Windows 字体。见 [前](baseline/metrics.json) 与 [后](current/metrics.json) 的原始几何数据。

## 差异和修改范围

| 对照点 | 观察与结论 |
|---|---|
| §09 标注 6，变换 | 基线定义了三轨但实体尺寸字段从未挂载单位节点。修正后 W/H/X/Y 的单位可见；W 仍为 28px 命中高、13px 数值、18px 行高，12px 字段标签与单位同排。1440 停靠 W 的标签、输入、单位各自独立，三者没有裁叠；输入轨宽 70.3→56.8px（留出单位），仍可正常输入。常驻、独立停靠及浮动复用原组件。 |
| §09 标注 6，外观 | 实作在变换标题前还有选区信息及操作，变换下也有额外交互；1440 右栏可视底边约 y=865，额外外观内容约 y=887 起。确认稿上方直接给出主要视觉控制，余下功能后置。当前 E2 的关键应是让渐变、四角和常用外观在同一可视区形成明确层级，而不是重命名面板或把所有文字变成一个字号。此轮没有动外观。 |
| §09 标注 3、4，左栏 | 页面与图层确实分组，但测试场景初始展开的标识及多层缩进比确认稿更密；同类行应使用一致对齐规律。这个结论仅对应当前图层状态，不用页数或项目名称充当偏差。留 E5。 |
| §09 标注 1、2、7，外壳 | 浏览器截图确认三区和参考工作区语义仍在。项目导入名与参考不同属场景差异。1440 窗口画布区中心约 x=704，设备组不是单独使用数值框中心；既有 CDP 对整组中心、相邻控件无重叠及状态栏不溢出的验收仍通过（不能据此验整个工作台外观）。 |
| 焦点、窄窗与未覆盖状态 | 真实拖动右侧分割线后，右栏约 249px、变换内容 181px，锚点相对第一行从 0px 下移 60px，无标签和单位相撞；也核对了实际收窄至 250px 内容区的独立浮窗。未用 CSS 注入假宽度。交互、键盘定位有现有自动化点验，但本轮并未签署 Windows 字体、无选区/混合值或整体审美。 |

实际代码：`src/dom-workspace.js` 初始化在变换片段临时离开属性 DOM 的时候也挂载原定义的 px / ° / × 单位；不改编辑命令、滚动、导出、选择、数据和停靠组件。原 `tests/e2e-v3-ux-integration.mjs` 的独立窗口三轨断言不变。仅在现有 `tests/blank-canvas-ui.mjs` Windows 全表入口增加 1280 冷启动的真实选择及三轨对齐截图验证，未删除、跳过任何原断言。

## 验证

- E1 基线 [开发 CI](https://github.com/mazkosoft/webcraft/actions/runs/46588027669)：构建及单元 605/605。不同提交的通过结果不混用。
- 候选本地构建通过，检查 170 个 JS 模块。
- 原专项 `v3-ux-integration` 改前报 `unit.getBoundingClientRect` 读 null，证实前端真实未挂单位，不是调低断言。修改后完整 `v3-ux-integration`、`approved-workbench`、`guided-site-coach` 通过，原 HTML 保持能力，以及引导备份与真实离线导出、交互通过。
- 再跑原 CDP 回归用例 `M3 FIX-B responsive`、`M6 AT-11 AT-20`、`V3 workspace switching keeps…`（含新增 1280 断言）得到 3/3。运行器是真实 Linux Chromium，并非两款 Windows 浏览器或整表。
- 原 D75 [Windows 全表](https://github.com/mazkosoft/webcraft/actions/runs/46585509784) Chrome 71/72、Edge 70/72：两端 M6 `Not visible or covered: [data-category="interaction"]`，坐标 0,0；Edge M3 `Imported Grid cannot be selected`。隔离现有候选在 Linux 未复现，不推断问题已消失。含本轮两处改动的同一 SHA Windows 完整表与 Linux CI 必须各自读终态。
- 下一项先检查同 SHA 的 Windows 回归日志和图；如仍出现失败，定位完整套件的状态交接和可见性，再推进 E2 已批准的外观顺序。生产不部署、不合并主分支、不自行签视觉。
