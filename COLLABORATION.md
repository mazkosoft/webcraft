# Webcraft · GitHub 协作方式

- `dev/chatgpt`：ChatGPT 实现源码、更新 `qa/NEXT.md`。只从当前远端 HEAD 提交，禁止强推，保留全部原始设计要求。
- `qa/codex`：Codex 只追加验收报告及关键证据，按被测开发提交 SHA 归档；不要在该分支开发产品，不要将报告分支合并进源码分支。
- `audit/v3-current`：原始备份；`main`：保持原状。未经用户明确授权不部署、不合并。

## 每轮闭环
1. ChatGPT 提交代码和本轮验收任务，记录设计契约及待验证边界。
2. Codex fetch `origin/dev/chatgpt`，记录完整 SHA，在独立 detached worktree 运行指定任务，不能使用上次解压文件代替。
3. 优先读取该 SHA 的 GitHub Actions 结果（若已配置），只补充真实视觉、未覆盖浏览器/手动场景和失败定位。不要反复运行全量回归。记录测试是否实际运行及失败原因。
4. 将报告写入 `qa/results/<完整SHA>/AUDIT.md`，关键截图放同目录，报告包含源码路径、复现、设计对应项、预期/实际、日志、环境。只在 `qa/codex` 分支提交并正常推送报告；避免提交缓存、视频、整包日志、凭据和个人文件。大体积原始日志优先引用 Actions artifact。
5. ChatGPT 读取报告与源码，修复真实缺陷，更新 `qa/NEXT.md`；只在独立验收通过后标记通过。旧 GUI 全绿不代表 V01–V40 全部通过。

GitHub 不会自动调度两个 AI；每轮由用户发起 ChatGPT/Codex 的任务。GitHub Actions 仅执行构建、单测、当前定向 E2E，不部署。Actions 用量独立于 Codex，受 GitHub 计划限制。

本次初始化基于 UX05（独立窗口组）。历史 UX04 验收报告见 `qa/history/UX04_AUDIT.md`；其原始相对截图链接未随本次初始化导入。UX05 浏览器验收仍未通过或尚未执行，不得提前放行。
