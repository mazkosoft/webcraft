# Webcraft M5/M6 继续开发与验收记录 — 2026-11-20

本轮基于本地工作区 `M:\git clone\webcraft` 的现有 M5/M6 代码继续开发；没有覆盖 M6 正在进行的其他改动，也没有执行 Git 提交或推送。

## 本轮修复
- `src/source-project.js`：修复 M5 页面排序验证误将路径字符串按对象字段处理的问题（上一轮）。
- `tests/m5-page-order-regression.test.mjs`：新增页面排序 3 组防回归测试（上一轮）。
- `tests/m5-full-page-ui.mjs`：等待页面预览与禁用态结束后切换页面（上一轮）。
- `scripts/source-server.mjs`：新增有 Origin 校验的 POST 预览心跳接口；仅达到 8 个预览槽位上限时，回收超过 3 分钟未续约的会话。
- `src/source-ui.js`：编辑器每 20 秒续约当前预览会话；返回前台时补发心跳，如会话已被回收则重新加载预览。正常编辑会话不被主动占位清理。
- `tests/m0-preview-capacity.test.mjs`：增加服务器容量被耗尽时，放弃会话自动回收、活跃会话保留、错误来源被拒绝的集成测试。

## 已取得的验收结果
| 验收项 | Chrome | Edge |
|---|---|---|
| M5 多页面正式 GUI（整页复制、导航同步、更名排序、撤销重做、保存重开、静态 ZIP） | PASS | PASS |
| M6 AT-01 实战引导与恢复 | PASS | PASS |
| M6 AT-14/15 ZIP 与目录发布 | PASS | PASS |
| M6 AT-16 第三方脚本隔离 | PASS | PASS |
| M6 AT-11/20 交互编辑与导出 | PASS | PASS |
| 更新后的预览服务回归 | M5 Chrome PASS | M6 安全 Edge PASS |
| Node 单元测试（单并发） | colspan 477/477 PASS | |
| 项目生产构建 | colspan PASS（dist/） | |

## 复现命令
```powershell
cd 'M:\git clone\webcraft'
node --test --test-concurrency=1 'tests/*.test.mjs'
node scripts/build.mjs
$env:PORT='48130'; node scripts/server.mjs
# 另开终端
$env:WEBCRAFT_TEST_URL='http://127.0.0.1:48130'
node tests/m5-full-page-ui.mjs
$env:WEBCRAFT_TEST_ONLY='M6 AT-16'
node tests/blank-canvas-ui.mjs
```

## 范围与限制
M6 这里通过的是 4 组针对性真实浏览器验收；并不等于整个项目所有 GUI 场景已一次性通过。
客户端断线后需等待 3 分钟超过会话续约期限，且服务容量达到上限，服务器才会回收该会话；不会因普通页面切换立即删除其他工作台。
本轮未提交/推送到 GitHub。提交前必须先核对本地工作区的真实差异，避免误带入其他并行改动。

## 同日增量：全量 UI 验收与长时预览存活修复

- Chrome 在独立服务 `127.0.0.1:48131` 上连续执行 `tests/blank-canvas-ui.mjs`，**63/63 PASS，0 FAIL**。报告：`test-results/ui-blank-canvas/chrome/interactive-report.json`；运行日志：`test-results/m6-full-chrome-20261120.log`。
- Microsoft Edge 同样连续执行完整浏览器链路，**63/63 PASS，0 FAIL**。报告：`test-results/ui-blank-canvas/edge/interactive-report.json`；运行日志：`test-results/m6-full-edge-20261120.log`。
- 两浏览器累计 126 次实际 GUI 检查，通过项目首页、新建空白画布、图片裁切替换、响应式、多页、图层、SVG、高级样式、M5、M6 全流程。需要用户真实 Adobe Illustrator 样本的可选测试未执行，不纳入 63 个计数。
- 补强 `scripts/source-server.mjs` 的活动租约：浏览器心跳 **或** 预览资源请求均刷新活跃时间；原来的 30 分钟预览空闲计时器不得因纯网页请求稀少而关闭正在续约的编辑器。达到 8 槽位时仅回收超过 3 分钟两类活动均不存在的会话。
- `tests/m0-preview-capacity.test.mjs` 新增真实预览请求保活以及 30 分钟计时边界断言。单项预览服务 4/4 PASS。
- 修改后全项目 Node **478/478 PASS**（`test-results/m6-final-unit-20261120.log`）；`node scripts/build.mjs` **PASS**。
- 完整 GUI 126 项是在最后一项空闲计时器边界修复前完成的；此后另在新服务 `127.0.0.1:48132` 进行了 M6 核心浏览器回归（检查 `test-results/m6-final-{chrome,edge}-20261120.log`）。

**当前范围**：完成 M6 已实现工作流的自动化签收，不等于真实 Netlify 云端部署、用户授权本机目录系统弹窗、跨 OS 验收或对任意第三方脚本的完整安全审计。没有执行 Git 提交与远程推送。
