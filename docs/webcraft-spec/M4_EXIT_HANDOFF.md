# Webcraft — M4 交付与退出验收（2026-11-20）

**结论：M4 基础可交付范围完成，可结束无限追加式开发，进入 M5。M4 原始路线图所定义的“所有 Illustrator 外观完全兼容”不应被宣称完成。**

本文件面向后续 AI、开发者和测试人员，清楚界定功能完成、自动化证据和未完成的高级扩展。

## 本轮最终封口实现

- `src/vector-paint-layers.js`：每条编辑器拥有的 SVG 路径，最多增加 4 个**额外填充层**和 4 个**额外描边层**，每层独立透明度、颜色，描边层独立线宽；支持增加、修改、上下排序、删除，非法/超限输入严格拒绝。对象的原始路径、变换和基础填充/描边不改变。
- `src/drawing.js`：扩展的 `fillLayers` / `strokeLayers` 数据通过 `validateVector` 严格验证并统一渲染为附属 SVG `<path>`；保留真正可编辑路径的 `data-vector-path`，辅助绘制路径以 `pointer-events="none"` 防止抢占路径编辑命中，填充层可以保存合法渐变的数据/生成独立渐变资源。
- `src/dom-workspace.js`、`src/design-workflow.css`：可编辑 SVG 的外观检查器显示分层 UI，按所选路径独立操作，每个操作经完整 `validateSource` 后作为单次可撤销 `updatePatches` 提交；复制粘贴的目标几何与源对象不关联。
- `src/style-clipboard.js`：只传输 SVG 路径外观数据（包括多层填充、描边），不复制源路径命令、尺寸、坐标或对象身份。
- `src/native-export.js`：严格静态 SVG 嵌入的受控扩展，只承认编辑器生成的主路径/附属填充和描边路径、允许的绘制属性及指针行为。不引入编辑器运行时或位图转存。
- `src/vector-text-style.js`：多层 SVG 图形样式转 HTML 文字如果不能正确等效，明确拒绝，而不是复制一部分声称成功。
- `src/safe-svg-xml.js`、`src/svg-preserve.js`：修正真实 Illustrator 常见的跨行 `d` 路径参数、旧式静态 `enable-background`、`overflow` 与 `stroke-miterlimit` 的安全保留。继续拒绝脚本、动态 SVG、外链、非法元素和未知 XML。
- 新增 `tests/vector-paint-layers.test.mjs` 和 `tests/blank-canvas-ui.mjs` 的真实双浏览器操作与导出验收。

## M4 范围与退出

| 需求 | 交付状态 | 证据 |
| --- | --- | --- |
| M4-01 文字、基本形状、图片、路径编辑、复杂 SVG 完整资源兜底 | **核心功能完成** | 既有 GUI 路径工具、Illustrator 形态的安全/损失警告、SVG/图片持久化 |
| M4-02 逐路径多层填充、描边、透明度、渐变、阴影、混合 | **可用基线完成** | 本轮多层绘制 + 上轮多阴影；设计不复制对象布局 |
| M4-03 复制粘贴、画布吸管、命名预设、跨工程应用 | **支持目标内完成** | AT-07 浏览器回归、预设批处理和跨类型兼容映射 |
| M4-04 独立 SVG/透明 PNG、网站 HTML/CSS 发布 | **核心功能完成** | 真实下载文件 + ZIP 文件检验，无编辑器运行时 |
| AT-07 兼容外观复制/吸取、不变更 B 几何、A/B 独立、保存重开 | **自动化通过** | Chrome/Edge 真实浏览器测试 |
| AT-13 SVG 简单路径与复杂资源原样导出 | **支持子集自动化通过；广义 Illustrator 外观仍需补样本** | 真实 Adobe 导出标记样本 19.2.0/25.2.1 + 合成滤镜/裁切/蒙版/pattern/元数据测试 |

### 特别补充：真正的 Illustrator SVG 回归（没有提交第三方版权资产）

使用以下公开 Gist 上带有 `Generator: Adobe Illustrator ... SVG Export Plug-In` 注释的原始 SVG，保存到本地忽略追踪的 `test-results/` 文件夹；文件不进入 Git 历史：

- **Adobe Illustrator 25.2.1**，本地 `test-results/illustrator-external-smoke.svg`：
  `https://gist.githubusercontent.com/kevinblumenfeld/fff86533fee18751905cc13df5f50a1d/raw/graph.svg`
- **Adobe Illustrator 19.2.0**，本地 `test-results/illustrator-gradient-external.svg`：
  `https://gist.githubusercontent.com/dirkschulze/cf6be96f3ef54f3cffbef8efca789f3c/raw/AI-SVG-Save-as.svg`

`tests/blank-canvas-ui.mjs` 提供环境变量 `WEBCRAFT_TEST_REAL_AI=1` 时的独立真实样本用例。其检查两个版本的真实来源文件能被安全接纳、在画布以完整资源显示、保存重开、发布为无需编辑器脚本的静态 HTML ZIP，且 ZIP 中的原始 SVG 文件字节与导入文件一致。部分 SVG 未提供 `width/height`，只有 `viewBox`；测试按图层实际布局尺寸检查，不把浏览器默认 `naturalWidth` 误当作 viewBox 尺寸。

**注意证据边界：** 我们验证的是公开文件中 Adobe Export Plug-In 的元数据和代码结构，并非亲手在本地 Adobe Illustrator 里生成后与 Illustrator 参考位图逐像素对照。测试证明**源文件不损坏且能在浏览器渲染并发布**，不能证明每种专有滤镜视觉逐像素等同 Illustrator。原始样本是只读外部来源，不重新分发。

### 已知边界（不再拖延 M4 基线交付）

- 复杂 SVG 的蒙版、滤镜、符号、平铺图案可以作为**单个原样 SVG 图像资源**保留，不会假装每个内部子图形都可编辑；安全白名单之外的内容拒绝或提示有损转换。
- 附加填充/描边层的绘制顺序固定为「基础路径 → 附加填充（按顺序）→ 附加描边（按顺序）」，不能在两种类型之间自由交错排序。
- 附加填充层在模型和 SVG 导出中可保留渐变，但 UI 当前为附加层提供的是颜色、透明度与描边宽度输入，不是完整的逐层独立渐变色标编辑器。
- 分组外观、多段混合滤镜与 Illustrator 的专有外观面板未做到逐对象/逐层的完全对应。不同字体环境、浏览器 SVG 滤镜实现可能使视觉略有差异。
- 跨类型 SVG→HTML 文字仅转换受支持的外观，遇到多层路径绘制等无法精确等效的效果会拒绝，不会丢信息后报告成功。
- 真正覆盖几十种版本、嵌套滤镜、字体替换、路径布尔运算的 Illustrator 专业回归矩阵仍需进一步素材。它是高级兼容延伸任务，不应成为继续无止境开发 M4 基线的理由。

## 重跑命令

```cmd
node --test tests\*.test.mjs
node scripts\build.mjs
set WEBCRAFT_TEST_URL=http://127.0.0.1:48097&& set WEBCRAFT_TEST_REAL_AI=1&& node tests\blank-canvas-ui.mjs
set WEBCRAFT_TEST_URL=http://127.0.0.1:48097&& set WEBCRAFT_TEST_REAL_AI=1&& set WEBCRAFT_CHROME=C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe&& node tests\blank-canvas-ui.mjs
```

上面测试地址仅对应本轮临时本地服务器；后续重新启动服务器时按实际端口修改。自动化最终数据以 `VALIDATION.md` 最新记录为准。

## 工作流决定

**本次封口后停止继续向 M4 添加零散功能，切换到 M5（共享组件/多页面资源）。** 若后续存在可复现的 M4 回归缺陷，按 bugfix 修复；高级 Illustrator 新功能必须有单独样本、验收条件与优先级后再立项。
