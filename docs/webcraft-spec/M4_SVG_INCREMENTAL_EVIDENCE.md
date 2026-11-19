# Webcraft M4 SVG 输入/编辑/严格静态输出增量验收

日期：2026-11-19
状态：**工程自动化增量通过，非 AT-13 与 M4 完整验收**

## 变更范围

- `src/drawing.js`：`importSVG` 现在读取 SVG 路径的 `stroke-dasharray`、`stroke-dashoffset`，支持节点属性、继承父 `g` 的描边参数以及受支持 CSS 规则的覆盖；原有填充渐变与独立描边渐变都映射到可编辑矢量模型。单纯包含已成功解析的 `style` 规则不再误报为有损导入。
- `src/static-added-export.js`：对经过 `validateVector` 校验、没有被禁止的实例扩展的多路径可编辑 SVG 放行静态输出（不再仅允许带 `shape` 的单路径图形）。
- `src/native-export.js`：原先的简单 SVG 严格模式扩充为有限数量的路径、`linearGradient`、`radialGradient` 与 `stop`，并在编译时二次执行子元素、父级拓扑、属性、颜色、数值范围、路径语法、渐变局部引用等安全校验。对 script、foreignObject、image、事件属性、非白名单资源及未知 SVG 结构继续拒绝；拒绝时不会产生伪静态导出。
- `src/dom-workspace.js`：对真正存在未支持效果的 SVG，转换前明确列出有损项并请求确认，取消时**不插入/替换任何图层**；重新导入同一文件不会受残留文件选择影响。

## 测试与证据

测试夹具 `tests/fixtures/m4/illustrator-like-paint.svg`：符合 Illustrator 常见导出结构的标准 SVG，包含两条路径、双渐变、组继承样式、CSS 选择器、虚线偏移和线帽连接。它是专门制作的测试 SVG，**不是由真实 Adobe Illustrator 软件导出的验收文件**。

测试夹具 `tests/fixtures/m4/illustrator-complex-filter.svg`：含 SVG filter 的有损转换测试对象，用于确认未获用户批准时源工程保持不变。

`tests/blank-canvas-ui.mjs` 新增三项：
1. 实际文件输入导入双渐变 SVG，修改第二条路径线宽，撤销重做，保存重开，再严格静态输出 ZIP；检查渐变/虚线/路径标识保留，ZIP 中无编辑器运行时代码。
2. 使用纯静态编译器的真实浏览器运行环境验证安全白名单与拒绝用例：脚本、foreignObject、事件、远程引用、恶意色标、无效渐变引用、非法路径均不能被放行为严格静态 SVG。
3. 含滤镜 SVG 导入时拒绝有损确认，验证没有图层新增，保存重开仍然没有变更。

`tests/static-added-export.test.mjs` 更新为有效的 `shapeVector` 模型，涵盖多路径准入、无效矢量与非根级对象拒绝。最终自动化结果见 `VALIDATION.md`。

## 仍须完成

AT-13 的真实 Adobe Illustrator SVG 样本矩阵、`filter/clipPath/mask` 的原样保留并支持整体图形编辑、绝对坐标/变换渐变、外部图片资源、SVG 复杂文本、软件间再导入一致性仍未实现。这些不可被本轮标准 SVG 夹具代替。
M4 的多外观混合与 AT-07 也仍需扩展。不要把此增量标记为 M4、AT-13 或 M7 完成。
