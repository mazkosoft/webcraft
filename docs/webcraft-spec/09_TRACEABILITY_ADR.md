# Webcraft｜需求追踪矩阵、架构决策记录（ADR）与变更日志

> v2.0 · 用于 AI 逐步实施及第三方验收。  
> `R-ID` 不应重复使用或悄悄重命名；即使废弃也应保留映射记录。以下 `TASK-ID` 为**计划工作**，初始状态一律 `未开始/未验证`，不是已完成声明。

## 1. 需求 → 工作包 → 验收用例

| 需求 | 主题 | 主要工作包 | 验收用例 |
|---|---|---|---|
| R-001 | 多页面与共享布局 | TASK-M1-01、TASK-M5-02 | AT-02、AT-11 |
| R-002 | 框、图层与跨框移动 | TASK-M1-01、TASK-M3-01 | AT-03、AT-04 |
| R-003 | 可视化布局/响应式 | TASK-M3-02/03/04 | AT-03、AT-12 |
| R-004 | 属性检查器 | TASK-M2-01/02 | AT-05、AT-17 |
| R-005 | 可停靠面板 | TASK-M2-03 | AT-06、AT-17 |
| R-006 | 形状与 SVG | TASK-M4-01 | AT-13 |
| R-007 | 分层外观与组样式 | TASK-M4-02 | AT-07 |
| R-008 | 复制样式/吸管/预设 | TASK-M4-03 | AT-07 |
| R-009 | 共享组件与实例 | TASK-M1-01、TASK-M5-01/02 | AT-08 |
| R-010 | 两级资源库与组件包 | TASK-M5-03/04 | AT-09 |
| R-011 | 开放式原生项目文件 | TASK-M1-03/05 | AT-10、AT-18 |
| R-012 | 导出与发布 | TASK-M1-04、TASK-M4-04、TASK-M6-03 | AT-14、AT-15 |
| R-013 | 编辑与网页隔离 | TASK-M6-05 | AT-16 |
| R-014 | 首页与新手引导 | TASK-M6-01/02 | AT-01 |
| R-015 | 许可、开放协作与社区边界 | TASK-M7-03 | AT-19 |
| R-016 | 历史、保存、恢复 | TASK-M1-02/03、TASK-M7-02 | AT-04、AT-10、AT-18 |
| R-017 | 基础交互和可编辑状态 | TASK-M6-05 | AT-11、AT-20 |
| R-018 | 保存与发布严格分离 | TASK-M1-04、TASK-M6-03/04 | AT-14、AT-15 |
| R-019 | 工具/画布/焦点一致 | TASK-M2-04/05 | AT-04、AT-05、AT-17 |

**说明**：一项任务可对应多个需求；一项验收可覆盖多个需求。不要根据表格就推断每个任务都已实现。实际推进时应在任务记录里逐项填状态与证据。

## 2. 状态台账（后续 AI 开发时逐行填写）

| 里程碑 | 当前状态 | 源码证据 | 验收证据 | 阻塞原因 |
|---|---|---|---|---|
| M0 | **用户 2026-11-17 已自测并签收；允许进入 M1**。工程事实基线 PASS；五项逐条 L3 证据未提交 | [用户签收](../audits/M0_USER_SIGNOFF_20261117.md)、[合并后复核](../audits/M0_POST_MERGE_ACCEPTANCE.md)、[人工体验清单](../audits/M0_HUMAN_UX_CHECKLIST.md)、[需求矩阵](../audits/M0_REQUIREMENTS_MATRIX.md) | M0 后续 Draft PR 持续通过 Chrome/Edge 编辑、备份、导出与预览回归；PR #20 Chrome/Edge 各 19/19、单测 223/223、构建 PASS。阶段签收不代表 PR 自动合并进 main | 五项逐条耗时/连续录像未提供，维持 NOT_RUN（证据标准）；Firefox/Zen 按用户决定不作为门槛；M1 继续处理统一模型和残留安全/资源风险 |
| M1 | **进行中：M1-01a–01m + 核心批次 A / B1 / B2 / B3 / C1 / C2 / C3 / C4 / D1 / D2（统一 feat/m1-integration）**（只读契约、保真、身份登记、DOM/SVG 候选、审核、隔离 IDB 原子修订、旧 HTML 工程迁移与 M1 原生 ZIP 往返）；整体尚未签收 | [M1-01a](../audits/M1_01A_DOCUMENT_CONTRACT.md)、[M1-01b](../audits/M1_01B_AUTHORITY_FIDELITY.md)、[M1-01c](../audits/M1_01C_IDENTITY_MIGRATION.md)、[M1-01d](../audits/M1_01D_DOM_REBINDING_EVIDENCE.md)、[M1-01e](../audits/M1_01E_REVIEWED_TRANSACTION.md)、[M1-01f](../audits/M1_01F_IDB_ATOMIC_REVISIONS.md)、[M1-01g](../audits/M1_01G_NATIVE_ARCHIVE_MIGRATION.md)、[M1-01h](../audits/M1_01H_GUIDED_MIGRATION_UI.md)、[M1-01i](../audits/M1_01I_COMPLETE_REVISION_HISTORY.md)、[M1-01j](../audits/M1_01J_EDITOR_COMMAND_BRIDGE.md)、[M1-01k](../audits/M1_01K_NATIVE_WORKBENCH_REOPEN.md)、[M1-01l](../audits/M1_01L_NATIVE_WORKBENCH_EXPORT.md)、[M1-01m](../audits/M1_01M_COMMAND_SNAPSHOT_AUDIT.md)、[核心批次 A](../audits/M1_CORE_BATCH_A_SAFE_CONTINUITY.md)、[核心批次 B1：HTML 人工审核 UI](../audits/M1_CORE_BATCH_B1_REVIEWED_HTML_UI.md)、[核心批次 B2：安全路径重命名](../audits/M1_CORE_BATCH_B2_SAFE_PATH_RENAME.md)、[核心批次 B3：同 ID 可逆更名](../audits/M1_CORE_BATCH_B3_REVERSIBLE_RENAME.md)、[核心批次 C1：正式工作台同库权威 CAS](../audits/M1_CORE_BATCH_C1_SOURCE_AUTHORITY_CAS.md)、[核心批次 C2/C3：双库对账与权威恢复](../audits/M1_CORE_BATCH_C2_C3_RECONCILIATION_RECOVERY.md)、[核心批次 C4：安全补登记来源修订](../audits/M1_CORE_BATCH_C4_PROVENANCE_RECOVERY.md)、[核心批次 D1：实际 DOM/SVG 身份迁移](../audits/M1_CORE_BATCH_D1_REVIEWED_DOM_REBIND.md)、[核心批次 D2：交互关系逐条审批](../audits/M1_CORE_BATCH_D2_RELATION_REVIEW.md)、[ADR-01](ADR_01_AUTHORITY_PROPOSAL.md)、[ADR-02](ADR_02_STABLE_ID_PROPOSAL.md) | M1-01g Chrome/Edge 迁移+ZIP 各 11/11；核心批次 A 已实现本机 M1 v2 存档直开、正式工作台安全编辑写回同一 M1 ID、连续修订 ZIP：Chrome/Edge GUI 各 92/92（C2 双库对账、C3 权威恢复），C1/C3 事务专项 Chrome/Edge 各 13/13，M1 原子存储各 24/24；Node 349/349；B3 同 ID 更名与回滚 Chrome/Edge 各 22/22；旧编辑器回归 Chrome/Edge 各 19/19；旧 ZIP、修订号、身份、资源与备份保留，不覆盖已有项目。新增 B1 HTML 人工审核及 B2 同目录跨页面/资源更名安全新副本与链接重写（Chrome/Edge 专项各 13/13），冲突、未知动态引用及旧项目覆盖必须拒绝；AT-10/18 全闭环仍未完成 | ADR-01/02 未接受；核心批次 A 对可逆且来源连续的 CSS/现有对象编辑支持实验库 CAS 写回、保留原 ledger 和同一 M1 ID，支持随修订下载 ZIP；B1 已增加 DOM/SVG 稳定锚点的逐项审核；D1 在有唯一锚点及人工逐项确认后，真正一对一迁移补丁选择器与原 UUID 并原子保存可逆 rebind 历史，旧 HTML-only 入口不能产生失效补丁；D2 将同页已登记对象间的精确 behavior.target 引用纳入逐条授权、同一修订及撤销/重做，底层 CAS API 不能跳过任一条关系的批准（Chrome/Edge 各 19/19）；B2 支持新的工程 ID 的保守路径更名，B3 对已确认安全的同目录静态资源/页面支持在**同一 M1 ID 内以 CAS 原子保存并可逆撤销/重做**；C1 为**新创建的 M1 正式副本**引入同库 CAS；C2/C3 完成来源/工作台双重只读对账、来源最新版 ZIP 下载和旧镜像分叉时从正式权威另存新身份恢复 ZIP；**不自动合并或覆盖任何一方，仍不能跨两种 IndexedDB 原子提交**；仍不支持无审核的 DOM/SVG 结构继承、动态 JS/跨目录更名，正式编辑器与实验库仍是两套存储，AT-10/18 全量门禁及自由画布 v3 合流未完成 |
| M2 | 未验证 | 待实际仓库审计 | AT-04/05/06/17 待执行 | 完整 UI 验收未建立 |
| M3 | 未验证 | 待实际仓库审计 | AT-03/12 待执行 | 布局语义覆盖待测试 |
| M4 | 未验证 | 待实际仓库审计 | AT-07/13 待执行 | 外观和 SVG 范围待验证 |
| M5 | 未验证 | 待实际仓库审计 | AT-02/08/09 待执行 | 依赖模型待验证 |
| M6 | 未验证 | 待实际仓库审计 | AT-01/11/14/15/16/20 待执行 | 发布流程待实测 |
| M7 | 未验证 | 待实际仓库审计 | 全部门禁待执行 | 需完整真实用户试用 |

## 3. 架构决策（ADR）管理说明

**ADR 标准结构**：

```markdown
# ADR-XX：标题
- 状态：提出 / 审议中 / 已接受 / 已拒绝 / 已替代
- 日期：YYYY-MM-DD
- 相关需求：R-___
- 决策人：
- 背景与待解决问题：
- 候选方案：A / B / C
- 对比：用户体验 / 安全 / 兼容 / 成本 / 迁移风险
- 最终选择及理由：
- 对外可见行为：
- 数据格式和迁移：
- 关联测试：AT-___
- 回滚方案：
```

### ADR 待决策队列

| ID | 主题 | 不得擅自决定的点 | 决策所需证据 |
|---|---|---|---|
| ADR-01 | 唯一正式文档/渲染模型（[候选 A/B/C 技术提案](ADR_01_AUTHORITY_PROPOSAL.md)，**尚未接受**） | 结构化模型与 DOM 哪个是事实源；不可单方面决定 | [M1-01b 原件和页面 ID 风险实证](../audits/M1_01B_AUTHORITY_FIDELITY.md)；复杂编辑往返和静态导出视觉比对仍缺 |
| ADR-02 | 稳定 ID 与路径/SVG 映射（[候选 A/B/C 提案](ADR_02_STABLE_ID_PROPOSAL.md)，**尚未接受**） | 外部 ID 即使唯一也可能被复用；只读匹配候选不得自动转移永久身份 | [M1-01c 页面身份](../audits/M1_01C_IDENTITY_MIGRATION.md)、[M1-01d DOM/SVG 候选与冲突](../audits/M1_01D_DOM_REBINDING_EVIDENCE.md)；持久事务、匿名 SVG/资源路径仍待验证 |
| ADR-03 | 组件覆盖范围 | 属性/内容/结构覆盖粒度、嵌套实例 | 三页面复杂共享导航实测 |
| ADR-04 | 历史与检查点 | 项目包中保留多少操作日志 | 大项目体积、存储配额、恢复成本 |
| ADR-05 | 文件夹同步 | 不同浏览器授权、写回与降级方案 | Chrome/Edge/Firefox 实测 |
| ADR-06 | 原生项目扩展名 | 文件类型、可解压、系统识别 | 用户识别与跨系统试用；目前未定 |
| ADR-07 | 开源许可证 | MIT/Apache/GPL 等选型 | 依赖清单、贡献与二次分发目标；目前未定 |
| ADR-08 | 发布平台接入 | 导出引导 vs 可选 OAuth API 一键部署 | 用户需求、成本和安全模型 |
| ADR-09 | 工作区控件与默认布局 | 面板尺寸、常驻分组、快捷键细节 | 实际 UX 试用和截图对照 |

## 4. 变更控制

一条需求变化应走下面流程：

1. **记录用户原话所表达的意图**，区分新确认与 AI 建议。
2. 修改 `01` 对应 `R-ID`（不可复用被删除的编号）。
3. 如改变操作，更新 `02`；改变对象语义更新 `03`；改变项目文件/权限更新 `04`。
4. 更新 `05` 工作包和依赖；同步增加/修改 `06` 验收步骤。
5. 在本文件更新追踪关系、ADR 与变更日志；`08` 的交接包引用最新版本。
6. 旧用例如果失效，标“被替代”并解释原因，不能悄悄删除负面场景。

## 5. 变更日志（文档级）

| 日期 | 版本 | 内容 | 代码是否修改 |
|---|---|---|---|
| 2026-11-17 | 文档 v1.0 | 原 7 份 DOCX 需求/规范/路线/验收文档 | 否 |
| 2026-11-17 | 文档 v2.0 | 改为分离的 MD；补稳定编号、交互契约、任务 ID、AT 用例、AI 交接、追踪与 ADR 机制 | 否 |

## 6. 验收人员注意

文档里的 `未验证` 是主动保守状态，不代表实际代码一定没有相应功能。验收人员应从当前仓库中查证，不得仅因旧版本历史说明或开发者回复声称已通过，就在台账填 `PASS`。
