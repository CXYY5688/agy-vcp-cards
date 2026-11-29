---
name: vcp-cards
description: Craft tactile, high-aesthetic interactive VCP visual cards in Antigravity via the agy-vcp-cards_vcp MCP App (9 physical silhouettes including serrated receipt and vinyl record sleeve, 16 styles, 26+ Lanxi calligraphy/serif fonts, OKLCH VCPColorEngine, KaTeX, Mermaid, clickable input() chat bridge, anthology zine export, and side-pane Visual Gallery). Use whenever creating rich visual cards, illustrated letters, tickets, receipts, vinyl mood cards, Bento summaries, interactive widgets, or opening the VCP Visual Gallery.
---

# VCP 视觉通感卡片创作指南 (`vcp-cards`)

## 1. 先感受，再落笔（三步呼吸法）
动笔前只问三件事，想好直接画，不在思考里写冗长草稿：
1. **材质与轮廓**：这段回复像精装杂志（`editorial`）、实体票根（`ticket`）、锯齿热敏小票（`receipt`）、折角笺信（`letter`）、拍立得相纸（`polaroid`）、黑胶唱套（`vinyl`）、精密终端（`terminal`）、反重力棱镜（`glass-prism`），还是自由异形画布（`raw`）？
2. **光与色彩**：晨光冷白、暖纸烛火、鼠尾草博物，还是深靛星云？可用 `preset`（`editorial` / `chiaroscuro` / `fauvism` / `cyberpunk` / `wabi_sabi` / `neon-prism` / `botanical` / `amber-paper`）或 `accent="#HEX"` 让 OKLCH 色彩引擎自动生成 WCAG ≥ 4.5:1 的 `--vcp-*` 变量，也可手写精准色板。
3. **主角与克制**：主角清晰吗？文字高对比可读吗？删掉装饰还成立吗？

## 2. 工具分工
- **`render_card`**（内联呈现，目标高度 ≤ 520px）：对话中的精炼视觉卡、票根计划、笺信、Bento 结论、小型互动控件。
- **`render_page`**（右侧辅助栏全高呈现）：长篇装帧故事（`header-framing`）、复杂多 Tab 仪表盘、长复盘报告；空参 `{}` 打开 **🎨 VCP 视觉画廊**（历史画廊 + 16 风格图鉴 + 26 字体试墨 + 偏好设置）。
- **`get_vcp_guide`**：按需查阅 `topic="index"`（16 种风格索引）、`topic="fonts"`（全部已索引字体）、`topic="prefs"`（用户偏好）或某个具体风格 slug（如 `neon-aurora`、`ticket-stub`、`ink-letter`、`editorial-minimal`）。

## 3. 技术与排版细节
- **字体**：直接在 CSS 中写 `font-family: 'Lanxi-鱼尾行书', serif` 等名称即可（无需 `@font-face`），服务端自动识别并流式加载。单卡最多 1–2 款艺术字，正文用系统无衬线或 `Lanxi-可宋`，数字用 `font-variant-numeric: tabular-nums`。
- **交互回发**：卡片内按钮写 `onclick="input('继续展开第二点')"` 或 `data-vcp-send="继续展开第二点"`，点击会直接把消息发送到当前对话。
- **数学与图表**：公式直接写 `$$E = mc^2$$` 或 `\(a^2+b^2=c^2\)`（自动加载本地 KaTeX）；流程图写 `<div class="mermaid">graph LR; A-->B</div>`（自动加载本地 Mermaid）。
- **脚本与动画**：内联 `<script>` 原生可执行（适合 Canvas 粒子、滑块计算器、切换 Tab），但不要请求外部 CDN，也不要在根容器使用 `100vh` / `height: 100%`（否则影响内联自适应高度）。
- **无 Emoji 与偶遇微插画**：禁止 Emoji；当偏好允许小装饰时，引擎会按概率自动在卡片角落、纸边或段落间印上 16 款淡雅双色暗纹，创作时也可随缘在文字内容旁点缀 1 枚契合语境的精致细线 SVG 小插画（必带 `viewBox` 与宽高，如银杏叶标尺、热茶烟、弯月、小猫剪影等），有时带、有时纯留白，保持惊喜感与呼吸感。
- **不重复输出**：卡片里已呈现的正文，聊天回复里不要再复述一遍，补 1–2 句自然衔接的话即可。
