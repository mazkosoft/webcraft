# R5 引导间距：无效三值 gap 简写不得完成任务

本轮依据 AGENTS.md、产品架构 UX 审计和 R2-A 记录，核对了 Git 工作树。已有大量未提交文件，全部保留；未 reset、clean、commit、push 或部署。Codex app-server 存在，但未发现可确认正在写仓库的 Codex CLI 命令；本次仅针对独立引导判断模块作最小编辑。

## 实际修改
- `src/guided-creation-model.js`：CSS `gap` 简写仅允许一或两个值参与无浏览器测量时的完成判定，避免 `32px 24px 40px` 被错误当成合法的间距调整。独立的 row-gap / column-gap 覆盖仍有效；浏览器已测量值仍优先。
- `tests/guided-creation.test.mjs`：加入三个无效三值简写断言，防止误报。

## 验证
- 定向 `node --test tests/guided-creation.test.mjs`：8/8 PASS。
- `node scripts/build.mjs`：已启动，记录本文件时尚未取得最终退出结果，不标记通过。
- 全量单元和真实 GUI：本轮尚未获得通过证据；R2–R6 仍未完成。不能把此修复当成引导质量整体验收。
