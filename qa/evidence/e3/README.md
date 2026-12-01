# E3 布局、对齐与空间可视化 · 工程交付证据

基线 `03b07d76de54f418acf8d605e76f148eba5b228f`。依据 [E3 放行与指令](https://github.com/mazkosoft/webcraft/issues/38#issuecomment-7308764572)、提案 08 §09 和 V3 UI-03/07、I-02。改后为收录本说明的提交。只重排既有设计器入口，没有改布局算法、样式作用域、项目格式或历史机制。E0–E2 已批准的默认属性结构保留。

## 真图：同一 ART STUDIO / #hero 布局对象

实际 Chrome for Testing 151、浏览器 100%、DPR 1，选中所选 Grid 后打开布局分类。249px 从真实右栏拖动得到；独立窗口通过现有右键入口打开，再通过停靠菜单浮动。1:1 为同一场景的真实面板裁切，不重采样。

| 场景 | 修改前 | 修改后 |
|---|---|---|
| 1280×720 默认 | [全图](before/1280-dock.webp) · [1:1](before/1280-dock-1to1.webp) | [全图](after/1280-dock.webp) · [1:1](after/1280-dock-1to1.webp) |
| 1440×900 默认 | [全图](before/1440-dock.webp) · [1:1](before/1440-dock-1to1.webp) | [全图](after/1440-dock.webp) · [1:1](after/1440-dock-1to1.webp) |
| 1920×1080 默认 | [全图](before/1920-dock.webp) · [1:1](before/1920-dock-1to1.webp) | [全图](after/1920-dock.webp) · [1:1](after/1920-dock-1to1.webp) |
| 249px 右栏 | [全图](before/249-dock.webp) · [1:1](before/249-dock-1to1.webp) | [全图](after/249-dock.webp) · [1:1](after/249-dock-1to1.webp) |
| 1280 独立布局窗 | [全图](before/floating.webp) · [1:1](before/floating-1to1.webp) | [全图](after/floating.webp) · [1:1](after/floating-1to1.webp) |

[改前实测](before/metrics.json) / [改后实测](after/metrics.json) · [捕获脚本](capture.cjs)。

## 真实任务对照、取舍

起点为 1440 的「布局」分类已打开、右栏无滚动、选中同一 Grid。每次都用真实按钮、在预览页核对计算 CSS。

| 任务 | 修改前 | 修改后 |
|---|---|---|
| 子项居中 | 滚动到折叠段，展开对齐，再点九宫格：2 次点按，最终滚动 384 CSS px。 | 首屏直接点九宫格中心：1 次点按，无滚动。计算结果均为两轴居中。 |
| 统一间距 24px | 1 次点按，但需先滚动，实测滚动 614 CSS px。 | 1 次点按、无滚动。两轴实际得到 24px。 |
| 高频与专业细节 | 精确尺寸、子项顺序和网格轨道排在快速对齐前。1440 快速排列起 y505，九宫格折起，精确间距在 y1032 以下。 | 作用域、排列、九宫格、常用间距在前；精确尺寸、内边距、顺序、轨道继续向下。轨道和详细表达式保留原入口及处理。 |
| 画布直接操作 | 已有画布间距、边距、轨道手柄。 | 保留原命令与反馈，不增加模式或重复控件。按原 S2 检查拖动预览、Escape 取消、键盘 1px、保存重开、单次撤销。 |
| 流动和自由 | 选择的对象与它的子项排列容易混读。 | 排列标题旁只读标明所选对象相对父级（跟随/自由）或共享规则；对象自由摆放继续使用原高级变换，不把它当成第五种子项排列。 |

[改前任务动作](before/actions.json) / [改后任务动作](after/actions.json) · [动作复跑脚本](task-actions.cjs)。新回归实测九宫格、rem 间距、内边距、同一 DOM 移入独立窗、取消/确认 Grid→Flex 与撤销；保留 E2 首屏、圆角及原尺寸断点和导出断言。窄栏和浮窗仍允许垂直滚动去精确尺寸和轨道，保留控件命中区；不用减少字号换一屏。视觉留给总负责人独立核验。
