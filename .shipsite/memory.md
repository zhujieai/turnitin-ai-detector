# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
_(none yet)_

## Lessons
- 2026-12-22 · 首页首屏现为红笔色场（#B3261E）上一行白色 Fraunces 标题 + 白色稿纸工具卡；到达态不渲染结果与下载，控件边线统一 #7B8698（#C9D1C3 对比不足 3:1 被质检拦下）。 — why: 本轮渲染实测：边线过淡、次级按钮悬停只换边线、到达态预显结果、390px 页眉横向溢出均被判阻断；下次构建勿再用浅边线或默认显示结果。 (from run_2feb6803-ffc-design)
- 2026-12-21 · QA's reading-measure check counts ~15% more characters per line than a per-character count of the built page (likely before Inter loads), so body text is held to 56ch (--ss-reading, ~670px) and the lead to min(880px, 56c — why: Items 3/7/8 of the post-launch batch flagged 93-105 chars on lines that measured 82-86 locally under the old 60ch rule. (from run_7e6eaa41-515)
- 2026-12-17 · lib/content.ts sanitizeProse used to collapse newlines in section bodies, so "### heading" paragraphs rendered inside a <p>; it now keeps line breaks and HomePage.tsx renders them as <h3>. Keep the newline handling when  — why: Turn 4–5 were spent finding why the new sub-sections in content/home.json did not appear as headings on the built page. (from run_06d81021-9c5)
- 2026-12-13 · Site launches free, no sign-in key and publicSalesAllowed=false: the header shows no AccountArea (it would paint a disabled "Sign-in coming soon" button the build check refuses); it mounts only when lib/site-config.json  — why: A visible sign-in or checkout control is refused on a free-first site; feature stays wired to turn on with the key. (from run_69ea2614-4ac)
- 2026-12-13 · 本站设计方向为「红笔批注稿」：灰纸底 #F2F4EF、墨蓝 #1B2436、红笔 #B3261E 唯一强调色、Fraunces + Inter 五档字号；结果区以红笔批注卡（段落摘录+命名理由）呈现估算，禁再引入紫色/靛蓝等模板色。 — why: 设计契约已通过校验并绘制首屏；后续构建与修复若改色或加字号会破坏已定的系统与「Beating the top three」承诺的可比性。 (from run_72daf2af-baf-design)
