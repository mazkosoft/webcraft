# Webcraft M7-02 · 窄屏工具入口与独立弹窗联动修复

日期：2026-11-20
本地项目：`M:\git clone\webcraft`
状态：M7 局部改动已完成；不代表整个 M7 或外网发布通过。

## 问题复现

在 390px 宿主编辑器视口下，新建可编辑工程，进入「实战引导」第二阶段“组织布局”，点击“打开布局工具”：

1. 修复前：代码能切换/选中 Properties 页签，但属性抽屉仍然 `display:none`，`data-compact-dock=""`，用户看不到设置。新增真实浏览器检查实际出现 `{side:"",shown:"none",expanded:"false"}`，确认了缺陷。
2. 修复前：属性抽屉打开时，在编辑器顶部文档工具栏点击，抽屉仍悬浮遮挡画布，不能满足“点击抽屉外部关闭”的行为。
3. 加入文档级关闭侦听后又发现需要限定作用域：颜色选择器 `src/color-picker.js` 的 `dialog` 附着在 `document.body`，不在当前工作区布局内部。若任何全局 body 点击都收起属性栏，则取色操作也会让原面板消失。独立的 body `pointerdown` 测试先稳定复现误关闭，再修复。

## 代码修改

`src/workspace-layout.js`：

- `show(id,true)` 如果在宽度 ≤650px 的窄屏模式、目标面板位于左或右停靠区，则在切换原面板状态后显式展开对应的抽屉，并更新 `aria-expanded`。这保留原本的工作区状态与图层/属性数据模型。
- 点击抽屉外关闭时，文档级捕获侦听器仅接受**当前编辑器外壳**（最近的 `dialog`，若不存在则使用工作区根节点）内的指针事件；点击抽屉本体和抽屉开关保留正常操作。当前编辑器外壳以外的取色器、浏览器原生弹窗和其他弹窗不会触发隐藏。
- 继续复用同一面板 DOM，保留原有的 Escape、焦点恢复、桌面停靠行为，并在工作区销毁时清除监听器。不更改本地项目结构、持久面板宽度或网站导出。

`tests/blank-canvas-ui.mjs`：在 M7 真浏览器用例中覆盖实际引导流程、窄屏右抽屉自动展开、点击外层独立弹窗不误关闭、点击顶部工具栏收起以及原有宽窄屏和弹窗无障碍测试。

## 测试流程

```powershell
cd 'M:\git clone\webcraft'
$env:PORT='48138'; node scripts/server.mjs
# 另开终端
$env:WEBCRAFT_TEST_URL='http://127.0.0.1:48138'
$env:WEBCRAFT_TEST_ONLY='M7 keyboard'
node tests/blank-canvas-ui.mjs
# Edge：设置 WEBCRAFT_CHROME='C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
# 完整 GUI：删除 WEBCRAFT_TEST_ONLY 后重跑同一脚本。
node --test --test-concurrency=1 'tests/*.test.mjs'
node scripts/build.mjs
```

专项 M7 检查已在 Chrome 和 Edge 通过。完整 GUI、单元与生产构建结果以同日 `VALIDATION.md` 和 `test-results/m7-panel-modal-final-*.log` 为最终依据。

## 发布门禁仍然存在

本机 Firefox 可执行文件未在通常安装路径找到，也未通过 PATH 找到对应命令，因此**Firefox 未验收**，不能把 Chrome/Edge 通过冒充成 Firefox 通过。未擅自安装浏览器。真实屏幕阅读器、真实移动触摸、用户任务试用、素材授权和真实 Netlify 云端发布同样未签收。

本次无 Git 提交、无远端推送、无自动云部署。
