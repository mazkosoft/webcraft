# Webcraft M1 核心批次 C2 + C3｜双库对账、冲突阻断与权威快照救援

日期：2026-11-18
分支：`feat/m1-integration`，既有 [Draft PR #37](https://github.com/mazkosoft/webcraft/pull/37)。
M1 整体尚未签收；ADR-01 / ADR-02 仍是**提案**。

## 目的和结果

C1 已让用户确认导入的**新 M1 正式工作台副本**在生产源库的同一事务内存储项目、历史、修订和 CAS 令牌。C2 / C3 继续解决真实的两套 IndexedDB 并存时，用户如何判断来源与工作台谁发生变化、如何在没有盲目覆盖的情况下保全两份数据。

正式 HTML 工作台「文件」菜单新增 **「检查 M1 来源与工作台存档…」**。此入口不调用保存、不修改任何工程，先检查当前正式副本具有 M1 原生来源，再只读打开两个数据库。为了避免错误创建空实验库，先通过 `indexedDB.databases()` 检查独立来源库是否存在。

**C2 对账流程（只读）**

- `src/m1-dual-store-reconcile.js` 用正式副本的权威快照（包括完整已保存撤销历史、来源 ID、来源修订）与 M1 v2 实验完整存档的内容/历史对账；识别 `aligned`、`local-safe-pending`、`local-review-needed`、`untracked-change`、`origin-advanced-review`、`origin-missing`、`identity-mismatch`、`origin-invalid`、`source-invalid`、`unstable` 等状态，不写任何 IDB。
- 对当前来源修订，复用既有工作台 `prepareProjectBindings()` 和安全命令 `stageM1WorkbenchSync()`，只有能完整回放的 CSS / 已登记对象等才报告“本地安全修改待审核”；本轮不从对账界面自动写回。
- **分别两次读取两个数据库**：工作台使用 C1 CAS 令牌/修订校验，来源使用 M1 项目 ID/修订号/`savedAt` 校验。若两次读取之间任一份数据发生变化则报告 `unstable` 并拒绝导出；不谎称浏览器有跨数据库原子读取能力。大型原 ZIP 备份不参与 JSON 深拷贝比较。
- 来源修订已推进时，由于最新的 M1 历史不一定包含旧副本的基线，**一律标为 `origin-advanced-review`，不会仅凭旧副本的 undo 数量宣称没有本地修改**。
- 报告仅输出工程 ID、修订、历史计数、状态等元数据，不在界面泄漏网页 HTML/CSS 原文；有未保存草稿时明确提醒报告仅对应**已保存快照**。
- 可显式下载**来源最新 M1 ZIP**（保留原来源 ID、修订、history、ledger、原始 ZIP 备份），下载前再次进行双库版本核对和 ZIP 读写自验。用户也可打开“来源最新版本→新的正式副本”的既有确认界面，新工程 ID 必须独立、仍需用户确认。未保存或已冲突的旧工作台不能被恢复入口直接覆盖。

**C3 权威快照救援（只读）**

- 旧版编辑器若绕过 C1 修改了兼容用的 `project:<id>` 或 `history:<id>`，标准权威读取将因为分叉拒绝保存。新增 `readM1SourceAuthorityForRecovery(db,id)`，在**一个只读事务**单独验证规范的权威快照，并返回旧镜像 `consistent`、`diverged` 或 `missing` 状态；绝不修复镜像或将其覆盖。
- 如果旧镜像已分叉，正式文件菜单显示明确的 `mirror-diverged` 提示和 **「下载工作台权威快照（独立 M1 ZIP）」**。通过原有 `stageM1NativeWorkbenchExport()` 与 `buildM1WorkbenchExportZip()`，保留规范中最近已提交的项目/编辑历史，生成**新 ID、新 identityLedger、新 M1 修订 1**，脚本默认关闭。
- 从打开审核到点击导出，必须再次核对权威 CAS 令牌、修订、保存时间和镜像状态；最新状态改变时拒绝从旧审核导出。成功也**不自动改变正式工程、旧镜像、原生 M1 来源记录**。
- 当规范的权威记录本身格式不合法或日志无法还原时，不使用镜像来“猜测”修复数据；救援操作拒绝。旧镜像可能包含另一窗口的更新内容，因此权威恢复 ZIP **只包含已写入权威记录的内容**，不包含可能较新的损坏镜像和未保存编辑，也不包含只存于浏览器 localStorage 的渐变预设。若需保全旧镜像，应先独立备份或请用户人工检查。
- 只限当前浏览器同源的存档，不提供登录、跨设备同步或上传功能。

## 完整验收（真实 Windows / Chrome / Edge）

| 验收 | 结果 |
|---|---|
| Node 单元与契约（新增 10 项双库状态与读两次检验） | **337 / 337 PASS** |
| `node scripts/build.mjs` | **PASS** |
| 正式 M1 HTML 编辑器 C2/C3 + 全面旧流程 | Chrome/Edge **各 87 / 87 PASS** |
| C1/C3 专项双窗口、权威分叉、恢复 ZIP 和损坏权威拒绝 | Chrome/Edge **各 13 / 13 PASS** |
| B3 同工程 ID 文件更名、撤销/重做、CAS 并发与事务回滚 | Chrome/Edge **各 22 / 22 PASS** |
| M1 隔离 v2 事务、版本化 ZIP | Chrome/Edge **各 24 / 24 PASS** |
| B1 DOM/SVG 人工确认、身份审核 | Chrome/Edge **各 13 / 13 PASS** |
| M0 旧 HTML 编辑器，包括画布、撤销、导出 | Chrome/Edge **各 19 / 19 PASS** |

C2 真正浏览器对账从来源 r6 下载并核验保留历史和原版备份的 ZIP；随后独立 M1 编辑将来源推进到 r7，正式旧副本被标记 `origin-advanced-review`，恢复可以获取 r7；接着来源在预览后推进到 r8，审核时的旧下载请求被拒绝，没有生成过期文件。

C3 真正浏览器先从健康的工作台权威生成独立 M1 ZIP；再人为破坏旧工程镜像，仍能从权威记录生成可用的本地恢复 ZIP。测试核对原镜像损坏仍存在、来源 ID 不变、规范的权威记录不变以及恢复 ZIP 的新 ID 和历史。专项测试还覆盖镜像缺失和**权威快照本身损坏**时拒绝恢复。

以上浏览器测试使用临时 Chrome/Edge profile 和自建测试工程；没有打开、迁移或删除用户已有工程数据。

## 不可省略的风险与下一项开发

1. C2/C3 并不是整个 M1 的唯一权威源：生产 `homepage-studio-source` 与隔离 `webcraft-m1-complete-v2-migration-ui` 仍是两个独立 IndexedDB。无法跨库原子保存，现有写回来源依旧是显式审核、来源修订 CAS、随后补偿式更新本地 provenance。
2. 没有证据证明 HTML/SVG 的未知结构变更可自动稳定重绑定，也不能凭此接受 ADR-02；动态 JS 路径、自由画布 v3 和 AT-10 / AT-18 仍缺完整闭环。
3. C3 **不修复损坏**，而是输出另一个受验证的、独立 ID 的可恢复文件。备份需用户自己保存，不能仅依靠浏览器 IndexedDB 或本机缓存。
4. 下一阶段建议 **C4：来源写回后异常中断的显式对账收尾及可审核补偿操作**；先在内存中验证修改是否确已同步、源修订是否仍连续，再经用户批准只修正工作台来源标记，不自动撤销或覆盖来源工程。必须用浏览器故障注入测试。
5. 继续只用统一 `feat/m1-integration` / Draft PR #37；`main` 不修改，旧分支待整体验收和合并成功后再清理。
