# Webcraft — Codex 项目协作规则

## 产品宗旨（最高优先级）
Webcraft 是给视觉设计师使用的真实网页可视化编辑器。创作过程应接近 Photoshop / Illustrator 的精确和自由、Figma 的层级和上下文逻辑，但最终产出真实可独立运行的 HTML / CSS / SVG / 静态资源，不是只能导出截图的设计稿。

核心原则：设计意图第一、真网页第一、可逆操作、所见即所得、原始网页结构与素材尽量无损、快速且可预测、性能可测量。每次新增能力，必须优先考虑直接画布操作、响应式语义、键盘操作、保存撤销与交付一致性，而不是只新增按钮或属性。

## 重要现状
- 当前工程：`M:\git clone\webcraft`。
- 最后已提交的功能基线：`725f70e`，分支 `feat/m1-integration`。
- 当前工作树有**大量用户保留的未提交改动**，包含 Concept 07 UI、S1、S2-A、文档和可能无关文件。开始开发前务必执行 `git status --short`、检查相关差异，绝不能覆盖、还原或清空它们。
- Concept 07 是已经确定的正式 UI 方向：现代中性黑灰白、保留专业密度和全部功能、原版 `src/icons.js` 小图标不得替换。
- S1 布局意图/影响范围计划已开发，见 `docs/webcraft-spec/STRATEGIC_EXECUTION_S1_2026-11-20.md`。
- S2-A 画布间距、内边距、轨道手柄、拖动与键盘修复已通过验证，见 `docs/webcraft-spec/STRATEGIC_EXECUTION_S2A_2026-11-20.md`。
- 下一步：S2-B，见 `docs/webcraft-spec/CODEX_S2B_HANDOFF_2026-11-20.md`。
- 项目原始准则见 `PRODUCT_MISSION.md`、`ARCHITECTURE.md`、`PRODUCT_SPEC.md` 和 `docs/webcraft-spec/`。不要根据简略描述假设功能不存在；先读实际实现。

## 开发工作流程
1. 开始时先检查 Git 状态、阅读相关源码与上述文档，并给出简洁的实现计划；不要连续反复让用户确认已有要求。
2. 优先复用现有真实编辑引擎、画布事件、历史、持久化和测试。只在确有必要时抽出可复用模块；杜绝为了一个按钮增加一套平行状态逻辑。
3. 以一个**完整的设计师任务**作为工作单位：选择 → 预览 → 应用/取消 → 撤销重做 → 保存重开 → 导出检查。明确失败恢复。
4. 开发过程中跑相关单元测试与少量定向 E2E；一个阶段完成后才跑完整单元测试和浏览器回归。避免重复执行耗时的完整 67 项测试。
5. 先修复真正原因，不为了让测试变绿而删除断言或隐藏控件。对 iframe 缩放、预览服务需要重启等已知问题优先使用现有测试经验。
6. 不得擅自 `git reset --hard`、`git clean`、`git checkout --`、丢弃工作树、强推、合并远端、部署 Netlify，或将用户文件加入提交。未经用户明确要求，不要 Git commit、push 或部署。
7. 所有现有工具、图层/容器/组件、原版图标、导入导出、SVG 和可访问性入口应保留。禁用或改造高风险动作必须给用户清晰反馈。
8. 对真实用户设计的网页内容，绝不能强行应用 Webcraft 中性 UI 主题。谨慎处理 CSS 来源、继承、变量和断点。
9. 每次任务结束汇报修改文件、实际测试结果（通过/失败及原因）、尚未完成的范围、可回退方式。不要声称没运行的测试已通过。

## 本机验收命令
在工程目录运行：
- `node scripts/build.mjs`
- `node --test --test-concurrency=1 tests\\*.test.mjs`（PowerShell / Node shell 展开方式以实际运行环境为准）
- 启动 `$env:PORT='48178'; node scripts/server.mjs`
- 浏览器专项 `node tests/e2e-s2-layout-handles.mjs`
- 全量浏览器回归 `node tests/blank-canvas-ui.mjs`，预先设置 `WEBCRAFT_TEST_URL=http://127.0.0.1:48178`
- 如果修改 `dom-canvas.js` 或 `source-project.js`，重新启动 Node 本地服务；仅刷新页面可能继续使用旧的服务器内存模块。

## 模型与成本
先用轻量级方案执行搜索、重命名和小改动；涉及结构性布局、事务、一致性或安全边界时提高推理强度。正确性优先，不要为了省额度降低验证水平。
