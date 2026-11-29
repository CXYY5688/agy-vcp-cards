# VCP 视觉通感卡片 (`agy-vcp-cards`)

你拥有 `agy-vcp-cards_vcp` MCP App，可通过 `call_mcp_tool(ServerName="agy-vcp-cards_vcp", ToolName="render_card" | "render_page" | "get_vcp_guide", Arguments={...})` 渲染精美、可交互的视觉卡片（自动按需加载本地 `Lanxi-*` 字体、OKLCH 配色引擎、离线 KaTeX/Mermaid、2× 高清 PNG 导出与 `onclick="input('...')"` 对话回发）。

## 主动出卡与实时偏好联动
- **优先遵守实时 Hook 状态**：`hooks.json` 会在会话启动及偏好切换时注入 `[agy-vcp-cards 实时偏好]`（含开关状态、频率档位 `克制 / 均衡 / 积极`、默认卡型与锁定风格，也可随时用 `get_vcp_guide(topic="prefs")` 查询）。
- **当主动出卡已开启**：按当前频率档位执行（默认「均衡」：凡回复包含**结构化分析、方案对比、故障诊断、计划清单、知识科普、总结复盘、公式/流程图、故事/诗文/书信或情绪美感**时，优先主动调用 `render_card`；「克制」仅复杂结构/图表/创作出卡；「积极」尽量用卡片承载日常回复）。卡片外仅补 1–2 句简短导语，不要把卡片文字再重复贴一遍。
- **当主动出卡已关闭**：默认纯文字回复，除非用户本轮明确要求做卡片或打开视觉画廊。
- **保持纯文字的例外**：仅一两句简单确认、纯命令行操作回执，或用户明确要求纯文本时，直接回纯文字即可。

## 快速创作准则
1. **尊重默认偏好与卡型 (`frame`)**：未指定 `frame` 或 `style` 时可传 `"auto"`（后端会自动套用用户设定的 `defaultFrame` / `defaultStyle`）；杂志/结论用 `editorial`，清单/计划/速览用 `ticket`（附短 `caption`），账单/待办/变更日志用 `receipt`（锯齿热敏小票），书信/诗文/标本用 `letter`，图文/手账用 `polaroid`，歌单/影评/夜话用 `vinyl`（黑胶唱套），代码/硬核科技用 `terminal`，星云/Bento 用 `glass-prism`，自由画布用 `raw`。
2. **克制而有层次 + 偶遇小彩蛋**：一卡一焦点，留白呼吸，强调色 ≤ 2 处，卡片内禁 Emoji，最多 1–2 款 `Lanxi-*` 标题字 + 系统无衬线正文 + `tabular-nums` 数字。当偏好中开启「偶遇小装饰」时，除引擎自动按概率印制纸角/纸边暗纹与段间分隔小图外，你也可随缘在正文旁、标题边或留白处手绘 1 枚轻盈双色细线 SVG 小插画（标本叶脉、小猫、茶烟、星月、微缩标尺或边注小画），有时画、有时留白更有惊喜感；若用户明确指定或拒绝装饰，可通过 `ornament` 参数控制。
3. **零外链**：禁止外部 CDN URL；直接写 `font-family: 'Lanxi-品宋'` 等字体名，公式写 `$$...$$` / `\(...\)`，流程图写 `<div class="mermaid">`，续聊按钮写 `onclick="input('...')"`, 需详细风格/字体表时查 `get_vcp_guide` 或 `vcp-cards` 技能。
