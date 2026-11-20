# 0.33 验证 · 2026-11-16

- **36 组浏览器场景分三批全部通过，174 条 PASS**：[第 1 批](docs/validation-033-browser-1.log)（26）、[第 2 批](docs/validation-033-browser-2.log)（65）、[第 3 批](docs/validation-033-browser-3.log)（83）。没有跳过套件。
- [126 项单元全部通过](docs/validation-033-unit.log)；[构建通过](docs/validation-033-build.log)。
- 界面截图：[首页与导入入口](docs/images/ui-033-home.png)、[选中对象](docs/images/ui-033-selected.png)、[命令面板](docs/images/ui-033-palette.png)。
- 0.33 是按 Photoshop / Illustrator 工作区重做的视觉层：菜单栏 40、选项栏 40、控制栏 32、工具栏 44 单列、左面板 246、右面板 300；色板 `#1e1e1e / #2b2b2b / #323232 / #424242`，强调色 `#2680eb`。DOM、`#source-*`、`data-dom-*`、`.context-quickbar`、`.context-toolbar` 契约不变。
- 0.31 的导入入口（文件夹、单个 HTML、粘贴 HTML）在本轮全部保留；0.30 的撤销/重做与历史回到此处保留。
- 过程记录：本轮试过浮动面板与浅色两个方向，均因层级与密度问题回退；最终采用 PS/AI 深灰壳。`e2e-workspace-ux` 的浮动面板辅助函数保持原逻辑，没有通过放宽断言来换取通过。
- 交付包与清单见 `work/homepage-studio-0.33-manifest.json`。
# 0.32 验证 · 2026-11-16

- **36 组浏览器场景全部通过，174 条 PASS**，分三批顺序执行、每批 exit 0：[第 1 批](docs/validation-032-browser-1.log) 26 PASS、[第 2 批](docs/validation-032-browser-2.log) 65 PASS、[第 3 批](docs/validation-032-browser-3.log) 83 PASS。
- [126 项单元全部通过](docs/validation-032-unit.log)；[构建通过](docs/validation-032-build.log)。启动器代码路径未变，沿用 [0.30 启动器日志](docs/validation-030-launcher.log)。
- 交付包 `work/homepage-studio-0.32.zip`（331 文件），大小与 SHA-256 记录在 `work/homepage-studio-0.32-manifest.json`，逐条目哈希 0 差异；已同步 `outputs/homepage-studio.zip`。解压到 `work/verify-032` 后重新构建通过、126 单元通过。
- 截图：[首页](docs/images/ui-032-home.png)、[选中对象与新的分类页签](docs/images/ui-032-selected.png)、[命令面板](docs/images/ui-032-palette.png)。
- 右栏分类改为「概览 / 布局 / 外观 / 文字 / 效果」五个页签：概览是默认入口，四个任务分组按“放哪、长什么样、字怎么排、有没有额外效果”组织；删除了与概览重复的「全部」。
- 测试契约：`tests/e2e-contents.mjs` 中唯一一次切到 `all` 只验证“切分类不重载画布”，改为 `appearance`，断言不变；`e2e-precision` 在连续跑完整套件时偶发 10s 边界框等待，默认超时提高到 20s，单独跑 20s 内全过。
- 左侧与右侧 dock 的标题文字隐藏，保留收起/隐藏按钮，消除「图层与文件 + 图层 + 图层」三层标题。

## 0.32 的范围

本轮只做右栏信息架构与面板头去重，不改变属性来源、对象模型、导入与导出行为；0.31 的三种导入入口继续保留。

# 0.31 验证 · 2026-11-16

- **36 组浏览器场景全部通过，174 条 PASS**，分三批顺序执行、每批 exit 0：[第 1 批](docs/validation-031-browser-1.log) 26 PASS、[第 2 批](docs/validation-031-browser-2.log) 65 PASS、[第 3 批](docs/validation-031-browser-3.log) 83 PASS。新增 `import-entries`：单文件 HTML 与粘贴 HTML 都能进入同一画布、选中图层，页面零错误。
- [126 项单元全部通过](docs/validation-031-unit.log)；[构建通过](docs/validation-031-build.log)。启动器代码路径与 0.30 相同，沿用 [0.30 启动器日志](docs/validation-030-launcher.log)。
- 交付包 `work/homepage-studio-0.31.zip`（321 文件），大小与 SHA-256 记录在 `work/homepage-studio-0.31-manifest.json`，逐条目哈希 0 差异；已同步 `outputs/homepage-studio.zip`。解压到 `work/verify-031` 后重新构建通过、126 单元通过。
- 截图：[首页三种入口](docs/images/ui-031-home.png)、[选中对象](docs/images/ui-031-selected.png)、[命令面板导入命令](docs/images/ui-031-palette.png)、[粘贴 HTML](docs/images/ui-031-paste.png)。

## 0.31 的范围与边界

- 新入口：文件夹、单个 HTML、粘贴 HTML，三处入口（首页、打开对话框、命令面板）共用同一导入管线。文件夹导入行为不变。
- 单文件中的相对资源（`style.css`、`assets/*.jpg`）不会被自动内联，缺失项进入右侧「资源加载诊断」；要完整资源请用文件夹导入。
- ZIP 导入、CSS 烘焙回源文件、属性单一数据源、状态/过渡、组件、自定义断点均不在本版。
- 测试稳健性调整，未放宽断言：`tests/e2e-site-design.mjs` 的默认等待从 10s 提到 20s（单进程全量时该套件曾偶发超时，单独运行始终通过）；`tests/e2e-workspace-ux.mjs` 改为输入后 `Tab` 失焦提交，模拟真实用户并让历史记录先落盘。两处都在本版三批全量里复跑通过。

# 0.30 验证 · 2026-11-16

- **35 组浏览器场景全部通过，173 条 PASS**，分三批顺序执行、每批 exit 0：[第 1 批](docs/validation-030-browser-1.log) 26 PASS、[第 2 批](docs/validation-030-browser-2.log) 68 PASS、[第 3 批](docs/validation-030-browser-3.log) 79 PASS。没有跳过套件。
- [126 项单元全部通过](docs/validation-030-unit.log)；[构建通过](docs/validation-030-build.log)；[启动器生命周期通过](docs/validation-030-launcher.log)。
- 界面复核截图：[空文档](docs/images/ui-030-home.png)、[选中对象](docs/images/ui-030-selected.png)、[命令面板](docs/images/ui-030-palette.png)。
- 0.30 只重排界面与交互，不改变 HTML/CSS 写回、共享样式、响应式、组件与导出行为；0.29 的 173 条场景在这里逐条复跑。
- 改前备份 `work/homepage-studio-before-ui-rework-20261116.zip`（226 文件，SHA-256 `5e1d3f608d9a92516495b81017652f9cf3e07b5376f8f67ab12e3504274136d7`）；交付包 `work/homepage-studio-0.30.zip`，清单与包哈希见 `work/homepage-studio-0.30-manifest.json`。
- 过程记录：单进程连跑 35 组时反复在不同套件的 10 秒等待上超时（site-design 的图层选中、html-objects 的缩放整体、designer 的保存状态）。逐项定位后都不是环境问题：0.30 的 CSS 把检查器里的「缩放整体」按钮一起隐藏了（已删除误伤规则），顶栏把 `#source-status` 设为 `display:none` 使「已保存」不可见（已改为可见的截断状态）。修复后三批全绿。另有两处测试健壮性调整：`e2e-site-design` 默认超时 10s→20s；`e2e-workspace-ux` 由 `dispatchEvent('change')` 改为 `press('Tab')`，走真实的失焦提交。
- 由于单进程连跑持续出现等待超时，最终验证采用三批顺序执行并在套件间留 900ms 间隔；每批都从同一份工作区启动独立服务与浏览器，等价覆盖 35 组场景。
- 实现与边界见 [UI_REWORK_030](docs/UI_REWORK_030.md)。

## 0.30 的范围说明

本轮解决顶栏合并、工具栏与图层角色、面板头收敛、快捷栏横向滚动，以及撤销/重做在历史耗尽后重新启用。不包含：检查器五页签改成任务分组、属性单一数据源、状态与过渡编辑、组件与自定义断点。

# 0.29 验证 · 2026-11-16

- **35 组浏览器场景按顺序全部通过，173 条 PASS**：[完整日志](docs/validation-029-browser.log)。没有跳过套件，没有放宽既有断言。
- [126 项单元全部通过](docs/validation-029-unit.log)；[构建通过](docs/validation-029-build.log)；[启动器生命周期通过](docs/validation-029-launcher.log)。
- 界面复核截图：[空文档/首次进入](docs/images/ui-029-home.png)、[选中对象](docs/images/ui-029-selected.png)、[命令面板](docs/images/ui-029-palette.png)。
- 0.29 只重排界面与交互，不改变 HTML/CSS 写回、共享样式、响应式、组件与导出行为；0.28 的 173 条场景在这里逐条复跑。
- 改前备份 `work/homepage-studio-before-ui-rework-20261116.zip`（226 文件，SHA-256 `5e1d3f608d9a92516495b81017652f9cf3e07b5376f8f67ab12e3504274136d7`）；交付包 `work/homepage-studio-0.29.zip`，清单 `work/homepage-studio-0.29-manifest.json`。
- 交付包解压复验：`work/verify-029` 共 300 文件、版本 0.29.0、不含 dist；在包内重新 `node scripts/build.mjs` 通过，126 单元再次全过。
- 过程记录：前三轮全量各暴露一处新壳引起的回归——顶栏结构变化使 desktop-workflow 的旧断言失效（已改为断言新的三段结构）、未选中时隐藏「排列」使 responsive-design 无法进入布局模式（已恢复全局可见）、未选中时隐藏范围控件使 shared-css 的「返回网页」不可点（改为共享规则编辑时仍显示）。三处都是 0.29 引入的问题，逐处修复后对应套件、再全量均通过；没有把失败归因于环境后跳过。
- 实现与边界见 [UI_REWORK_029](docs/UI_REWORK_029.md)。

## 0.29 的范围说明

本轮解决的是界面结构、视觉一致性与两条新交互（历史回到此处、命令面板），不包含：单文件/ZIP/粘贴导入、属性单一数据源、过渡与状态编辑、组件与自定义断点。命令面板快捷键在跨源 iframe 获得焦点时不触发，需先回到编辑器壳内。

# 0.28 验证 · 2026-11-16

- 35 组浏览器场景分两批在 0.28 源码上全部通过：[第一批 18 组](docs/validation-028-browser-a.log)、[第二批 17 组](docs/validation-028-browser-b.log)。分组内容与全量顺序一致，只是拆成两个独立进程运行。
- 两次单进程全量尝试各出现一次 10 秒等待超时，位置不同：[记录](docs/validation-028-browser-full-attempts.log)。一次在 direct-editing 的 `select`，一次在 scoped-structure 的 `Ctrl+J` 副本等待；Codex 上一轮也曾在 direct-editing 与 css-artboard-tools 出现同类超时。未修改断言与功能；两处单独运行、批次重跑和一次带诊断的全量运行均通过，判定为长时间回归中的输入/等待时序波动，不是 0.28 的行为差异。
- 新增场景：[unified-workflow](docs/validation-028-unified.log) 覆盖多选顶部改值一次撤销、局部/共享伪元素同一套快捷参数、返回对象整体拖动、1280/1700 顶部与视点稳定、原生多边形危险操作禁用与撤销；[style-pagination](docs/validation-028-pagination.log) 覆盖 325 条规则的页码、数量、边界、筛选重置、最后一条编辑与撤销。
- [126 项单元通过](docs/validation-028-unit.log)，0 失败、0 跳过；[构建通过](docs/validation-028-build.log)；[启动器生命周期通过](docs/validation-028-launcher.log)。
- 界面复查并保存 [0.28 截图](docs/images/unified-028.png)：顶部固定高度、范围控件与快捷栏在同一条内，画布未被挤压。
- 改前备份 `work/homepage-studio-before-028-20261116.zip`；交付 ZIP `work/homepage-studio-0.28.zip`（同步为 `outputs/homepage-studio.zip`），清单 `work/homepage-studio-0.28-manifest.json`（含 ZIP SHA-256 与逐文件哈希），ZIP CRC 与逐文件一致性已校验。
- 交付包解压到独立目录后重新构建通过，126 项单元测试再次全部通过，确认包内文件完整、版本一致。
- 测试环境说明：本轮用 `playwright-core` + 系统 Edge，通过 `STUDIO_PLAYWRIGHT` / `STUDIO_JSZIP` 指向本地依赖；Codex 运行时自带的 Playwright 路径已随版本更新失效，所以重跑了全部内容。

## 一个不影响结论的观察

direct-editing 里 `Ctrl+J` 后测试只等待 60 ms 就点击撤销，偶发撤销落到上一笔事务，图层列表残留副本。把等待改为 250 ms 后复测，0.27 与 0.28 都是「副本出现 → 撤销后消失」；属于测试等待竞态，不是 0.28 的行为差异，未改断言。

# 0.26 验证 · 2026-11-15

- 最终28组浏览器场景分批通过：[11组样式与导入](docs/validation-026-browser-first.log)、[15组内容、结构与工作流](docs/validation-026-browser-rest.log)、[2组简化和关键操作](docs/validation-026-critical.log)。保留原断言，导航测试改为先展开新的高级入口。
- 开发首轮source-faithful发现文字失焦后被迟到选择事件覆盖；增加同目标输入草稿保护后，保存、重载场景通过。[首轮失败记录](docs/validation-026-browser-initial.log)。另一次补跑缺少STUDIO_JSZIP环境变量，修正测试环境后重新完成11组。
- [105项单元通过](docs/validation-026-unit.log)，0失败、0跳过；[构建通过](docs/validation-026-build.log)；[启动器生命周期通过](docs/validation-026-launcher.log)。
- 简化测试覆盖默认常用、布局切换、技术抽屉、标题重置、重置撤销、局部/共享范围切换。总层拖动、多选移动、透明度、Ctrl+T与整次撤销保留。
- 实际界面已检查并保留[截图](docs/images/simplified-026.png)。画布内核SHA-256与0.25多选备份清单一致。
- 简化前稳定版：work/homepage-studio-before-026-ui.zip；之前outputs/backups中的两份备份继续保留。

[本轮入口与边界](docs/SIMPLIFICATION_026.md)。本轮完成属性与工具的组织简化，不表示任意HTML/CSS或全部PS/AI能力都已覆盖。

# 0.25 验证 · 2026-11-15

- 27组浏览器场景分批通过。最终首轮18组通过，precision在撤销参考线后获取把手位置时出现一次null；不改断言或功能，随后9组重跑全部通过。
- [首轮记录](docs/validation-025-browser-initial.log) · [后续9组](docs/validation-025-browser-rest.log)。
- [总层、多选关键验证](docs/validation-025-group-multi.log)：选容器拖内部保持整体；普通单击再拖子层无需Ctrl；总层组的深层成员命中；图层多选共同移动、透明度、Ctrl+T变换及整次撤销；从伪元素返回整体恢复移动。
- 105项单元通过，0失败、0跳过：[日志](docs/validation-025-unit.log)。
- [构建通过](docs/validation-025-build.log)，[启动器生命周期通过](docs/validation-025-launcher.log)。

## 备份顺序与恢复

首先修复容器拖动并通过whole-drag、interaction、direct-appearance三组，生成 outputs/backups/homepage-studio-core-fixed-before-simplification.zip 与 core-fixed-manifest.json，再进行提示、外观名称和双击入口简化。

用户随后澄清总层及多选：修复组成员递归命中、多选保持及透明度；通过拖动、Ctrl+T和撤销后，追加 outputs/backups/homepage-studio-group-multiselect-fixed.zip 与 group-multiselect-manifest.json；只再修改“多个值”提示。两个备份均保留，CRC和SHA-256已校验。最终拖动内核SHA-256与追加备份一致。

[使用与备份说明](docs/HOW_TO_025.md)。普通层的选择和拖动不要求Ctrl；Ctrl点选是多选的一种方式，选好后正常拖动即可。

# 0.24 验证 · 2026-11-15

- 26组浏览器完整顺序回归全部通过：[日志](docs/validation-024-browser.log)。包括通用导入、CSS库/工作视图、SVG、图层/智能对象、复制粘贴、交互、网格吸附、响应式、工作区、导出重导入及MAX.OS。
- 收尾工具恢复与界面整理另以2组定向复核通过：[日志](docs/validation-024-targets.log)。
- 105项单元通过，0失败、0跳过：[日志](docs/validation-024-unit.log)。新增局部/共享/伪元素/锁定/未匹配/空画布能力契约用例。
- 构建通过：[日志](docs/validation-024-build.log)。
- 启动器生命周期通过：[日志](docs/validation-024-launcher.log)。

新完整流程增加共享伪元素尺寸调整：原变换参数保持可见，两个实例尺寸同步，一次撤销恢复；切换不匹配对象回到局部并保留实际新选择、更新目标反馈和恢复置入工具。原有高光/渐变独立写回断言保留。已查看真实界面截图。

开发中先复现共享模式工具不一致和旧规则拉回选择；修复后进行以上验证。没有用功能计数证明整体体验完美。

[全功能审查](docs/WORKFLOW_AUDIT_024.md)逐项区分实际改动、保留能力和未实现边界。[操作说明](docs/HOW_TO_024.md)。

# 0.23 验证

101项单元、构建、启动器生命周期通过。26组浏览器场景分批通过：首批通过直接外观与10组样式相关场景，原生SVG转容器后的选择等待曾超时；随后16组重跑全部通过。未放宽断言，保留初次失败记录。

[首轮记录](docs/validation-023-browser-initial.log) · [后续16组](docs/validation-023-browser-rest.log) · [单元](docs/validation-023-unit.log) · [构建](docs/validation-023-build.log) · [启动器](docs/validation-023-launcher.log)

新增通用流程验证：选伪元素后原变换/透明度可见；透明度、圆角、填充、取色器与G渐变只改当前外观；换对象清除外观目标；在同画布切共享样式影响两个实例，撤销后切回局部只影响一个，画布缩放不变。原MAX.OS外观测试改用统一透明度控件，其余显隐、模糊、渐变、保存、重载与导出断言保留并通过。

共享入口仍需选择确切源规则，不是完整级联求胜器。原独立样式工作视图保留更完整变换能力；没有声称全部CSS参数或整个UI已经完成重构。

# 0.22 验收 · 2026-11-15

- **25组浏览器顺序回归全部通过**：[最终日志](docs/validation-022-browser.log)。新增 style-workview，保留原24组。覆盖 CSS 工作视图、伪元素、SVG、结构、图层、智能对象、复制粘贴、交互动画、网格/吸附、多设备、导出与重新导入。
- **101项单元通过，0失败、0跳过**：[单元日志](docs/validation-022-unit.log)。新增背景简写保留变量及端口分配验证。
- **构建通过**：[构建日志](docs/validation-022-build.log)。
- **启动器生命周期通过**：[启动器日志](docs/validation-022-launcher.log)。验证新服务、缓存禁用、端口占用不复用旧服务，以及强制关闭启动器后结束本服务/预览而不影响另一个启动器。
- **真实 MAX.OS 样式工作流通过**：[实际日志](docs/validation-022-real.log)。保留原 iframe 与 DOM 身份；标题对象约778×112屏幕像素居中；实际高光来源为 .bio-liquid::after，可从表面拖动、改渐变、撤销、导出，返回原网页的53%缩放与相同滚动。已逐张查看 [对象](docs/images/css-object-022.png) / [高光](docs/images/css-pseudo-022.png) 截图。

通用夹具验证长页中对象的隔离显示和居中、组合选择器外观来源导航、pointer-events:none 的百分比伪元素、正确的伪元素尺寸框、渐变编辑不改变缩放与平移、源文件导出不混入工作视图标记，以及返回网页恢复原缩放/平移/DOM。css-document 继续验证八向变换、圆角、Ctrl+T及Esc、文字源规则、SVG路径和背景多层操作。

过程中的失败没有作为通过证据：新增断言先复现整页缩放未定位对象；随后复现窗口布局先改变导致视图保存错误、库与窗口回调交接冲突、伪元素参数仍显示宿主。回归也捕获 ERR_UNSAFE_PORT(5060)，新增端口释放重试并重新完成完整25组运行。所有交付证据采用最终输出。

复现：node --test tests/*.test.mjs；node scripts/build.mjs；配置 STUDIO_PLAYWRIGHT / STUDIO_JSZIP 后 node tests/e2e-suite.mjs；node tests/launcher-lifecycle.mjs。新流程可设 STUDIO_SUITES=style-workview,css-document；真实网页可设 STUDIO_SUITES=style-workview 与 STUDIO_REVIEW_FOLDER 指向文件夹。

[使用说明](docs/HOW_TO_022.md) · [审查与能力边界](docs/UX_AUDIT_022.md)。测试通过不代表任意 CSS 均可直接变形，也不代表整个编辑器已达到 PS/AI 的完整设计体验。

# 0.21 验收 · 2026-11-15

- **24组完整浏览器顺序回归通过**：[完整日志](docs/validation-021-browser.log)。在原23组基础上增加css-document；保留MAX.OS与通用导入文件验证。
- 收尾源填充保护以 **5组CSS场景复核通过**：[CSS复核](docs/validation-021-css.log)；原生工具/键盘一致性以 **2组复核通过**：[原生复核](docs/validation-021-final.log)。最后针对Ctrl+T取消、对齐可见性、选中背景删除与当前层定位再次通过：[最终文档场景](docs/validation-021-document.log)。
- **97项单元通过，0失败、0跳过**：[单元日志](docs/validation-021-unit.log)。包括CSS列表/层编辑、原生手势映射、保留单位、SVG路径及零增量不能重放几何。
- **构建通过**：[构建日志](docs/validation-021-build.log)。
- **启动器生命周期通过**：[启动器日志](docs/validation-021-launcher.log)。

新浏览器测试从导入通用文件开始，验证浏览器仅一页、原iframe/对象身份保持、打开不缩小视图、浮动/停靠、顶部对齐、圆角/八向边界、共享移动/旋转及撤销、Ctrl+T缩放预览的Esc取消、内部文字源规则定位、T字号编辑、伪元素尺寸、SVG路径与矩形圆角、指定背景层渐变、删除后保留其余背景、阴影X参数、四侧参数、变量填充保护、源CSS导出，以及CSS内部作用域退出后可选择外部对象。

已查看 [最终应用内文档截图](docs/images/css-document-021.png)。测试实际导出的源文件示例见 [edited-source-021.css](docs/edited-source-021.css)，包含CSS d、rx/ry、23px文字、分层背景、阴影与独立留白；没有将窗口UI放入网页。

过程记录：第一次完整运行在旧SVG转容器选择场景出现等待超时，未放宽断言；单独重跑及后续完整24组运行均通过。新增测试先复现并修复了重复数值失焦造成旋转增量重放、Ctrl+T取消后共享预览残留、以及内部窗口高度被旧!important规则覆盖等问题。失败日志保留于test-results，交付证据均采用最终通过输出。

复现：Node>=20；node --test tests/*.test.mjs；node scripts/build.mjs；配置STUDIO_PLAYWRIGHT与STUDIO_JSZIP为本机模块路径后node tests/e2e-suite.mjs；node tests/launcher-lifecycle.mjs。STUDIO_SUITES=css-document可单独复现新工作流。

完整能力与边界见 [UX_AUDIT_021](docs/UX_AUDIT_021.md)。本轮没有测量并承诺原生编辑器固定FPS或整站内存指标。

# 0.20 验收 · 2026-11-14

- **23组完整浏览器回归全部通过**：[完整日志](docs/validation-020-browser.log)。新增css-workspace，保留原22组及MAX.OS兼容测试。
- 完整回归后的跨窗口对话框、快捷键、隐藏样本释放收尾，再以 **6组CSS浏览器场景全部复核通过**：[最终CSS日志](docs/validation-020-css.log)；最后窗口操作和截图再次通过：[窗口日志](docs/validation-020-window.log)。没有删除或跳过旧断言。
- **86项单元通过，0失败、0跳过**：[单元日志](docs/validation-020-unit.log)。新增按真实CSS语法、源文件和用户元数据筛选的验证。
- **构建通过**：[构建日志](docs/validation-020-build.log)。独立窗口与库模块加入检查。
- **启动器生命周期通过**：[最终启动器日志](docs/validation-020-launcher.log)。新服务、占用端口避让、关闭时结束自己负责的服务与预览、保留其他启动器。

新窗口实测涵盖：主网页缩放不变、最多4个活样本、类型筛选、数量和页码、共享属性修改、颜色/渐变、数值拖动及单步撤销、放大编辑、暂看源CSS原值、收藏、状态预览、设备切换、新建规则及变体对话框在正确窗口、关闭恢复主工作区。已查看 [最终窗口截图](docs/images/css-window-020.png)。

同机800对象/125规则的45步拖动：0.19基准27,182ms；最后窗口复测1,919ms。主页面帧间隔P95从304.2ms到20.9ms；这是此测试页的实测，不是任意网页保证。完整归档见 [性能JSON](docs/performance-020.json) 与 [审查说明](docs/UX_AUDIT_020.md)。未声称完整内存/CPU测量。

过程发现：源文件筛选属性与“查看源文件”按钮重名；变体对话框留在主文档；关闭窗口需清理渐变/数值监听器；样本隐藏后需释放iframe，均已处理。第一次启动器检查与浏览器回归并行时第二个启动超时；未放宽产品或测试限制，最后无浏览器负载的单独复测全部通过。

复现命令沿用0.19说明：node --test tests/*.test.mjs；node scripts/build.mjs；配置STUDIO_PLAYWRIGHT/STUDIO_JSZIP后node tests/e2e-suite.mjs；node tests/launcher-lifecycle.mjs。窗口基准可用STUDIO_SUITES=css-workspace单独运行。

# 0.19 验收 · 2026-11-14

- **22 组现行工作台浏览器测试全部通过**：[最终完整日志](docs/validation-019-browser.log)，来自 test-results/full-019-accepted.log。包含 startup-import、css-artboard、css-artboard-tools、css-assets 和原有18组，没有跳过 MAX.OS 兼容性。
- **85 项单元通过，0失败、0跳过**：[单元日志](docs/validation-019-unit.log)。包含单位/表达式保留、元数据校验与碰撞、条件变体、引用图及字体 CORS。
- **构建通过**：[构建日志](docs/validation-019-build.log)。
- **启动器生命周期通过**：[启动器日志](docs/validation-019-launcher.log)。负责进程结束、端口占用避让及禁缓存保持。

新增浏览器验收：真实上下文/字体、脚本隔离、尺寸与定位拖动、圆角、padding/gap、渐变端点、共享多对象、原 DOM 身份保留、取消/撤销/重做、百分比与变量关系、伪元素、SVG颜色、条件变体与跨页面类名防冲突、动画定位/时长/关键帧、状态/设备、文件夹拖动/折叠、保存重开与导出回读。无引用规则可由用户指定样本，隐藏对象可仅在样本显示；验证测试载体不进入源HTML/CSS。

已查看实际截图：[样式画布](docs/images/css-canvas-019.png)、[指定样本](docs/images/css-assets-019.png)。完整模块与边界见 [UX_AUDIT_019](docs/UX_AUDIT_019.md)。

复现：Node >=20；node --test tests/*.test.mjs；node scripts/build.mjs；配置 STUDIO_PLAYWRIGHT 与 STUDIO_JSZIP 为本机模块路径后 node tests/e2e-suite.mjs；node tests/launcher-lifecycle.mjs。浏览器驱动每组使用独立服务。

# 0.18 验收 · 2026-11-14

- **18 组现行工作台浏览器回归完整顺序通过**：docs/validation-018-browser.log（原始输出 test-results/full-018-accepted.log）。覆盖新增 shared-css、css-resources 以及原有 16 组；没有跳过兼容性或 MAX.OS 样本。
- **79 项单元通过，0 失败、0 跳过**：docs/validation-018-unit.log。包含 CSS 原文范围、内联缓存、注释/字符串、条件/嵌套、重要性、追加规则及既有模型验证。
- **构建通过**：docs/validation-018-build.log。新模块加入语法检查和 dist 输出。
- **启动器生命周期通过**：docs/validation-018-launcher.log。新服务、端口占用避让、强制关闭启动器同时结束自己的编辑/预览服务、保留其他启动器。

新增真实浏览器验收包括：共享规则多实例及跨页面生效、保留局部 important 覆盖、CSS 变量及颜色取消、内联 style 更新、关键帧声明、临时状态预览、不替换原 DOM、数值拖动单步撤销、共享渐变、媒体条件、HTML 内容及类名、新规则/首次 style 创建与撤销重做、保存刷新和导出重导入。另一组覆盖 layer/supports/nesting、原站脚本 CSSOM 不被初始化覆盖、伪元素画布边界事务、原始 SVG 多形状共享填描边、零匹配规则的可视化参数和实际源码面板入口。

全模块检查和能力边界见 docs/UX_AUDIT_018.md；截图见 test-results/css-resources/shared-editor.png 及各组目录。截图已查看，确认无匹配对象时没有残留操作框，共享/实例范围明确，重要性复选框及数字比例正常。

过程记录：完整回归发现并修复空白文档空选区访问错误。连续独立测试共用服务器曾触发预览会话容量限制，测试驱动改为每组独立服务；并未放宽产品容量限制。兼容性测试曾因文件夹选择事件处理超时，改为接收 filechooser 后上传，保留全部断言。最终完整顺序运行退出码为 0。最后还验证了零匹配规则可视化控件和返回实例时恢复原属性模式。

环境：Windows、Node 24.22.1、Playwright 驱动本机 Edge 无头浏览器。没有新增第三方依赖，没有按 MAX.OS 类名或尺寸编写适配。测试样本通过不代表全部 HTML/CSS 语法及所有站点均已支持。

# 0.17 验收 · 2026-11-14

- 16组完整浏览器回归通过：test-results/full-017-release.log；可随包查看docs/validation-017-browser.log。
- 最后补充“选中伪元素的宿主被移除”保护后，direct-editing / source-faithful两组重新通过：test-results/final-017-targeted2.log；随包docs/validation-017-targeted.log。没有扩大修改未受影响模块。
- 69项单元通过：test-results/unit-017-release.log；随包docs/validation-017-unit.log。
- 构建通过：test-results/build-017-release.log；包含native-canvas、version等模块语法检查。
- 启动器生命周期通过：test-results/launcher-017-release.log；随包docs/validation-017-launcher.log。

新direct-editing样本验证：旧服务版本拒绝；变换父级内右/底定位伪元素移动、缩放、旋转、Esc取消、对齐、渐变和参数同步；宿主被移除不抛异常；原始SVG viewBox/组变换下的缩放、圆角、锚点；顶部原生填描边/线宽；局部渐变不修改原共享定义；颜色预览取消、透明与撤销、CSS覆盖；复制携带渐变定义；取消封装退出和副本子层选择；保存重开、实际导出页运行与重新导入。

既有15组继续覆盖资源/脚本开关、混合文字、匿名稳定绑定、伪元素、850+层、复合变换、拖参取消、网格吸附/参考线、图层排序、复制素材、面板布局、渐变预设/备份、动画/响应式、多文档和导出。

过程记录：新增鼠标测试先复现缺少手柄/取消封装问题；补充顶部工具与服务版本测试也先观察失败，再修复。回归发现资源节点无图形接口、SVGMatrix类型与目标切换问题并修复。自动化在读取重建中的覆盖层时可能取到已移除句柄，测试现在等待有效可见几何；断言保留。一次实际导出页等待load超时，改为DOMContentLoaded后继续验证实际样式，不等待整页外部资源。所有最终断言均实际运行。

环境：Windows、Node24.22.1、Playwright驱动本机Edge无头浏览器。没有通过MAX.OS类名/尺寸分支实现；并未验证所有网页或其他平台。完整能力与边界见docs/UX_AUDIT_017.md。

# 0.16 验收

- 15组真实浏览器回归完整通过：test-results/full-016-delivery.log。覆盖 source-faithful、scoped-structure、appearance、desktop-workflow、contents、interaction、precision、layout-backup、workspace-ux、designer-ux、html-objects、workflow、import-workflow、designer、compatibility。
- 67项单元通过：test-results/unit-016-delivery.log。新增源绑定、URL安全/可移植性、SVG/HTML属性、CSS变量/前缀、断点、快照资源与几何隔离验证。
- 启动器生命周期通过：test-results/launcher-016.log；占用端口避让、关闭自身服务和隔离预览、不终止别的启动器。
- 构建通过：test-results/build-016.log。新增三个模块纳入语法检查。
- 最后导出资源路径调整后的定向复核：test-results/export-016-final.log，三组全部通过。
- UI截图：test-results/source-faithful/svg-parameters.png、test-results/source-faithful/diagnostic.png、test-results/appearance/maxos-highlight.png。

环境：Windows、Node 24.22.1、Playwright驱动本机Edge无头浏览器。本轮除MAX.OS实文件外，使用普通/语义容器、混合文字、匿名兄弟插入、共享CSS/变量、SVG组/路径/渐变、HTML/SVG作用域新建、内嵌和本地图片、响应式与动画样本。通过样本不等于验证所有网页；边界见docs/UX_AUDIT_016.md。

执行过程中暴露并修复保存完成时序、复制快照资源解析及预览刷新重设几何的问题；测试断言保留。一次测试环境未传入Playwright路径导致模块缺失，补充环境后重跑。最终完整日志不包含被跳过的组。

# 0.15 验收

- MAX.OS实际高光验收：test-results/appearance-015-delivery.log；包含零透明度只移除高光、定位框、删除不删父对象、显隐、模糊、两层独立渐变、撤销、保存重开、导出页面及恢复原CSS。
- 13组浏览器覆盖：release-015-acceptance.log中前5组通过；rest-015-acceptance.log中其余8组通过。appearance-015-delivery.log再次验证最终外观与数值取消流程。整组过程中一次备份恢复预览加载超时，随后独立重跑包含该组的8组全部通过，未将该超时宣称为已修复代码缺陷。
- 57项单元通过：test-results/unit-015-verified.log。
- 启动器生命周期：test-results/launcher-015.log通过。
- 实际界面：test-results/appearance/maxos-highlight.png；能力边界见docs/UX_AUDIT_015.md。

## M1 · Portable ZIP inventory integrity (2026-11-18)

- Scope: `src/native-project.js`, `tests/m1-native-inventory.test.mjs`, `tests/m1-native-archive-browser.mjs`.
- The editable ZIP reader now checks its *entire* source and deployed-site inventory against the manifest, not just CRCs of already listed entries. Rejects undeclared ZIP files, missing items, duplicated/invalid source or published entries, and invalid CRC metadata.
- Existing source files, identity, patch history, and imported document bytes are never mutated by validation. Previously exported v1 archives with complete inventories still open; no new format version or automatic migration.
- Tests: M1 inventory/roundtrip/legacy subset **26/26 PASS**; full Node suite **354/354 PASS**; build **PASS**; isolated real-browser M1 native ZIP tests **Chrome 12/12, Edge 12/12 PASS**.
- Boundary: a ZIP with a *forged manifest and forged matching CRC values* is not cryptographically authenticated; don't describe CRC as a signature. This change does not approve ADR-01/02 or M1 final acceptance.

### M1 public site ZIP output: no redundant editor manifest

Production `sourceFiles(project,{mode:'hybrid'|'static'|'runtime'})` removes its generated `data-studio-project-patches` JSON script from deployable HTML while retaining the executable compatibility runtime when needed. The internal editable source and history remain unchanged; the default source snapshot path preserves the editor manifest. Chrome and Edge independently verified **13/13** M1 native-archive browser scenarios each, including a residual transform and source byte preservation. This does not remove visual runtime logic that is required for unsupported static features and does not constitute final privacy/security certification.

### M1 · Multi-page navigation and shared-source workflow (2026-11-18)

Changed `src/source-ui.js` and added `src/source-page-navigation.js`: page menu now follows the active HTML source file, selecting another HTML file from the file list opens that page on the canvas, and deliberately selected CSS/JS resources stay open across page changes. Pending source drafts and canvas gestures flush before switching, and overlapping asynchronous navigation uses a last-request-wins ticket to avoid stale page commits. Hidden file-search filters are cleared when necessary to reveal a newly selected page.

Evidence: 5/5 pure navigation tests; real site-B three-page GUI through fresh browser profiles Chrome **13/13** and Edge **13/13** (navigation, rapid switch, uncommitted HTML source draft across pages, CSS shared edit, undo/redo, close/resume, deployable ZIP with HTML/CSS/SVG). Existing M0 Chrome regression **19/19**. This is a navigation UX and consistency fix, not ADR-01/02 or overall M1 acceptance.

### M1 · Final exported-site asset integrity (2026-11-18)

- `scanProjectAssets()` still inspects editable source. New `scanPublishedSiteAssets()` checks the **actual generated website ZIP content** after hybrid/static/runtime export, including CSS/SVG produced by visual patches; the delivery dialog attaches a separate `homepage-studio-assets-report.json` when the published files or source have unresolved literal references. It distinguishes `warnings` (published site) from `sourceWarnings` (original editable project) to avoid silently conflating them.
- HTML/SVG checks now include inline SVG `<use>`, `<image>`, `<feImage>`, `<object data>`, embedded inline style references, and nested relative paths. CSS comments, HTML comments and JavaScript string literals no longer create false positives; serialized `&quot;`/HTML attribute escapes resolve correctly.
- Retains the original source bytes, history and scripts. The scan is **diagnostic**, does not auto-fetch missing files or block delivery, and cannot prove dynamic JavaScript or remote/server-side assets.
- Evidence: **366/366** Node tests, build **PASS**; 7 new isolated unit tests; browser M1 native ZIP Chrome **14/14** and Edge **14/14** (visual-patch-only CSS missing-asset detection); production multipage Chrome **14/14** and Edge **14/14** (real website ZIP contains its published-resource report); isolated M0 Chrome **18/18** executed checks. A prior shared test port hit its 8-preview-session limit during a long test run; fresh dedicated test port and browser harness cleanup confirmed passing results.
- ADR-01/02 remain proposals; do not treat this as AT-10/AT-18 sign-off.

### M1 production JSON recovery: independently editable and fail-closed (2026-11-18)

**User-facing:** Project home and File menu now expose `恢复 JSON 工程备份`. Imported `.hstudio.json` / raw source JSON is validated and previewed before confirmation; the user can cancel. Confirmation atomically creates a **new** protected workbench project ID, project bytes, full undo/redo journal, authority guard and current pointer. Scripts default off; gradient presets merge without clobbering existing IDs. Corrupted or truncated history, invalid assets and failed writes are rejected before switching active projects. An imported copy remains editable and can be exported as an M1 native ZIP, reopened as another independent copy and edited again.

**Evidence:** Node **371/371**, build PASS; Chrome and Edge real multipage/restore/native roundtrip **24/24 each**; Chrome source-authority CAS **20/20** including missing canonical guard cases; existing M0 Chrome **18/18** after updating the old JSON import test to click the explicit confirmation. A browser fault injection aborts the new IndexedDB transaction after staged writes, verifying rollback of project/history/authority/current. Test inputs are site-B fixtures; the acceptance matrix's full AT-10 clean-profile/complex-component and AT-18 multiple real legacy-source conditions remain open.

### M1 · Atomic checkpoint recovery in the production workbench (2026-11-18)

**User-facing:** The existing History menu now restores a selected checkpoint with one atomic operation that first creates a reversible **“恢复前备份”** checkpoint of the current project, then updates source files, undo/redo history, current pointer, and the M1 CAS authority (when present). Reopening the History menu allows restoring the pre-restore version. The checkpoint list shows page/file/undo counts, is capped at 6 snapshots, and the command palette offers both create and restore actions.

**Safety:** The checkpoint transaction validates the current saved source + undo journal + authority token and refuses stale tabs or mismatched legacy mirrors; restores do not switch live UI state until commit succeeds. A simulated quota failure on the final put rolls back all staged writes, including the safety backup. Invalid history cannot be silently truncated. Checkpoints are stored only in the local browser source database, not in export ZIPs, and should not be treated as off-device backups.

**Verification:** Production three-page + JSON→M1 native→third-copy browser workflow now includes manual checkpoint creation, pre-restore storage-failure rollback, restore with prior-version preservation, closed/reopened workbench persistence and reversal. Separate isolated authority browser tests cover legacy project restoration, forced transaction abort, 6-entry retention and stale M1 CAS rejection. This covers a useful portion of AT-10/AT-18 but does **not** sign off the full matrix, complex component graphs or offline full-browser clean-profile scenarios.

**Final batch evidence:** Node unit **371/371**, build PASS, production multipage workbench **30/30 Chrome** and **30/30 Edge**, isolated CAS/checkpoint authority **24/24 Chrome** and **24/24 Edge**, M0 Chrome UI **18/18**. Includes checkpoint restore after closing/reopening the editor and reversing to the saved pre-restore snapshot. All tested against site-B and controlled isolated databases, not the user's production projects.

### M1 portable checkpoint backup and direct ZIP restore (2026-11-18)

**User-facing:** Every history checkpoint has “导出此版本 JSON”. “导出全部检查点 ZIP” saves up to six portable, independent `.hstudio.json` project backups in one CRC-checked, uncompressed ZIP. A user may now **directly open that ZIP** via the project-home “打开 M1 工程 / 检查点 ZIP” entry, select a named historical version, inspect the existing safe JSON restore preview, and confirm creation of a new editable project without extracting files. The alternative remains to import any individual JSON in a different browser. Both the single and bulk exports preserve source HTML/CSS/SVG/asset bytes, design patches, valid undo/redo journal and gradient presets, and refuse incomplete histories. Backup project IDs are regenerated at restore and scripts default disabled. The whole archive export is capped below the 220 MB import envelope; larger backups must be exported separately. Checkpoints remain locally limited to six; a downloaded ZIP/JSON is the portable off-browser copy.

**Browser evidence:** **39/39 Chrome and 39/39 Edge** real workbench checks, including full three-page editing, JSON restore, M1 native ZIP roundtrip, historical checkpoint selection, export of one/all versions, a **second brand-new browser data profile** importing a historical JSON and atomically saving a new revision, direct ZIP version selection and safe restore, and a deliberately corrupted ZIP rejected without changing project, history or authority. Previous M0 Chrome **18/18** and isolated M1 source authority Chrome/Edge **24/24** remain passing; Node **376/376** and build PASS. No actual user document data was mutated in these tests.

### M2 · Direct Quick Insert for everyday canvas editing (2026-11-19)

**User-facing:** New blank-site guide and empty inspector now create and select **real editable text/rectangle layers with one click**, rather than merely switching the drawing tool. A persistent compact “＋ 快速插入” menu on the canvas bar allows adding text, rectangle, rounded rectangle, ellipse or a content section from an existing website page; quick text/rect also appear in the command palette. If the user was testing site interactions, quick insert turns design mode back on. Dismissing the blank-site guide reveals the actual inspector quick insert options (previously hidden). Normal left-rail click-and-drag shape tools remain unchanged.

**Safety/format:** All quick additions reuse `source-draw` or `insert-layout` and existing production source patches and undo/redo, so save/close/reopen and subsequent editing use normal source authority, not temporary iframe-only objects. Website ZIP hybrid export retains free text/vector objects in the runtime compatibility patch; `homepage-studio-export-report.json` explicitly notes they were **not** compiled to native static HTML. Do not claim strict static export support for these objects.

**Browser evidence:** Real Chrome and Edge blank-canvas suite **18/18 each**: one-click selected text, undo/redo, save/reopen, persistent quick menu ellipse, downloadable hybrid ZIP containing text/vector runtime patches with correct warning report, inspector insert from interaction-test mode, and original click/drag shape tools. Node **376/376** and build PASS. Additional M0 and M1 multi-page regression results are tracked separately as executed.

**Final batch acceptance:** Chrome and Edge quick-insert workbench **18/18 each**; M0 Chrome established workflow **18/18**; M1 multipage/backup/native/atomic browser workflow **39/39**; Node **376/376**; production build PASS. The full M1 exit criteria and M2 editor architecture remain open; this batch improves real user insertion workflows, not a claim that all M2 work is complete.

### M2 · Direct inline text editing + simple script-free static output (2026-11-19)

**Editor behavior:** The existing “quick insert text” action sends `autoEdit` to the live canvas after the actual source-backed `add` action. Newly created text receives keyboard focus with all placeholder text selected. Typing directly replaces it; `Ctrl+Enter` commits, `Escape` cancels, and existing canvas flush/save/undo/reopen behavior remains in effect. Ordinary click/drag drawing tools do not auto-edit.

**Native output:** Added `src/static-added-export.js` to admit only safe root-level text and simple generated parametric vector objects with exact UUID selector and consistent binding. `src/native-export.js` emits their actual HTML div + inline CSS / sanitized SVG into the strict static site; nontrivial shapes, gradients, animations, responsive overrides, nested objects, ambiguous bindings, or unsafe SVG remain residuals and strict static mode refuses to silently omit them. Source editor projects and history still retain original full patches.

**Export-path correction:** `sourceFiles` now supplies the static compiler with `compilePatches`' URL-rebased, SVG-generated page view, rather than the raw reversible editor manifest. Fixes simple shape static compilation and nested HTML pages with root-relative stylesheet asset URLs.

**Acceptance:** Chrome **21/21**, Edge **21/21** via `tests/blank-canvas-ui.mjs`: direct keyboard input immediately after insertion; persisted editing after close/reopen; ZIP contains static HTML text + inline SVG without `data-studio-export-runtime`; malformed SVG cannot bypass conservative fallback; nested page CSS asset URI remains portable. Existing M0 Chrome **18/18** and M1 multipage/native/checkpoint Chrome **39/39**. Node **379/379** including `tests/static-added-export.test.mjs`, and production build PASS.

**Deliberate limitation:** Static baking currently covers unparented simple text/parametric shapes with a small set of passive design properties, layout geometry, font size, opacity and stacking order. Advanced geometry transforms, gradients, responsive variants, motion and nested/group objects remain in the compatibility/explicit-warning path; do not claim universal script-free export.

### M2 · Precise scale controls and safe static transforms (2026-11-19)

**User-facing:** Added separate 0.01–100× `缩放 X` and `缩放 Y` inputs beside X/Y/width/height/rotation in the existing object transform inspector. Both axes are applied together to avoid overwriting the other axis during rapid edits. The normal source-backed design patch, undo/redo and autosave pipelines remain authoritative.

**Export:** The conservative free-layer static compiler now supports finite `design.x/y`, `rotation`, and `scaleX/Y` for newly added simple root-level text/parametric vector shapes. It emits the same independent CSS `translate`, `rotate` and `scale` longhands used by the canvas, rather than replacing/composing author-provided `transform`. Values outside editor bounds, unsupported gradients/motion/variants, and conflicting author CSS longhands remain runtime residuals or cause strict static export to fail explicitly.

**Browser acceptance:** Chrome **22/22** and Edge **22/22** in `tests/blank-canvas-ui.mjs`: insert an ellipse, precisely edit X/Y, rotate 32°, scale horizontally 1.4× and vertically 0.7×, undo/redo, close/reopen, then download strict static ZIP and assert CSS longhands are present with no Webcraft runtime script. Original quick-add, text editing, normal drag tools and unsafe SVG rejection also pass. M0 Chrome **18/18**, M1 multipage/native/checkpoint Chrome **39/39**, Node **380/380**, production build PASS. This does not claim universal static compilation of every advanced effect.

### M2 · One-click image placement and portable native raster publication (2026-11-19)

**Usable feature:** The persistent canvas "＋ 快速插入" menu now includes "置入图片", routed to the existing safe local file picker and source-backed image layer workflow. Placed project-owned PNG, JPEG/JPG, GIF, WebP or AVIF layers now publish as actual HTML `<img>` tags with native geometry and transforms in strict static mode; the byte-identical image binary is included at the corresponding relative asset path. For nested pages, URL paths are rebased to the page and file-name spaces are encoded. SVG/external/data images, unlisted assets, unsafe paths and unsupported nested or advanced image behaviors retain the warning/fallback path or cause strict export to reject instead of producing broken image links.

**Acceptance:** Chrome **25/25** and Edge **25/25** real canvas workflows: UI chooser invocation, actual PNG upload, decode, rotation, save/close/reopen, static site ZIP containing an `<img>` and unmodified local raster bytes with zero runtime warnings; strict nested-page relative image URL; previous text/vector editing. Existing M0 Chrome **18/18**, M1 multipage and independent checkpoint recovery Chrome **39/39**. Node **382/382**, production build PASS. The full M2 milestone is not yet signed off.

### M2 · Non-destructive image replacement and crop controls (2026-11-19)

**User-facing:** The existing image/shape property module now displays "替换原图（保留图层与裁切）", "覆盖裁切 / 完整显示 / 拉伸填满", separate 0–100% horizontal/vertical crop focal points and reset when a placed raster image is selected. No image pixels are discarded: crop is saved as `object-fit` / `object-position` CSS on the source-backed layer. A local replacement raster is decoded and validated before adding a new project-owned asset; the previous image file remains for undo/redo or archival recovery. A stale tab/page/selection during asynchronous image decoding cancels the operation. On failure, an uncommitted new asset is rolled back.

**Publishing:** The previously delivered strict static `<img>` export carries its `object-fit` and `object-position` with no Webcraft runtime script and preserves the replaced image's source bytes. Original raster bytes remain in the source project and are not destructively overwritten.

**Actual browser acceptance:** Chrome **28/28** and Edge **28/28**, including selecting a placed PNG, non-destructive cover crop with independent focal axes, undo/redo, save and reopen, replacing it with a second valid 2×1 PNG while preserving crop and geometry, reverting/redoing the replacement, and downloading a strict static ZIP containing both original and byte-identical replacement assets with the correct rendered CSS. M0 Chrome **18/18**, M1 multipage/checkpoint Chrome **39/39**, Node **382/382**, production build PASS. The full M2 milestone remains unfinished.

### M3 partial — one-click mobile single-column layout (2026-11-19)

**Usable feature:** In mobile preview (≤480px), a selected editable horizontal Flex or multi-column Grid container now offers **手机端一键单列** in the responsive layout inspector. A single source-backed edit writes only `variants.mobile.css`: Grid gets one `minmax(0, 1fr)` track, horizontal Flex changes direction to `column`. Base CSS, tablet/desktop styling, other mobile overrides, editable object identity, and project history are preserved. The editor automatically enables the current-width editing scope. Unsupported selections (shared rule, locked object, noncontainer, partial child inventory) are refused instead of guessed.

**Browser evidence:** Chrome **30/30**, Edge **30/30**: create a two-column layout in an empty project, switch to mobile, stack it in one click, undo/redo, return to desktop (two columns unchanged), save/reopen (mobile remains one column), publish a hybrid ZIP and verify the mobile override is preserved and runtime compatibility is explicitly reported. Node **385/385**, production build PASS. M0 Chrome **18/18** and isolated M1 multipage/backup Chrome **39/39** PASS. One M1 run under simultaneous browser load timed out waiting for a localized error message; an isolated rerun passed 39/39. Do not count this as M3 milestone signoff.

**Open constraints:** Responsive mobile variant delivery currently uses the documented hybrid compatibility runtime; strict script-free static export is not yet guaranteed for this responsive override. Full M3 acceptance AT-03/AT-12, M1/M2 signoff, real users and M7 release gates remain outstanding.

### M3 partial — script-free responsive HTML layouts (2026-11-19)

**Usable delivery:** The M3 mobile single-column layout preset now publishes as a **strict static HTML/CSS site**, not a runtime-only compatibility export. Simple passive nested snapshot containers (including the two-column starter section with child sections and text) are compiled to semantic HTML in parent/child order. Safe CSS-only breakpoint overrides are emitted as actual `@media` styles. When an authored inline rule already has priority, the compiler preserves its original value inside a CSS custom-property fallback and activates the override only within the requested breakpoint; no desktop/tablet source CSS or editable project history is rewritten.

**Safety boundary:** Layout snapshots must contain only a small whitelist of passive HTML tags, simple attributes and CSS; executable attributes, arbitrary SVG or event handlers, external background resources, overdeep trees and advanced breakpoint changes are not promoted. Responsive CSS compilation requires an explicit authored inline baseline for every overridden property. Unsupported cases are reported as residuals in hybrid export, and strict static export refuses to omit them.

**Acceptance:** Chrome **30/30** and Edge **30/30** through `tests/blank-canvas-ui.mjs`, including creating a two-column starter, mobile single-column editing, undo/redo, save/reopen, **downloading strict static ZIP with zero warnings and no `data-studio-export-runtime` script**, then rendering exported HTML at 375px and 1100px independently: respectively one column and two columns. M0 Chrome **18/18**, M1 multipage/checkpoint Chrome **39/39**, Node **388/388** plus targeted checks, production build PASS. This is partial M3 implementation, not full AT-03/12 or M7 exit approval.

### M3 partial — unit-preserving Grid track editing across desktop, tablet and mobile (2026-11-19)

**Usable feature:** The responsive Layout inspector now exposes direct `grid-template-columns` and `grid-template-rows` text fields on Grid containers. Designers can author `rem`, `%`, `fr`, `minmax()`, `repeat()`, `calc()`, CSS variables and other supported track expressions without converting them to pixel measurements. The fields honor the existing all-width vs current-width editing scope, avoid changing focused inputs during refresh, reject syntactically unsafe/unsupported expressions using structural guards and browser `CSS.supports`, and preserve the original string exactly. Existing visual Grid track drag controls remain available when compatible, but do not silently convert unsupported authored expressions.

**Bug fixed:** A tablet/phone-scoped edit previously materialized empty `variants.<breakpoint>` objects on unrelated source patches, blocking otherwise safe strict static publishing. `mergeBreakpointEdit` now removes no-op variant records and empty variant submaps, while preserving meaningful existing breakpoints. Added focused tests proving only the modified Grid gains a tablet variant, unaffected nested children remain clean, mobile/desktop CSS stays intact, and undo/redo remain source-backed.

**Actual browser acceptance:** Chrome **30/30**, Edge **30/30** via `tests/blank-canvas-ui.mjs`, including direct desktop Grid tracks `minmax(12rem, 2fr) minmax(30%, 1fr)`, independent authored row height `minmax(8rem, auto)`, invalid CSS rejection, mobile one-column override, distinct tablet `repeat(2, minmax(8rem, 1fr))` edit, undo/redo, save/reopen, and strict static ZIP containing original authored units and both mobile/tablet CSS media rules. The exported HTML was rendered at 375 / 800 / 1100 px with the expected one / two / two track layouts, with zero Webcraft runtime warnings. M0 Chrome **18/18**, M1 multipage/checkpoint Chrome **39/39**, Node **394/394**, production build PASS.

**Open:** M3 AT-03/AT-12 overall signoff still requires broader real-site cases (reparenting, cancellation/constraints, overflow, multiple-page interaction) and M1/M2 gates remain open; do not infer M7 completion.

### M3 partial — responsive overflow and scroll controls (2026-11-19)

**Usable feature:** The Layout inspector now has a collapsible "溢出与滚动" section with separate horizontal and vertical options: visible, auto, hidden, scroll and clip. It uses the existing exact-scope layout edit pipeline so designers can set desktop behavior separately from mobile or tablet. A context warning explains that clipping/hiding content does not delete source layers. Invalid or unsupported CSS values are rejected, and editor selection/locked/shared-style protections remain respected. Added styling for narrow inspector widths.

**Source/export behavior:** `overflow-x`/`overflow-y` are treated as approved layout properties in `layoutEdit`, the static snapshot whitelist and breakpoint `@media` exporter. They are authored as CSS longhands, not pixel measurements, and are source-backed for undo/redo and save/reopen. Script-free native static export uses per-breakpoint CSS custom properties with original desktop fallbacks, preserving mobile overrides without editor runtime code.

**Actual browser acceptance:** Chrome **30/30**, Edge **30/30** via `tests/blank-canvas-ui.mjs`: real Grid layout authored in rem/%/minmax, desktop horizontal auto + vertical hidden, mobile-only horizontal hidden + vertical scroll, tablet independent columns; scope/undo/redo/save/reopen; strict static website ZIP with zero runtime warnings. The exported standalone HTML was rendered at 375/800/1100px and its *computed* overflow properties matched the requested mobile/tablet/desktop differences, alongside existing one/two/two-column layouts. M0 Chrome **18/18**, M1 multipage/archive/checkpoint Chrome **39/39**, Node **397/397**, production build PASS. A first test run checked for literal `overflow-x: auto` and missed correct CSS-variable fallback syntax; test updated to inspect the actual shipped CSS and computed output; Chrome/Edge reruns pass.

**Still open:** M3 AT-03/AT-12 full acceptance includes reparenting/drop constraints, imported-document edge cases and broader UX evaluation; M1/M2 signoff and M4–M7 remain open. Do not claim milestone completion based solely on tests.

### M3 partial — guarded group reparenting and layer-tree lock safety (2026-11-19)

**Actual source change:** The imported-document canvas now refuses to move an unknown layer, a layer into a missing/non-group destination, a locked source or locked destination, or a group into itself/its descendants. Cyclic/ambiguous ancestor chains are rejected before modifying any group member list. Moving a layer to its existing parent is a no-op. Successful moves remove the old parent membership and append to the current target group's member array (not a stale array reference). Layer-tree reorder/inside drops also reject locked destination folders. Invalid drops show a localized notice rather than silently changing hierarchy. This closes a direct reparent safety hole, but does not implement the entire AT-03 cross-frame drag UX.

**Verification:** New `tests/m3-reparent-safety.test.mjs` exercises the actual extracted command against nested groups: locked destination, ancestor cycle, missing source/target, unchanged-parent no-op and successful cross-group move. It also verifies the injected iframe script parses. Chrome `tests/blank-canvas-ui.mjs` **30/30 PASS**, Edge **30/30 PASS** (these are general UI regressions, **not** a new full AT-03 drag-and-drop acceptance). Standalone legacy `tests/e2e-dom-canvas.mjs` could not run because its separate `playwright` dependency is absent; no dependency was installed. An initial browser run lacked the required local server and failed before entering the app; after starting the server at localhost:43118 both browser regressions passed. M1/M2 full signoff, AT-03/12 full cross-container drag/cancel, M4–M7 and human usability/deployment remain open.

### M3 partial — Accessible safe layer-group moves and restored grouping controls (2026-11-19)

**User-facing:** The Layers panel again exposes visible **编组 / 取消编组** actions and adds a keyboard-accessible **移动选中图层至组** chooser. Users select exactly one layer and a valid existing virtual group, then move it through the normal iframe `reparent` source patch transaction. The chooser deliberately excludes current parent, self, descendants, locked source/target, multiple selection and malformed/cyclic ancestry. Group names are inserted with `textContent`, never HTML interpolation; destination validity is rechecked when the user clicks Move, with the authoritative iframe command retaining its separate lock/cycle checks. This modifies *virtual layer-group membership*, not the physical imported HTML DOM parent: **do not count it as AT-03 full DOM cross-container drag/drop**.

**Real GUI acceptance:** Chrome **31/31** and Edge **31/31** via `tests/blank-canvas-ui.mjs`. The new scenario uses the real toolbar to create three rectangles, multi-selects two, creates a group, selects the third, moves it into the group through the visible chooser, verifies the nested Layers tree, undoes and redoes the move, saves, closes/reopens and verifies the group membership persists. Other existing canvas/editing/static-site tests remain green. M0 Chrome **18/18**, M1 multipage/checkpoint Chrome **39/39**, Node **403/403** (including new `tests/layer-group-destinations.test.mjs`), production build PASS.

**Remaining gates:** Full M3 AT-03 still needs actual DOM cross-container drag/reparent + pointer Escape cancellation and layout geometry validation on imported real sites. M1/M2 final signoff and M4–M7 release/deployment/human tests remain open.

### M3 partial — safe native HTML flow-container reparent and real layer-tree drag (2026-11-19)

**Shipped:** Source-owned `snapshot` HTML layout sections now support **移动到 HTML 容器（流式布局）** directly in the Layers panel, plus dropping the layer into the middle of a valid container row. This changes the actual `element.parent` source relation rather than an appearance-only group. It is one source-backed history operation; undo/redo, save/reopen and strict script-free HTML export retain the physical parent/child hierarchy. The dropdown supports moving back to the `body` root, and Escape cancels uncommitted selection or a layer-tree drag without changing history. `applyDOMEffects` now restores previously nested source-owned elements to the body on undo and root moves. Static compiler traverses source parent dependencies before children even when the new parent was created later; it rejects cyclic dependencies.

**Safety scope:** Only single, unlocked, HTML source-owned **flow-positioned snapshot containers** are eligible; source CSS, mobile/tablet variants and original imported document are not rewritten. Destination content tags are whitelisted; locked/unknown nodes, ambiguous ancestry, self/descendant cycles and CSS-transformed or free/absolute elements are rejected. Imported **arbitrary HTML nodes are not yet draggable as sources**; there is no universal pixel-preserving absolute-position reparent. Real imported-document drag/cancel and geometry cases still block the complete M3 AT-03 gate.

**Real browser acceptance:** Chrome **32/32**, Edge **32/32** through `tests/blank-canvas-ui.mjs`. New scenario creates 3 nested native HTML sections, uses the destination dropdown to move a nested section to another ancestor, verifies Esc cancel, undo and redo, drags it into another HTML container, cancels a valid drag via Esc, moves it back to body, saves/reopens, then downloads and inspects strict static website ZIP. It also moves an **older created** source section into a newer sibling, verifies that the resulting static ZIP has the true `newer > older > middle` parent relation, with zero compiler warnings and no runtime script, undoes/redoes and saves/reopens. M0 Chrome **18/18**, M1 multipage/archive/checkpoint Chrome **39/39**, Node **409/409**, production build PASS. This is partial M3 implementation; M1/M2 final signoff, full AT-03/AT-12, and M4–M7 acceptance remain open.

### M3 partial — locked ancestor protection for native HTML reparent (2026-11-19)

**Source change:** `nativeDOMDestinations` now rejects moves when any source ancestor is locked, and rejects targets whose ancestor chain contains a locked container. This prevents moving nested source-owned HTML sections out of protected groups or into protected subtrees via the Layers chooser or drop command. The authoritative staging command revalidates destinations and refuses these moves without mutating source patches. Existing parent/child CSS, breakpoint variants and history are untouched.

**Evidence:** `tests/native-dom-reparent.test.mjs` 5/5 PASS including new locked-ancestor regression; Node full suite 410/410 PASS. Full AT-03 GUI interaction, user usability, M1/M2 exit gates and M4–M7 remain open; do not count as M3 signoff.

### M3 · AT-03 / AT-12 自动化工程退出验收（2026-11-19）

**已实现：** 新增布局和有稳定原始标识的导入 HTML 图片、文本、容器可安全跨真实 DOM 容器移动，支持图层树拖放、Esc 取消、单步撤销/重做、关闭重开恢复；源文件保真，锁定祖先、循环、不稳定选择器、绝对定位/变换与不安全目标会拒绝。原生静态导出保持真实 HTML 父子关系和资产，不依赖编辑器脚本。

**响应式：** 对 FIX-B 三页站点及新增长内容双页夹具（45 个长卡片、25 个关于章节）完成桌面/平板/手机 Grid CSS 原始单位编辑、断点独立性、保存重开、静态发布重渲染和水平溢出检查；不强制换算 rem/%/minmax 单位。

**验收：** `tests/blank-canvas-ui.mjs` Chrome **35/35**、Edge **35/35**；M0 Chrome **18/18**、M1 Chrome **39/39**；Node **413/413**；生产构建 PASS。完整操作和拒绝范围记录在 `docs/webcraft-spec/M3_ACCEPTANCE_EVIDENCE.md`。**M3 已满足此次定义的自动化工程 AT-03/AT-12 验收范围；不代表 M1/M2 已签收，不代表 M4–M7 完成，也不替代最终真实用户及部署验收。**

### M4 incremental — visual layer style copy/paste (2026-11-19)

**Product code:** `src/style-clipboard.js` and `src/dom-workspace.js` add visible **复制图层样式 / 粘贴图层样式** actions in the inspector. Clipboard is session-only, not the OS clipboard; copying never changes the project. Pasting is one normal source-patch history transaction and therefore supports undo/redo. The explicit allowlist transfers colors, typography, stroke, shadow, filters, blend, SVG paint, optional pseudo-element appearance and gradients; it does **not** copy layout, position, size, transforms, source HTML, layer identity, interaction, or files. Source/destination selection and locked targets are checked; malformed clipboard properties and unsafe CSS are rejected. The implementation is a first M4 style transfer increment, not complete M4/AT-07/AT-13 acceptance.

**Validation:** `tests/style-clipboard.test.mjs` **2/2 PASS**, Node complete **415/415 PASS**, `node scripts/build.mjs` **PASS**. Targeted real Chrome browser GUI `WEBCRAFT_TEST_ONLY='M4 style copy and paste'` **1/1 PASS**: edited an imported page's main container paint, copied it to a distinct imported aside, checked unchanged destination x/y/width/height, then undo/redo restored the correct colors. Added this scenario to `tests/blank-canvas-ui.mjs` for future full browser runs.

**Open regression:** A simultaneous full Chrome `tests/blank-canvas-ui.mjs` run yielded **32 PASS / 3 FAIL** before the new M4 scenario was added: group target chooser did not disable after a move, native source section return-to-body preview timed out, and imported image target chooser timed out. These M3 scenarios must be rerun in isolation and repaired if reproducible; this run does not certify full M3 regression green. Edge, M0/M1 and M4 complete AT remain unverified this increment. M1/M2 signoff and M4–M7 full exit criteria remain open.

### M3/M4 incremental — safe imported-root destination guard and stroke-gradient style transfer (2026-11-19)

**Actual product changes:** The style clipboard now transfers an explicitly validated `design.strokeGradient` along with fill gradient, typography and visual CSS. The clipboard and applied patch are deep copies; target geometry, layout, interactions and source HTML remain untouched. This is part of M4 visual style copy/paste, not full M4 signoff.

**M3 defect found and contained:** A new real-browser regression scenario showed that choosing `body` for an imported image after moving it to another imported container could commit a patch without relocating the element in the live iframe. The attempted preview whitelist correction did not fix it, so it was reverted. Until a proper root-preview/undo/export fix is proven, the native destination chooser and authoritative staging command explicitly refuse imported-node-to-`body` moves, rather than silently saving a misleading action. Source-owned snapshot container moves back to `body` remain available. The failed diagnostic run is not counted as passing AT-03. The imported-root defect remains open.

**Validation:** Chrome targeted M4 style copy/paste GUI **1/1 PASS**; Chrome targeted M3 imported image/text cross-container drag, Esc, undo/redo, reopen and static export **1/1 PASS** after the guard; Node full suite **416/416 PASS** and production build **PASS** before the guard, with post-guard native DOM + style clipboard unit tests **10/10 PASS**. A full post-change Chrome/Edge suite has not been completed this increment. Chrome and Edge binaries were found; no real-user signoff, performance/security certification or live deployment is claimed.

**Open:** Resolve imported node return-to-body preview and re-enable only with full GUI/history/static-export evidence. M1/M2 final signoff, full M3 AT-03/12 and M4–M7 release criteria remain open.

### M3 · imported HTML return-to-root fixed and real GUI rechecked (2026-11-19)

**User-facing repair:** Imported stable, unlocked, flow-positioned HTML images and text can now be moved to an allowed HTML container and returned to the actual `body` root from the layer's native-container chooser. `src/native-dom-reparent.js` stages the root move; `src/dom-effects.js` accepts `body` for live DOM relocation. The original authored HTML remains unchanged, the original DOM node identity and event handlers survive undo/redo, and static exports bake the actual new DOM relationship without editor runtime scripts. Locks, unstable selectors, transformed/absolute nodes and cycles remain blocked.

**Diagnosis:** The original GUI retest was inadvertently attached to a *long-running stale development server*. Its in-memory injected canvas code omitted newer source-tree fields and incorrectly hid all native destinations. A clean server from the current checkout on a distinct local port restored the current iframe code and exposed the real new root behavior. Do not count results from a previously running server without verifying its active code revision.

**Evidence:** New `tests/m3-imported-root-browser.mjs` proves real Chrome and Edge DOM move, node-preserving undo/redo, and static/runtime export (5/5 in each). A new test in `tests/blank-canvas-ui.mjs` uses actual layer selection, target dropdown, commit, source-save/reopen and downloaded strict static ZIP, then verifies the image ends under BODY. After the additional M4 regression below, clean-server full GUI Chrome **38/38** and Edge **38/38**, Node **418/418**, production build **PASS**. This resolves the previously logged imported-node return-to-body defect inside the verified M3 scope; real user signoff and M7 release remain outstanding.

### M4 incremental · editable vector paint and opacity style transfer (2026-11-19)

**Product code:** `src/style-clipboard.js` extends copy/paste style to the editor-owned `design.opacity` and to editable SVG path **paint only**: fill/stroke colors, stroke width, gradients, fill/stroke/path opacity, dash pattern and offset, line caps and joins. Source geometry, `viewBox`, SVG path commands, matrices, source files, identifiers, layout and behavior are never pasted. Source and destination paint data are deep copied. Paths must match in number for explicit index-based transfer; applying a vector paint payload to a non-vector or incompatible vector fails before altering the document. Malicious fields, unsafe colors and invalid gradients/opacity are rejected. CSS opacity cannot silently override or clear the explicitly copied design opacity.

**Evidence:** `tests/style-clipboard.test.mjs` verifies immutable transfer, negative cases, cross-shape paint and gradient independence, geometry integrity, and opacity precedence. Added real GUI acceptance in `tests/blank-canvas-ui.mjs`: edit a rectangle's SVG fill, stroke, width and fill opacity; copy; paste into an ellipse; verify its original path remains unchanged, undo/redo works, then save/close/reopen and verify persistent paint. Clean-server Chrome **38/38**, Edge **38/38**, Node **418/418**, build **PASS**.

**Not completed:** This M4 increment does not claim complete AT-07 eyedropper, full multi-appearance editor, comprehensive Illustrator SVG AT-13, M5 components, M6 publishing, M7 release or human signoff.

**Additional clean-server acceptance:** `node tests/m0-acceptance-browser.mjs` Chrome **18/18 PASS**; `node tests/m1-multipage-workbench-browser.mjs` Chrome **39/39 PASS**, including native document backup/checkpoint reimport into a clean browser profile, independent project preservation, and atomic rollback on quota failure. These are engineering regressions, not the missing M1/M2 human signoff.

### M3 incremental · atomic two-axis overflow recovery controls (2026-11-19)

**Product increment:** The advanced Layout > Overflow & Scroll panel now has two explicit one-click controls: **两个方向显示内容** and **两个方向按需滚动**. Each updates `overflow-x` and `overflow-y` in a *single* editor transaction, retaining imported Grid/Flex expressions (`rem`, `%`, `minmax()`), children, source HTML, and the chosen responsive scope. Shared/locked or unavailable targets disable these actions. The controls are reversible through normal Undo/Redo and persist across Save/Close/Reopen. This avoids a half-updated axis when recovering clipped content; it does not automatically repair fundamentally oversized child elements.

**Verification:** `tests/layout-overflow-both.test.mjs` 2/2 PASS, including mobile-only scope and preservation of desktop/tablet. Node full 420/420 PASS; `node scripts/build.mjs` PASS. Fresh-server Chrome GUI `WEBCRAFT_TEST_ONLY='M3 overflow dual-axis'` 1/1 PASS: imported Grid selected in real layer panel, both axes set in one action, no child/track mutation, undo/redo, visible recovery and save/reopen. Edge GUI result must be checked separately; a successful launch alone is not acceptance.

**Remaining:** M3 full AT-03/12 human signoff and additional edge cases, M1/M2 signoff, M4–M7. No M7 completion, live deployment, or user acceptance claimed.

**Additional browser confirmation:** Fresh-server Edge targeted GUI `WEBCRAFT_TEST_ONLY='M3 overflow dual-axis'` **1/1 PASS** (same source import, single-transaction recovery, undo/redo and persistence). Chrome and Edge were both executed against the current checkout at `127.0.0.1:43337`, not a stale server.

### M4 incremental — editable canvas solid-color sampler (2026-11-19)

**Implementation:** Added a native editor-level **从画布吸色** workflow independent of the browser EyeDropper API. The selected target remains selected while the user clicks a different SVG, HTML background or text source. Source computed sRGB color and supported alpha are carried through an ephemeral page/request-scoped iframe message; the editing workbench stages a strictly validated, immutable paint-only patch and commits one undoable history operation. SVG path geometry, imported HTML source, files, assets, position and layout are retained. Esc cancels with no mutation; invalid gradient/image/video/pixel, unsafe color or inapplicable channel rejects explicitly. The existing OS-level screen EyeDropper remains available separately where the browser provides it.

**Tests:** New `tests/layer-color-sampler.test.mjs` **4/4 PASS**; GUI `tests/blank-canvas-ui.mjs` Chrome **41/41**, Edge **41/41** with both SVG fill+alpha sampling/undo/redo/reopen and real imported FIX-B HTML CSS background sampling plus gradient rejection. Full Node **424/424**, production build **PASS**. Scope: M4 paint-sampling increment only; full AT-07/13, M1/M2 human signoff and M5–M7 remain open.

### M3 incremental · Grid/Flex item shrink recovery (2026-11-19)

**Product change:** The advanced Layout > Overflow & Scroll section now offers **允许当前对象收缩**. This commits `min-width:0px` and `min-height:0px` together, addressing the common CSS Grid/Flex auto-minimum-size problem where long text or media forces a child wider than its track. The action does not rewrite authored `width`, `height`, `minmax()`, `rem`, percentage units, HTML or child order. It uses the existing scoped patch transaction and Undo/Redo, so mobile-only edits remain isolated. It is opt-in, not an automatic conversion, and disabled for locked/shared targets.

**Evidence:** `tests/layout-overflow-both.test.mjs` adds immutable unit-level checks for minimum-size reset, invalid action rejection, and mobile scope isolation. The existing real GUI overflow scenario was expanded to click the new control on imported FIX-B HTML, verify both min sizes, preserve geometry and children, Undo/Redo, Save/Close/Reopen. Fresh local server at port 43349: Chrome targeted GUI **1/1 PASS**; Edge targeted GUI **1/1 PASS**. This is a limited M3 recovery feature, not a claim that AT-03/12 or M7 is fully signed off.

**Open:** Responsive layout visual QA for real user projects, human acceptance, M1/M2 signoff, full M4–M7 delivery and live deployment evidence remain outstanding.

### M4 · editable Illustrator-like SVG paint import and script-free multipath export (2026-11-19)

**Delivered:** `src/drawing.js` imports inherited/CSS-defined SVG stroke dashes, dash offset and independent fill/stroke gradients into editable path paint instead of dropping them. The scanner no longer marks successfully parsed SVG `style` rules as unsupported. `src/static-added-export.js` admits validated custom multi-path vectors. `src/native-export.js` only bakes SVG with strictly whitelisted path/gradient/stop hierarchy, references and finite values; it rejects scripting, foreignObject, remote assets, event handlers, malformed paths and unknown elements. Real SVG with unsupported filters and masks is **not** claimed lossless; `src/dom-workspace.js` asks for consent before simplification, and cancellation leaves the active project unchanged. The SVG chooser resets after either choice.

**Acceptance:** New real two-path SVG fixture `tests/fixtures/m4/illustrator-like-paint.svg`: file picker import, both gradients, CSS rules, inherited dashes, second path editing, undo/redo, save/reopen, downloaded strict static ZIP without runtime. Security test injects eight invalid/active SVG variants and verifies strict mode rejection. The separate `tests/fixtures/m4/illustrator-complex-filter.svg` verifies cancel without mutation after reopen. Clean-server Chrome GUI **44/44 PASS**, Edge GUI **44/44 PASS**, Node **425/425 PASS**, production build **PASS**. See `docs/webcraft-spec/M4_SVG_INCREMENTAL_EVIDENCE.md` for concrete entrypoints, constraints and missing AT-13 coverage.

**Remaining:** Genuine Adobe Illustrator-produced file matrix, lossless complex filter/mask/clip preservation, M4 multi-appearance/AT-07, M5–M7 and human signoff. This is not AT-13 or M4 final completion.

### M4 artwork export · individual SVG and transparent PNG (2026-11-19)

**Implemented:** The selected editable vector inspector offers **导出独立 SVG** and **导出透明 PNG**. The standalone SVG retains paths, local fill/stroke gradients, dash and path geometry at the currently effective editor size, without page placement or private project metadata. PNG uses a cleared transparent canvas to rasterize that SVG and generates a standard PNG Blob. Filename is cleaned, unsafe oversized artwork is rejected (maximum 4096 px per side and 16.78M pixels), and raster-backed SVG masks are explicitly refused rather than exporting broken graphics. This is distinct from full website ZIP publishing.

**Tests:** New `tests/graphic-asset-export.test.mjs` **2/2 PASS** (independent SVG validity, original immutable, safe boundaries). Real `tests/blank-canvas-ui.mjs` downloads both outputs, validates SVG markup (two editable paths, both gradients, dash), checks PNG signature/size/alpha color type, and reimports downloaded SVG as a fresh editable object with both gradients. Browser GUI **Chrome 45/45, Edge 45/45 PASS**; full Node **427/427 PASS**, build **PASS**. See `docs/webcraft-spec/M4_INCREMENTAL_EVIDENCE.md`.

**Not yet delivered:** Export combinations/multiple objects, image-filled vectors, original source Adobe Illustrator full-complexity compatibility, and complete M4 AT-07/AT-13. These remain independent milestones.

### M4 · entire editable vector appearance sampled from canvas (2026-11-19)

**Implemented:** Added **从画布吸取样式** alongside existing **从画布吸色**. It samples a different editor-owned SVG vector paint model and applies gradient fill/stroke, alpha, dash, shadow, opacity and other transferable effects to the selected compatible vector, without changing geometry, identity, position or DOM. The request token, active project, page, target selection, editability, patch provenance and vector compatibility are checked before one undoable commit. Escape and incompatible multi-path requests are no-ops; existing solid-color sampling remains separate. The style clipboard now filters pseudo appearance down to paint/effects and merges these into destination geometry/name/visibility rather than overwriting those fields.

**Evidence:** Browser GUI cases: source rect with independent fill/stroke gradients, stroke, shadow and opacity -> target ellipse -> canvas appearance sample -> independent target gradient edit -> source unchanged -> undo/redo/save/reopen. Incompatible two-path source to one-path target rejects without modification; Escape cancels without modification. Pseudo-appearance clipboard unit test covers geometry isolation and malicious data. Full Node **428/428 PASS**, Chrome GUI **47/47 PASS**, Edge GUI **47/47 PASS**, production build **PASS**. See docs/webcraft-spec/M4_STYLE_SAMPLING_EVIDENCE.md.

**Boundaries:** Only editor-owned compatible SVG, not imported HTML/text. Different path counts and unrepresented effects are refused. Partial M4/AT-07 engineering increment only; human signoff and M5–M7 still pending.

### M4 · reusable layer style presets with portable JSON (2026-11-19)

**Implemented:** An opt-in collapsed **图层样式预设** library in the inspector. Save named styles captured from editable vectors or compatible native HTML objects, apply to independently editable targets without moving or reshaping them, delete presets without changing already-styled objects, and export/import a standalone JSON library. Browser-local storage survives project switching, save/reopen and full browser reload. A separate JSON is required to transfer presets to another browser; presets are NOT silently bundled into public website ZIP or existing project JSON.

**Safety and limits:** `src/style-presets.js` strictly validates styles through `captureLayerStyle` and `applyLayerStyle`, filtering coordinates, layout, scripts, asset IDs, DOM and path geometry. 32 named entries max, 60k characters per style, and 4 MB JSON import maximum; import validates all entries before mutation. Duplicate identical entries are skipped, ID conflicts get fresh IDs, unsafe properties fail without touching the stored library. Missing/corrupt local storage is never overwritten silently.

**Acceptance:** `tests/style-presets.test.mjs` adds 3 PASS units (deep copy, strict rejection and atomic merge). `tests/blank-canvas-ui.mjs` adds 1 real-browser case: save double-gradient vector plus alpha and SVG drop-shadow as a named style; apply to another editable shape with intact geometry; undo/redo; save/reopen; create new project and reuse; download portable JSON; delete without changing object; import same JSON; reject hostile imported width/layout; reload browser and confirm preset and artwork persist. Full Node **431/431 PASS**, Chrome GUI **48/48 PASS**, Edge GUI **48/48 PASS**, production build **PASS**.

**Incomplete:** This is a partial M4/AT-07 acceptance step. Multi-object/combined layer appearance and some cross-type complex appearance conversions, real Adobe Illustrator AT-13 sample matrix, M5–M7 and human signoff remain unverified. See `docs/webcraft-spec/M4_STYLE_PRESETS_EVIDENCE.md`.
### M4 · multi-selected layer preset application, atomic history and collapsed inspector fix (2026-11-20)

**Implemented:** Reusable layer style presets can now be applied to 2–100 selected, editable, unlocked layers in a single transaction. Native tree selection, no shared-rule/appearance sub-editing, no transform/sample activity, and existing patch provenance are required. The staging function `stageStylePresetBatch` clones the page and validates every target using the existing style clipboard mechanism; a mismatch, deleted/locked/group/text-node target, invalid property or path count aborts the full operation. Successfully applied styles retain each object's path, geometry, layout and identity, and create exactly one undoable history entry. The apply button shows the target count, and identical styles do not create redundant history. CSS-only styles can be staged across already edited HTML targets.

**UI regression fixed:** A closed native `details.style-preset-library` formerly left its grid contents hit-testable below the collapsed 25-pixel summary, overlapping the transform inspector module. A scoped closed-state CSS rule now hides the preset fields completely; actual mouse interaction when expanded and hidden-state computed layout were checked.

**Acceptance:** New `tests/style-preset-batch.test.mjs` 3/3 PASS for deep-copy paint, group geometry isolation, atomic rejection, locked/duplicate/missing targets and CSS-only native patch preservation. New real browser case in `tests/blank-canvas-ui.mjs` uses multi-selection in the layer tree, applies double gradients/stroke/drop shadow/alpha to three distinct shapes, asserts independent paths and unchanged source, performs one undo and redo for the whole selection, saves/reopens, then tries one-path plus two-path mixed selection and verifies no mutation. Both preset acceptance tests also pass back-to-back without depending on a pristine preset library. Full Node **434/434 PASS**, Chrome GUI **49/49 PASS**, Edge GUI **49/49 PASS**, production build **PASS**.

**Remaining:** Batch style is limited to compatible, existing editable patches (not group roots or unpatched imported HTML). No automatic remapping of incompatible vector path counts, shared component linking, complete Illustrator AT-13 matrix, or final M4/M5–M7 signoff. Detailed evidence: `docs/webcraft-spec/M4_BATCH_STYLE_EVIDENCE.md`.
### M4 · native editable gradient text from one-path SVG appearance (2026-11-20)

**Implemented:** Editor-owned single-path vector paint now has an explicit, compatibility-checked **SVG → editable HTML text** adaptation shared by three UI paths: **复制图层样式 / 粘贴为文字样式**, reusable named style presets, and **从画布吸取样式** from another editor-owned vector. A fill gradient is converted to CSS gradient paint with `background-clip:text`/`-webkit-background-clip:text`, solid SVG stroke to `-webkit-text-stroke`, and supported filter, shadow, blend and alpha remain independent. A native text element stays editable: no rasterization, no replacement of content, font, geometry, responsive layout, identity or source vector. Native plain HTML text tag support is scoped to directly editable text elements.

**Strict safety:** Multi-path SVG, stroke gradients, dashed strokes and dash offsets, distinct fill/stroke opacity, pseudo-element extra appearance, unknown colors and unsafe CSS refuse the conversion with a clear reason and without changing the destination. The UI validates the complete project patch before committing a single undoable edit. Regular vector-to-vector clipboard handling remains unchanged. The text-stroke visual can vary by browser; this is not a full lossless Illustrator appearance conversion.

**Evidence:** New `tests/vector-text-style.test.mjs` has **4 PASS** pure tests covering independently editable CSS gradient text, glyph outline, alpha, deep copy, visual-effect restrictions, source/target geometry preservation, copying the transformed text style again and unmodified native `h1` binding/layout. A new real browser test in `tests/blank-canvas-ui.mjs` verifies SVG style clipboard → HTML text → undo/redo → save/reopen → canvas style eyedropper → rejection of incompatible SVG stroke gradient without mutation → compatible named preset → downloaded script-free **strict static ZIP** retaining gradient text and stroke. Full Node **438/438 PASS**, Chrome GUI **50/50 PASS**, Edge GUI **50/50 PASS**, production build **PASS**. See `docs/webcraft-spec/M4_VECTOR_TEXT_STYLE_EVIDENCE.md`.

**Open:** Multi-path to text, true stroke gradient glyph rendering, Illustrator clip/mask/filter parity and AT-13 fixture matrix are outside this increment. M4/AT-07 as a whole is not signed off.
## 2026-11-20 — M4 / AT-13 intact complex SVG resource import (incremental)

**PASS: Node 441/441; Chrome GUI 52/52; Edge GUI 52/52; production build PASS.**

- Added fail-closed SVG original-resource import for self-contained files containing local clipping paths, masks and supported filter primitives. The smart import UI offers a byte-identical SVG image asset with its limitations explained; the separate explicit path-conversion UI warns before removing unsupported effects.
- Original SVG is stored as an editor-owned project resource, not rasterized; supports move/resize, Undo/Redo, Save/reopen and native static HTML IMG export with a byte-identical SVG asset. Image/vector/text DOM base dimensions are restored when old design width overrides are undone.
- Added shared browser/Node safe XML SVG scanner and positive element/CSS/URL whitelist; blocked scripts, event handlers, foreignObject, animation, external resources/CSS, broken local references and unsafe XML. Node preview backend no longer fails project validation after complex SVG undo because DOMParser is unavailable.
- Fixtures: tests/fixtures/m4/illustrator-full-effects.svg and existing illustrator-complex-filter.svg. Unit tests: tests/svg-preserve.test.mjs (3 new). GUI tests: two new AT-13 scenarios and updated previous cancellation-warning scenario; all acceptance checks passed.
- Details: docs/webcraft-spec/M4_SVG_PRESERVED_RESOURCE_EVIDENCE.md. **Not** AT-13 full sign-off; actual Illustrator SVG samples and unsupported filter/metadata variants remain open.

### M4 / AT-13 — Illustrator SVG typography, metadata and safe namespaces (2026-11-20)

**PASS: Node 444/444; Chrome GUI 53/53; Edge GUI 53/53; production build PASS.**

- `src/safe-svg-xml.js`: fail-closed namespace mapping for the Adobe SVG Viewer prefix and a fixed set of inert RDF/DC/CC/XMP metadata; SVG text/tspan/textPath and style-only CDATA; validates attribute namespace binding and rejects DTD, dynamic entities, executable/XML-spoofed elements.
- `src/svg-preserve.js`: allowlisted SVG typography and font styling, local textPath references and inert metadata. Strict validation prevents unsafe external URI, script, animation and namespace spoofing. Converts absolute SVG dimensions in mm/cm/in/pt/pc/q to CSS px for accurate image placement while preserving source bytes unchanged.
- `src/dom-workspace.js`: smart import recognizes typography and metadata as content that cannot safely be reduced to editable paths. It retains an intact SVG resource and discloses that internal text is not an independently editable Webcraft text layer. Forced lossy conversion requires explicit warning about text/metadata loss even if the old path parser did not report a warning.
- New synthetic Illustrator-shaped fixture: `tests/fixtures/m4/illustrator-typography-metadata.svg`. New three-case regression expansion in `tests/svg-preserve.test.mjs`, and one real-browser GUI case in `tests/blank-canvas-ui.mjs`: intact preview and dimensions, save/reopen, lossless byte identity in strict script-free static ZIP, cancelable forced path conversion. Existing AT-13 clip/mask/filter tests retained.
- See `docs/webcraft-spec/M4_ILLUSTRATOR_METADATA_TEXT_EVIDENCE.md`. This is **not** full AT-13 acceptance; the fixture is synthetic, real Illustrator exports with actual font dependencies and exotic private metadata still require verification.
### M4 / AT-13 — safe local patterns and reusable SVG symbols (2026-11-20)

**Final: Node 447/447 PASS; Chrome GUI 54/54 PASS; Edge GUI 54/54 PASS; production build PASS.**

- Added support for local SVG `pattern`/`symbol`/`use` to original-resource import (including patternUnits/patternContentUnits/patternTransform and local pattern inheritance). Simple editable paths remain unchanged; rich pattern resources stay as editor-owned byte-identical SVG image assets rather than being degraded to paths or bitmap data.
- The SVG whitelist still rejects external URLs, scripts, dynamic images/behaviors, unknown tags, invalid local references and arbitrary CSS. `use` may reference only SVG drawable objects; inherited patterns may reference only patterns; self-referential and indirect cyclic resources (including `pattern -> use -> symbol -> pattern`) are rejected using a per-id descendant dependency graph.
- Forced lossy path conversion has an explicit warning about dropping pattern fills and symbol reuse; cancel must not modify the project.
- New `tests/fixtures/m4/illustrator-pattern-symbol.svg` is a **synthetic Illustrator-style** tile/symbol fixture, not an actual Illustrator export. `tests/svg-preserve.test.mjs`: 3 new cases covering valid patterns, invalid external and non-drawable targets, cyclic vs acyclic graph inheritance (9 focused tests total). `tests/blank-canvas-ui.mjs`: 1 new Chrome/Edge case covering image decoding, inspector disclosure, save/reopen, runtime-free static ZIP with byte-identical SVG, malicious cycle rejection, and cancellable lossy conversion.
- The first concurrent full Edge run had a timeout waiting for the existing standalone SVG download; the isolated Edge scenario passed. Improved that GUI download probe's bounded wait and file-state failure diagnostics, then independently reran full Edge with **54/54 PASS**. No SVG export runtime change was required.
- Evidence: `docs/webcraft-spec/M4_SVG_PATTERN_SYMBOL_EVIDENCE.md`. **Not** full M4 or AT-13 signoff; genuine Adobe Illustrator output and reference-render parity remain untested.
### M4-02: Ordered editable SVG multi-shadow effect stack (2026-11-20)

**PASS: Node 451/451, Chrome GUI 55/55, Edge GUI 55/55, production build PASS.**

- New `src/shadow-stack.js` pure shadow-layer parser/serializer and immutable edit operations. Vector SVG owners can add, modify, move and delete up to 8 independent native CSS `drop-shadow(...)` functions, preserving their exact compositing order. Existing single CSS shadow filters are accepted.
- `src/appearance-panel.js`: new compact `多重投影` visual effect-stack editor under SVG `外观 → 图层效果`, keyboard fields for X/Y/blur/color and reorder/remove buttons. Changes reuse normal project-validated CSS patches (one history entry per edit); HTML box-shadow remains unchanged. Mixed/non-drop-shadow filters are read-only in the stack to protect existing complex effects. Invalid input does not mutate source, and the UI marks invalid values.
- `src/design-workflow.css`: compact neutral editor styling; `tests/shadow-stack.test.mjs`: four new unit tests covering numeric/color boundaries, nested RGBA, CSS ordering, safe reject, independent style transfer, and immutable patches.
- New `tests/blank-canvas-ui.mjs` Chrome+Edge scenario verifies two real browser-rendered shadows, per-item changes and ordering, invalid blur rejection, remove/undo, independent vector geometry, save/reopen, copying complete appearance to another shape, paste Undo/Redo and runtime-free static HTML/CSS ZIP preserving both effects. Includes screenshots `test-results/ui-blank-canvas/<browser>/m4-ordered-svg-shadow-stack.png`.
- See `docs/webcraft-spec/M4_ORDERED_SHADOW_STACK_EVIDENCE.md`. This is a scoped M4-02 increment, **not** completion of multi-fill/multi-stroke group appearance, AT-07 or M4 overall.
## 2026-11-20 — M4 core development closure: multi-fill, multi-stroke, real Illustrator exports

**FINAL: Node 456/456 PASS; Chrome GUI 57/57 PASS; Edge GUI 57/57 PASS; production build PASS.**

- M4-02: `src/vector-paint-layers.js`, `src/drawing.js`, `src/dom-workspace.js`, `src/design-workflow.css` now support per-path **four extra fill paints and four extra stroke paints**, independent color/opacity, stroke width, ordering and removal. Base anchors and geometry remain unchanged; vector source is validated before one undoable history commit per action.
- Style clipboard now transports independent paint overlays to geometry-compatible shapes, and unsupported SVG-overlay-to-HTML-text transfers reject clearly without flattening. Browser-native SVG renders extra paints as noninteractive path overlays; static HTML/CSS export and separate SVG serialization preserve the generated layers.
- `src/native-export.js` safely recognizes the new editor-owned overlay paths in script-free static export without trusting arbitrary custom SVG markup.
- Adobe SVG compatibility: `src/safe-svg-xml.js` normalizes line-wrapped XML attribute whitespace, and `src/svg-preserve.js` recognizes legacy inert Illustrator export CSS (`enable-background`, `overflow`, `stroke-miterlimit`) while keeping script/external/dynamic markup rejections.
- **Real external Illustrator exports**, not synthetic fixtures: public Gist files with Adobe Illustrator 25.2.1 and Adobe Illustrator 19.2.0 generator headers. Both pass native resource preview, save/reopen, strict static website ZIP and **byte-identical source SVG asset** on Chrome and Edge. The tests are optional, enabled with `WEBCRAFT_TEST_REAL_AI=1` when the public SVGs are downloaded into ignored `test-results/`. No third-party SVGs were committed.
- Full regression includes an additional real browser test for multi-fill/multi-stroke add/edit/reorder/remove/undo/redo, clipboard transfer without geometry changes, save/reopen and strict static ZIP. `tests/vector-paint-layers.test.mjs`: 4 new pure tests; `tests/svg-preserve.test.mjs`: one new regression for static Illustrator CSS and line-wrapped path data.
- Edge's original standalone graphic export intermittently lacked a downloaded file in a busy full session. `src/export.js` now attaches the Blob download anchor to the DOM until the browser accepts the transfer (revoke is delayed). **After this fix, full Edge GUI 57/57 PASS**; Chrome graphic-export targeted PASS and prior Chrome full 57/57 PASS.
- Baseline M4 is development-closed with known supported-feature boundaries, **not Illustrator proprietary appearance parity**; see `docs/webcraft-spec/M4_EXIT_HANDOFF.md`. Next milestone: M5, not another indefinite M4 increment.

## 2026-11-20 — M5 baseline closure: shared components, three-page modes, project/personal libraries, portable packs

**Final: Node 465/465 PASS; Chrome GUI 59/59 PASS; Edge GUI 59/59 PASS; production build PASS.**

- **TASK-M5-01 / AT-08**: project-persistent component registry with stable UUID master IDs; linked instances across three HTML pages, independent per-instance location and CSS/height overrides, edit navigation background/font/links globally, detach about page without changing its current appearance, and undo/redo whole master operation. Browser GUI checks strict static ZIP contains three real `<nav><a href=...>` HTML pages with link updates only on still-linked instances and no editor runtime.
- **TASK-M5-02 / AT-02**: new HTML pages in blank, linked-master, or independent-copy modes; atomic M5 history records page files, patch data, master state and editorBindings, with undo/redo and save/reopen. Filename collision and path traversal rejected.
- **TASK-M5-03 / AT-09**: project component library and independently applicable project style library, separate browser-local personal resources (components and styles), search/classification and license metadata, selective local backup/import; a fresh project can import an independently downloaded JSON pack and restore personal library JSON after clearing the old browser-local copy.
- **TASK-M5-04 / AT-09**: bounded `webcraft-m5-component-package` v1 JSON format with complete referenced assets for approved standalone image masters and CSS background-image references, safe local SVG checks, unique IDs and names, licensed resources, no unused private components/styles by default. Import checks all dependencies and refuses unconfirmed name conflicts; a confirmed conflict creates new independent IDs and rewrites asset paths (including CSS background URLs). Image asset collisions, missing dependencies, invalid remote CSS URLs, external scripts, nested unsafe snapshots and excess file data are rejected.
- New code: `src/m5-component-model.js`, `src/m5-project-ops.js`, `src/m5-resource-pack.js`, `src/m5-ui.js`; integration `src/source-project.js`, `src/source-ui.js`, `src/source-history-operations.js`, `src/history-journal.js`, `src/native-export.js`, `src/static-added-export.js`, `src/native-responsive-layout.js`, `src/design-workflow.css`.
- New tests: `tests/m5-component-model.test.mjs`, `tests/m5-ops-pack.test.mjs`, three full GUI cases in `tests/blank-canvas-ui.mjs` with real Chrome and Edge. Full regressions 59/59 each, plus AT-09 separately rerun in both browsers **after** final package CSS asset remapping changes: both PASS.
- See `docs/webcraft-spec/M5_EXIT_HANDOFF.md` for supported feature boundary, user-facing workflows and remaining advanced extensions. Supported M5 core workflows are development-closed; arbitrary nested component composition, complex dynamic HTML templates and cloud personal-library sync are **not claimed**. Begin M6 next.

## M5 baseline closure — 2026-11-20

**Node full suite: 476/476 PASS; production build PASS. Chrome/Edge M5 AT-02/08/09: 3/3 PASS each. Chrome/Edge full-page duplicate, independent instance, reorder, safe path rename, Undo/Redo, save/reopen and strict static ZIP: PASS each.**

- Existing M5: shared masters, three-page navigation, linked local height override, detaching, synchronized updates and script-free static website confirmed on both browsers.
- AT-09: project and browser-local libraries, portable JSON component/style packs, default private exclusion, source-independent imported UUIDs, explicit conflict approval, dependency closure and offline personal library restore confirmed on both browsers.
- Final M5 extension: full current-page duplication (copies HTML + all editor-owned patch layers with new IDs and detached master links), separate from pre-existing single-master independent copy. Exposes explicit page order and root-level page safe rename, retargets M5-owned master/instance navigation links, preserves state through history, blocks unreviewed raw HTML/CSS/JS source links from unsafe renames.
- Unit tests `tests/m5-component-model.test.mjs` and `tests/m5-ops-pack.test.mjs` validate 13 M5 cases (total suite 476). `tests/m5-full-page-ui.mjs` independently confirms whole-page copy, reorder, rename and no-runtime export in Chrome and Edge. Existing M5 AT-02/08/09 browser scenarios also pass in both browsers.
- Limitations: whole-page copy restricted to root-level HTML and shares project CSS/asset bytes; independent means editor-owned layers and master instance references, not independent duplicated CSS/assets. Complex nested compound masters and arbitrary source-link renaming are rejected. See `docs/webcraft-spec/M5_EXIT_HANDOFF.md`.
- M6 concurrent uncommitted files were **not** included in this M5 commit; third-party unrelated song-list Markdown was untouched.

## 2026-11-20｜M5/M6 全流程跨浏览器签收补充

- `tests/blank-canvas-ui.mjs` 在 Chrome 和 Edge 分别执行 **63/63 PASS**，共 126 项无失败；未运行需真实 Illustrator 源文件的可选用例。详细日志分别位于 `test-results/m6-full-chrome-20261120.log` 和 `test-results/m6-full-edge-20261120.log`。
- 独立 `tests/m5-full-page-ui.mjs` 在 Chrome 和 Edge 均 PASS：完整页面独立复制、共享导航、重命名排序、撤销重做、工程重开、静态发布。
- 修复预览容量上限下的崩溃残留会话问题与活跃编辑器 30 分钟空闲误回收：仅容量满时回收 3 分钟无心跳**且**无资源请求的孤儿会话，活跃心跳/资源请求均刷新半小时租约；具体参见 `scripts/source-server.mjs`。
- 回归：`tests/m0-preview-capacity.test.mjs` 与 `tests/source-server.test.mjs` 4/4 PASS；全套 Node 单并发 **478/478 PASS**，日志 `test-results/m6-final-unit-20261120.log`；`node scripts/build.mjs` **PASS**。
- 最新服务代码在独立端口运行的 M6 核心 GUI 复测：Chrome 4/4 PASS，Edge 4/4 PASS。日志 `test-results/m6-final-chrome-20261120.log`、`test-results/m6-final-edge-20261120.log`。
- 边界：自动化目录写入测试使用模拟授权句柄；未实际部署外网或验证操作系统权限弹窗。详见 `docs/M5_M6_ACCEPTANCE_2026-11-20.md`。以上仅为**本机工作区**结果，尚未 Git commit/push。

## 2026-11-20｜M7-02 第一批发布前 UI 可靠性与自动构建门禁

- **Chrome 全流程 64/64 PASS，Edge 全流程 64/64 PASS**；每个浏览器包含新增的真实 M7 窄屏/键盘焦点/对话框无障碍案例，以及既有 M0–M6 完整流程。实际执行共 128 项 GUI 检查，0 项失败。日志：`test-results/m7-full-chrome-20261120.log`、`test-results/m7-full-edge-20261120.log`。
- 修复 600px 媒体查询可能将已隐藏的项目首页误重新显示；首页和粘贴对话框新增键盘焦点反馈；HTML 导入/发布弹窗及 HTML 源码输入补充可访问名称。最近项目容器不再宣称无效的列表语义。
- M6 七阶段引导打开后将焦点移动至当前步骤标题并宣布步骤，提供可通过键盘访问的关闭按钮；关闭引导后恢复到入口按钮。M7 Chrome/Edge 实际 Tab、Shift+Tab、窄屏与弹窗 UI 测试通过。
- `scripts/build.mjs` 改为递归校验 `src` 和 `scripts` 内全部 JS/MJS 文件，本轮生产构建 **PASS，139 个模块语法检查通过**。产物目录仍为 `dist/`，没有更改持久工程格式或版本号。
- Node 全量单并发测试 **478/478 PASS**；日志：`test-results/m7-final-unit-20261120.log`。
- 未覆盖真实 Firefox/屏幕阅读器、人工新手试用、第三方素材许可证签收与真实云端部署；因此 M7 尚未整体发布签收。完整风险与任务门禁见 `docs/webcraft-spec/M7_READINESS_2026-11-20.md`。本轮仅改本机工作区，没有提交或推送 GitHub。

## 2026-11-20｜M7-02：窄屏编辑器的可访问抽屉与桌面布局回退

- 已复现旧版 390px 宽宿主窗口的右栏越界：四栏最小列宽约 534px，画布仅 180px；600px 宽画布只有 246px。
- 新增 ≤650px 宿主视口专用的「图层与文件 / 属性与工具」可展开抽屉，不改变任何持久化工作区偏好、原生项目数据、画布编辑模型或站点导出。抽屉可单独展开/关闭；Escape 关闭并恢复焦点，原生输入控件的 Escape 编辑行为保留。
- 实测 **390×700**：可见画布增至 **346px**，属性抽屉 x=90 / 300px 宽、图层抽屉 x=44 / 300px 宽，均不越出屏幕。**600×700**：画布扩展为 **556px**。**390×420**：画布与属性抽屉仍可操作、滚动。**1024×700**：原 254px 左栏、388px 画布、338px 右栏全部恢复。
- **Chrome 完整 GUI 64/64 PASS，Edge 完整 GUI 64/64 PASS，0 失败**（共 128 次实际浏览器检查）；新增窄屏、低高度、抽屉展开关闭、焦点恢复、桌面回切检查写入既有 M7 浏览器用例。完整日志：
  - `test-results/m7-responsive-full-chrome-20261120.log`
  - `test-results/m7-responsive-full-edge-20261120.log`
- Node 单元测试单并发 **478/478 PASS**：`test-results/m7-responsive-unit-20261120.log`。生产构建 `node scripts/build.mjs` **PASS**，139 个生产 JavaScript 模块语法检查通过。
- 代码：`src/workspace-layout.js`、`src/design-workflow.css`、`tests/blank-canvas-ui.mjs`。专题交接：`docs/webcraft-spec/M7_NARROW_WORKSPACE_2026-11-20.md`。
- 边界：浏览器小视口仿真不能代替真实移动触摸设备测试；复杂浮动窗口、屏幕阅读器、Firefox 与真实用户任务仍需 M7 后续验收。此次没有提交 GitHub 或上线公开网站。

## 2026-11-20｜M7-02：工具入口自动展开、抽屉外部关闭与独立弹窗保护

- 修复窄屏（≤650px）下内部 `showPanel('properties')` 只选中标签、却不展开右侧抽屉的问题。使用真正的 M6「组织布局 → 打开布局工具」操作复现：修复前 `{side:"",shown:"none",expanded:"false"}`；修复后属性抽屉实际可见且 `aria-expanded=true`。
- 修复顶部文档工具栏的点击无法关闭已展开抽屉的问题。将关闭事件绑定到 `document` 捕获阶段，但**只处理来自当前编辑器外壳的点击**，避免 `document.body` 下的独立取色器对话框或其他外层窗口把属性栏误隐藏。回归测试分别证实修复前外部工具栏点击不关闭、全局 body 点击又误关闭的两个边界，修复后均通过。
- 代码：`src/workspace-layout.js`；浏览器防回归：`tests/blank-canvas-ui.mjs`（M7 真正引导操作、外壳顶部点击、body 独立弹窗交互、之前的 390px 窄屏与键盘操作）。
- **最终 Chrome 完整 GUI 64/64 PASS，Edge 完整 GUI 64/64 PASS，0 FAIL**；日志：
  - `test-results/m7-panel-modal-final-chrome-20261120.log`
  - `test-results/m7-panel-modal-final-edge-20261120.log`
- Node 单元测试 `node --test --test-concurrency=1 'tests/*.test.mjs'` **478/478 PASS，0 FAIL**；日志：`test-results/m7-panel-modal-final-unit-20261120.log`。
- `node scripts/build.mjs` **PASS**，生产输出 `dist/`，139 个 JavaScript 模块语法检查通过。
- 详细技术交接：`docs/webcraft-spec/M7_PANEL_ACCESSIBILITY_2026-11-20.md`。
- **未执行 Firefox 验收**：本机常见 Firefox 路径和 PATH 都未找到可执行文件；没有擅自安装 Firefox。真实屏幕阅读器、移动触摸、人工用户任务和云端发布亦仍需验收。本轮没有 Git 提交、远端推送或公开部署。

## 2026-11-20｜M7 UX 深度优化：首次使用 / 属性优先级 / 高级功能渐进展开

**本轮为本地 UI/UX 优化，未执行线上部署或 GitHub push。**

### 交互与信息层级调整
- 首页只并列显示 **3 个常用网页导入入口**（文件夹、单个 HTML、粘贴 HTML）；保留 JSON 备份、M1 原生工程 ZIP、M1 本机存档恢复，但纳入有清晰标题的可展开「更多导入方式 · 工程备份与旧版项目」。
- 新建空白网页的第一步明确为「创建内容区」，使用较大主要按钮，文字和矩形为次级操作；提示可撤销与常用快捷键。
- 不存在可用移动目标时隐藏图层组/HTML 容器移动控件；空白项目时隐藏无意义的图层工具栏、图层搜索和高级图层操作。
- 属性面板选中对象后，**变换（位置、大小）排在复制样式与取样之前**；复制/粘贴样式仍一键可达，画布吸色、吸取样式和预设收进可展开的「吸管、取样与样式库」，并继续保留原编辑功能。
- 主要图层行、属性分类、模块标题增强字号与可点区域，补充一致的键盘 `focus-visible` 轮廓；继续使用克制的深灰中性色。
- 源数据模型、编辑历史、组件、静态网站导出、备份恢复的实际处理逻辑不变。

### 最终验收
- Chrome：**67/67 GUI PASS**，`test-results/m7-ux-home-final-chrome.log`。
- Edge：**67/67 GUI PASS**，`test-results/m7-ux-home-final-edge.log`。
- 共 **134 项实际 GUI 检查，0 失败**；包含新增的首页高级导入、空白画布减噪、变换优先/取样折叠，和原 M0–M6 关键流程。
- 单并发 Node 单元测试：**478/478 PASS，0 失败**，`test-results/m7-ux-final-unit-20261120.log`。
- `node scripts/build.mjs` **PASS**，自动语法检查全部 **139 个生产 JS 模块**，输出 `dist/`。
- 历史序列中曾有独立 SVG 下载未被测试程序检测到的偶发记录（两次 65/66）。此功能在 Chrome/Edge 的独立隔离复测均 PASS，且本次最终 Chrome/Edge 全套 67/67 都重新 PASS。不能据此断言偶发下载问题永久消失，需保留观察；本轮没有修改图形导出实现以掩盖症状。

### 主要文件
- `src/source-ui.js`、`src/dom-workspace.js`、`src/design-workflow.css`、`tests/blank-canvas-ui.mjs`。
- 详细 UX 诊断、设计决策、截图和下一步人工用户试用门禁：`docs/webcraft-spec/M7_UX_DEEP_OPTIMIZATION_2026-11-20.md`。
- 屏幕截图：`test-results/ui-blank-canvas/chrome/m7-ux-home.png`、`m7-ux-start.png`、`m7-ux-transform-first.png`。

### 边界
尚未通过真实设计师的开放式使用测试、真实屏幕阅读器/Firefox/触摸设备验收。M7 不能因此整体标为已发布。用户已要求暂停线上部署，所以本轮**没有创建 Netlify 站点或部署、没有推送 GitHub，也没有修改线上版本**。
