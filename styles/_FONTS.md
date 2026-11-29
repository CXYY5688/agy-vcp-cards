# 字体场景速查（styles/_FONTS.md · agy-vcp-cards）

> **零配置用法**：直接在卡片 CSS / 内联样式里写 `font-family: 'Lanxi-XXX', serif`（例如 `font-family: 'Lanxi-鱼尾行书', serif`），MCP Server 会自动扫描 HTML 中引用的字体名并按需传输加载，**完全不需要手写 `@font-face` 或本地 URL**！

## 场景 → 字体速查（26 款离线即用）

| 场景 | 推荐 `font-family` | 性格与用途 |
|---|---|---|
| 报刊 · 头条 · 大标题 | `Lanxi-鱼尾行书` · `Lanxi-狂派手书` · `Lanxi-超粗黑` | 鱼尾大气沉稳、狂派泼墨奔放、超粗黑强冲击 |
| 文学 · 散文 · 书信 · 诗意 | `Lanxi-春兰茅坤` · `Lanxi-MaShanZheng` · `Lanxi-WenKai` · `Lanxi-WenKaiLight` | 春兰茅坤真手迹温度；WenKai 端庄楷书 |
| 杂志 · 极简 · 精装宋体 | `Lanxi-品宋` · `Lanxi-朗宋` · `Lanxi-可宋` · `Lanxi-颜宋` | 品宋/朗宋做杂志大标题；可宋 15px 适合轻奢正文 |
| 数据 · 理性 · 现代科技 | `Lanxi-静黑超细` · `Lanxi-点黑` · `Lanxi-HeiTi` · `Lanxi-HeiTiBold` · `Lanxi-HeiTiLight` | 静黑空灵优雅、点黑前卫几何 |
| 江湖 · 武侠 · 热血 | `Lanxi-狂侠体` · `Lanxi-狂派手书` | 豪放侠气、笔锋凌厉 |
| 可爱 · 手账 · 少女（仅手账场景） | `Lanxi-秀英体` · `Lanxi-暗恋初夏` · `Lanxi-初心少女` · `Lanxi-丫丫体` · `Lanxi-喵喵` · `Lanxi-叮叮` · `Lanxi-卡通` | 仅限手账/日记/轻松卡片，不用于严肃数据/商务 |
| 英文花体 · 仪式感 | `Lanxi-GreatVibes` | 英文刊头、请柬、签名落款 |
| 繁体竖排 · 题签 | `Lanxi-鱼尾行书繁` | 繁体字库，须配繁体内容 |

## 三条字体纪律
1. **克制**：单张卡片最多用 **1–2 款艺术字**（主标题/诗眼用艺术字，正文用系统无衬线或 `Lanxi-可宋`，数字用 `tabular-nums`）。
2. **对味**：数据/技术卡不上萌系手账体，温情信笺不上硬核超粗黑。
3. **显式声明**：需要书法/宋体的元素，直接在该元素或其类选择器上声明 `font-family`。
