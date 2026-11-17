# Webcraft M1-01h｜旧 HTML 工程迁移实验向导与可验证 GUI 闭环

- 日期：2026-11-18
- 工作基线：M1-01g / `bf79b8e`；本轮分支：`feat/m1-guided-migration-ui-20261118`
- 关联：TASK-M1-01 / TASK-M1-03 / TASK-M1-05、R-011 / R-016、ADR-01 / ADR-02、AT-10 / AT-18（**整体仍未通过**）
- 状态：**隔离的 M1 实验向导已实现与自动化通过；没有接管正式项目或自动保存；M1 未签收**

## 1. 真实用户入口

在 **HTML 工作台编辑器 → 文件 →「迁移旧工程 ZIP / JSON（M1 实验）…」** 打开新标签页；也可在本地 Webcraft 服务运行时直接访问：

`http://127.0.0.1:4173/m1-migration.html`（如果启动器使用了其他端口，使用相同主机/端口）。

新标签仅加载 `m1-migration.html`、`src/m1-migration-ui.js`、`src/m1-migration-ui.css` 和 M1 已验证的独立 API，不加载正式 `src/app.js`；所以**不会切换正式编辑器正在编辑的项目**。文件菜单原本的「导入网站文件夹…」保持存在、原处理逻辑不变。

1. 选择原 Webcraft **HTML 工作台可编辑工程 ZIP**、**HTML 工作台 JSON**，或已经导出的 **M1 原生 ZIP**。普通「发布网站」ZIP 不具备编辑器元数据，会被拒绝；自由画布 v3 不受支持。
2. 客户端先**只读**校验，展示工程名称、ID、来源、版本、页面/资源、patch 数、历史/预设及原始 ZIP 备份可用性。只读选择不创建 M1 IndexedDB，也不运行导入 HTML 的脚本。
3. 必须勾选隔离库确认、再完整输入工程 ID，按钮才启用。明确提交使用旧工程 `initialize()` 或 M1 ZIP `importValidatedSnapshot()`，只写入实验数据库 `webcraft-m1-atomic-v1-migration-ui`。同 ID 已存在、校验失败等情况拒绝覆盖；关闭浏览器后实验库的修订记录仍可存放，但**不进入正式项目列表**。
4. 成功提交后，从实验库**重新读取**当前修订快照，保留此次上传的旧 ZIP 原始字节、已带来的历史和预设，生成版本化 M1 ZIP 下载。用户可再选择刚导出的 ZIP，以只读模式重新校验；**在同一实验库重复迁入同 ID 会被明确拒绝**。
5. 「取消 / 清空预览」只清除当前未完成的界面选择，不擅自删除此前确认写入的实验记录。

M1 ZIP 内仍是 `webcraft-m1-revision.json` + `editable/current-project.zip` + 可选原版 `backups/legacy-original.zip`。仍由旧 `openPortableProject()` 校验源文件/网站发布副本。CRC32 检查完整性，不是数字签名。

## 2. 实施代码

| 文件 | 本轮内容 |
|---|---|
| `m1-migration.html` | 独立文件选择、只读元数据、明确确认、结果与已知限制 |
| `src/m1-migration-ui.js` | 文件格式判断及大小限制、迁移预览、用户确认门槛、实验库提交、版本化 ZIP 导出 |
| `src/m1-migration-ui.css` | 独立小屏响应式界面，不影响正式编辑器样式 |
| `src/source-ui.js` | HTML 工作台「文件」菜单新增标有 M1 实验的独立标签页入口 |
| `scripts/build.mjs` | M1 新脚本语法检查并纳入 `m1-migration.html` 到 `dist/` |
| `tests/m1-migration-ui-browser.mjs` | 真实浏览器向导端到端和正式文件菜单发现性检查 |

## 3. 自动化证据（2026-11-18）

- `node --test tests/*.test.mjs`：**263/263 PASS**。
- `node scripts/build.mjs`：**PASS**，包含独立迁移页。
- `node tests/m1-migration-ui-browser.mjs`：**Chrome 12/12 PASS，Edge 12/12 PASS**，浏览器自动创建单独临时 Profile。
- `WEBCRAFT_EDITOR_FOLDER_IMPORT=1 node tests/m0-acceptance-browser.mjs`：**Chrome 19/19 PASS，Edge 19/19 PASS**。验证原新建/打开、导入文件夹、画布选中、属性修改、撤销、备份、静态网站 ZIP 导出等未回归。
- 可视证据：`test-results/m1h-preview-chrome.png`、`test-results/m1h-preview-edge.png`（仅保存在本机忽略目录，没有上传用户私有文件）。
- 12 项实际检查包括：无副作用初始页、旧 ZIP 含 HTML/CSS/SVG/patch/历史预览不写库、双重确认、显式迁入、M1 ZIP 可重开、历史与原版字节不变、只读重选、同 ID 拒绝覆盖、篡改身份拒绝、发布 ZIP 拒绝、旧 JSON 预览、取消无副作用、正式菜单入口存在。菜单入口由浏览器 DOM/handler 校验；**没有把真实系统文件对话框或弹窗阻拦策略自动验收当作通过**。

复现（先在独立 PowerShell 窗口启动服务）：

```powershell
cd 'M:\git clone\webcraft'
$env:PORT='43167'
node scripts/server.mjs
# 另一窗口：
$env:WEBCRAFT_TEST_URL='http://127.0.0.1:43167'
node tests/m1-migration-ui-browser.mjs
$env:WEBCRAFT_CHROME='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
node tests/m1-migration-ui-browser.mjs
```

## 4. 重要未完成／下一步

1. **正式编辑器尚不能打开 M1 ZIP 进行编辑。** 该界面是实验向导，不是整合进生产项目列表的迁移入口；旧版正式存储仍为 `homepage-studio`。
2. **同一实验库的重复项目导入被拒绝；界面刷新后不会自动恢复上次的临时原 ZIP/历史/预设。** 当前版本应在确认迁入后立即导出并保存 ZIP，始终保留旧原件。需要下个切片实现历史/预设与项目快照同修订、可重开且允许安全重新导出，不靠临时 JS 会话。
3. 没有支持旧自由画布 v3、外部修改时 DOM/SVG 冲突人工重新绑定 GUI、跨页文件/资源改名原子事务或已发布站点完整重新生成；不能把 M1-01h 的**工程迁移确认**误称为 M1-01e 的**逐对象 DOM 重绑定确认**。
4. `ADR-01`（唯一权威模型）与 `ADR-02`（永久身份）仍是**提案，尚未接受**。AT-10、AT-18 的「真实正式编辑器新建→编辑→原生保存→完全关闭→重开继续编辑→网站导出」尚未统一验证通过。
5. CRC32 不是可信来源签名；实验库也没有云同步或浏览器崩溃/断电级耐久性保证。
6. 工作分支和 Draft PR 应独立审查、可随时撤销菜单入口和实验文件，**不要合并或改写生产 `main`**。

**下一个安全切片建议 M1-01i：把编辑历史/预设并入同一持久修订协议，验证刷新和跨会话恢复之后，才能评估正式项目打开 M1 ZIP 的单一权威路径。**
