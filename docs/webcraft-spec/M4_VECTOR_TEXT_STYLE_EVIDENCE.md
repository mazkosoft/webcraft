# Webcraft M4 / AT-07 可编辑 SVG 到文字的兼容外观迁移 — 增量验收

日期：2026-11-20
状态：工程自动化验收通过；非 M4、AT-07 完整签收

## 用户操作

在画布上选中 Webcraft 可编辑的**单路径 SVG 图形**，设置填充渐变、实色描边、描边宽度、对象透明度以及阴影或混合模式；可以采用三种方式把兼容外观转给一个**可编辑文字对象**：

1. 图形「复制图层样式」 → 选中文字 → 「粘贴为文字样式」。
2. 将图形外观保存到「图层样式预设」后，选中文字并选择、应用该预设。
3. 选中文字 → 「从画布吸取样式」 → 点击画布里的源 SVG。

结果不是截图或位图：文字内容、字号、字体、行高、布局、X/Y、旋转、目标尺寸与源路径都保持独立。线性或径向 SVG 填充渐变转成 CSS 渐变 + `background-clip:text` / `-webkit-background-clip:text`；实色 SVG 描边转成 `-webkit-text-stroke`；源图形的可兼容阴影、滤镜、混合模式和合成透明度继续可调。用户可继续在文字层编辑内容。

**不能精确保留的外观会明确拒绝而不改变目标**：多路径 SVG、SVG 描边渐变、虚线/虚线偏移、填充与描边需要不同 alpha 的情况、额外伪元素外观、非法资源引用。当前 SVG 的端点、连接类型、蒙版/滤镜阵列等并不能按像素精确等效到文字，因此并不将此增量标为完全兼容 Illustrator 外观。

## 实现

- `src/vector-text-style.js`：新增纯函数 `vectorStyleForText` 和 `applyVectorStyleToText`。验证源外观与目标文字尺寸；仅转换支持的属性，拼合源图层与路径透明度；从不复制路径、原始坐标、HTML、事件脚本、图形锚点及布局；复用 `applyLayerStyle` 做深拷贝应用。
- `src/style-clipboard.js`：将 `background-clip`、`-webkit-background-clip`、`-webkit-text-fill-color`、`-webkit-text-stroke` 加入可移植外观白名单，保证转换后的文字复制到另一文字时渐变及描边仍可编辑。
- `src/dom-workspace.js`：粘贴、样式预设和画布吸取三个入口使用同一个转换逻辑；只在选中 Webcraft 文字或纯文本 HTML 标签时启用转换；同页项目记录先经 `validateSource` 验证，再做一次正常 `updatePatches`。SVG→SVG 的原有完整路径外观复制逻辑不变。
- 对无法完全转换的描边渐变等，给出明确原因并保留目标当前状态。

## 自动化证据

- `tests/vector-text-style.test.mjs`：4 组单元测试，验证双向的样式可再次复制、文本编辑/字体/几何保持、线性渐变与实色描边、透明度叠乘、复制对象深拷贝、非法多路径/虚线/描边渐变/非法 CSS 等整笔拒绝，以及原生 HTML `h1` 的布局与 binding 保留。
- `tests/blank-canvas-ui.mjs`：真实 Chrome/Edge 端到端用例。新建可编辑 SVG 矩形→填充渐变、实色描边、透明度与投影→复制并保存预设→新建可编辑文字→复制粘贴→验证实际 computed style、文字、字体、几何和 DOM；Undo/Redo、保存重开→画布吸取另一实色描边并验证文字转换→把源描边切换为 SVG 渐变后验证拒绝且文字完全不变→从独立预设恢复文字样式→下载严格静态网站 ZIP 并验证保留原生 `background-clip:text`、渐变和文字描边，导出结果不包含 `data-studio-export-runtime`，没有降级为不可编辑位图。
- 完整 Node、Chrome、Edge 与构建结果见 `VALIDATION.md`。

**未完成**：不同路径数量的智能匹配、复杂 SVG 描边渐变的文字精确等效、跨全部原生 CSS 对象的双向图形外观映射、真实 Illustrator AT-13 样本矩阵，以及 M4/M5–M7 总体验收。
