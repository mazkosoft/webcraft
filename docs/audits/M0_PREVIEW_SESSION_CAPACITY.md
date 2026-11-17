# Webcraft M0 — 原网页预览会话满载时的页面切换

- 日期：2026-11-17
- 基线：`fix/m0-dock-chooser-dismiss-20261117`，GitHub 提交 `8a5a447`
- 当前分支：`fix/m0-preview-session-replace-20261117`
- 范围：预览 HTTP 会话生命周期和对应测试；无文档格式、导出结构或 M1 对象模型修改
- 浏览器范围：按用户决定，只将 Chrome、Edge 作为 M0 必须支持的浏览器

## 确认的服务端缺陷

`scripts/source-server.mjs` 对最多 8 个预览会话执行硬限制；`src/source-ui.js:refresh()` 原先先 POST 新会话，成功后再 DELETE 已存在的旧会话。

因此在现有 8 个会话时，即使一个编辑器只需要把自己的预览从 `about.html` 切换到 `works.html`，服务器也会先拒绝第 9 次 POST，旧预览仍显示上一页。由于 `changed()` 的异步保存更新状态，这类现象有时显示为“页面下拉框已变、预览没有跟随变化”。

**修复前回归**：执行 `node --test tests/m0-preview-capacity.test.mjs`，要求当前编辑器在 8/8 满载时替换预览，得到 `400 !== 200`，FAIL。问题是确定存在的容量边界缺陷。

## 最小修复

- 客户端的 `refresh()` 请求增加 `X-Webcraft-Replaces-Preview` 请求头，包含当前仍有效的预览会话随机 ID；首次打开页面不携带这个头。
- 服务器保留原先的 8 会话常规上限。**仅当请求携带能够命中活动预览会话的随机 token 且正常 8 个名额已用尽时，才允许额外的 1 个临时交接会话。**
- 新会话建立后，客户端按原来流程主动关闭旧会话。服务器不提前关闭旧预览，因此新会话构建失败／页面加载取消时不会因为本次改动而立即失去旧预览。
- 新增 `pendingSessions` 计数，预约创建中的容量，阻止多个并发 POST 在边界绕过限制。
- 非法旧会话 token 或与旧会话无关的新编辑器仍被拒绝；临时交接最多只允许 1 个超额名额。新旧会话的删除、30 分钟过期及来源校验保留不变。

## 自动化证据

### HTTP 服务端容量测试

`tests/m0-preview-capacity.test.mjs` 使用真实 `sourceAPI`、真实临时 HTTP 监听和 8 个真实预览服务测试以下内容：

1. 8 个独立预览正常建立；
2. 第 9 个无替换凭据的新预览被拒绝（HTTP 400）；
3. 不存在的旧预览 token 无法绕过容量限制（HTTP 400）；
4. 合法旧预览 token 可在满载时准备新预览（HTTP 200），新预览正确返回 `about.html`；
5. 旧预览在客户端确认前仍可访问；
6. 第 9 个独立预览仍被拒绝；客户端删除旧预览后，下一个编辑器也能完成合法换页；
7. 第二次换页和旧会话释放后，独立的新会话仍受上限约束；
8. `finally` 清理所有测试会话及主 HTTP 监听，不使用用户现有的预览进程。

结果：**PASS**。

### Chrome / Edge 实际端到端满载

在 `tests/m0-acceptance-browser.mjs` 中新增可选 `WEBCRAFT_PREVIEW_CAPACITY_STRESS=1` 场景：

- 正常导入真实 FIX-B 三页工程，浏览器切到 `about.html`；
- 用同源真实 POST 建立 **7 个额外会话**，加上正在编辑的 1 个预览，正好达到 8/8（第 9 个同源占位 POST 返回 400，证明上限已到达）；
- 使用实际页面下拉框的 `change`，从 `about.html` 切换到 `works.html`；
- 断言下拉框恢复可用、预览 iframe 的 `src` 指向 `works.html`、真正的 iframe DOM 显示“我的作品”；
- 无论成功失败，`finally` 都 DELETE 额外的测试会话。

结果：**Chrome 19/19 PASS、Edge 19/19 PASS**。Edge 的 `interactive-report.json` 实际记录 `fillers=7`、`entry=works.html`、`preview=我的作品`。

普通模式不启用该环境变量，仍为原先 18 项验收。

### 其他回归

- `node --test tests/*.test.mjs`：**223/223 PASS**（新增 1 项容量测试）。
- `node scripts/build.mjs`：**PASS**。
- Chrome 面板、历史、停靠菜单：**34/34 PASS**。
- 语法检查：`scripts/source-server.mjs`、`src/source-ui.js`、`tests/m0-acceptance-browser.mjs` PASS。

## 复现命令

从 `M:\git clone\webcraft` 启动**新服务**，例如：

```powershell
$env:PORT='43157'
node scripts/server.mjs
```

另一个终端运行：

```powershell
$env:WEBCRAFT_TEST_URL='http://127.0.0.1:43157'
$env:WEBCRAFT_PREVIEW_CAPACITY_STRESS='1'
node tests/m0-acceptance-browser.mjs

$env:WEBCRAFT_CHROME='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
node tests/m0-acceptance-browser.mjs
```

## 保留的风险 / 禁止外推

- 本次复现的是 **8/8 容量限制必然造成的页面切换失败**，并已在满载条件下修复。
- 上一轮老服务器 `43155` 的 Chrome `17/18` 超时很可能相关，但当时未捕捉到服务端具体 400 响应，**不能认定唯一原因已经证实或所有老服务器竞态都已根治**。应继续跟踪 `M0-RISK-07`。
- M0 五项由独立设计师完成的真实 GUI 使用和连续录屏仍 NOT_RUN；Windows 物理 125% DPI 未测。用户已接受 Chrome 与 Edge 作为浏览器验收范围。
- 不合并 main；保持 Draft PR；不提前开始 M1。
