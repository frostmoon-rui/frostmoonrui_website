# Paper & Workbench Design System

The site remains a four-language vanilla static generator with its existing Worker backend. Visual styling prioritizes reading clarity, solid paper/slate surfaces, hairline structure and zero decorative clutter, without changing authentication, community records, map requests, hosting or private bot data.

## Visual principles

- **Solid paper and matte workbench surfaces**: Light mode uses warm archival paper (`#f5f6f2` canvas, `#ffffff` surfaces, `#efeee9` sidebar rail, `#dcd9d0` 1px hairlines); dark mode uses matte drafting slate (`#161b20` canvas, `#1d2329` surfaces, `#12171c` rail, `#2e363e` 1px hairlines). No floating multi-color radial aurora backgrounds, no SVG film-noise overlays, and no `backdrop-filter` glass stacking.
- **Restrained corner geometry**: Structural corners follow a compact `4px / 6px / 8px / 10px` scale (`--corner-xs` through `--corner-lg`), replacing oversized `32px–44px` superellipses and inset glossy bevel shadows.
- **Readable local typography**: Headings use crisp system sans-serif stacks tailored per locale (`PingFang SC` / `Noto Sans CJK SC` / `Microsoft YaHei` for Chinese, `Hiragino Kaku Gothic ProN` / `Yu Gothic` for Japanese, native system sans for English and Russian) with upright accent emphasis and monospace metadata. Zero external font CDNs or network requests.
- **Plain navigation and chrome**: No star glyphs (`✦`), numeric sidebar index badges (`01..05`), Unicode sidebar icon prefixes (`⌂ ≋ ⌘ ◎ ✧`), pill eyebrows, glowing card top bars, or portrait catalog stamps (`01 / FROSTMOON`). Inline article links render as underlined editorial text instead of boxed buttons.

## Source ownership

- `theme-base.css` provides the synchronous root canvas palette before `site.css` loads, preserving parser-blocking theme initialization (`theme-init.js`) and the reverse View Transition lifecycle.
- `site.css` defines the shared typography, paper palette, 1px hairline layout, responsive grid, and article reading measure.
- `appearance.css` is generated from the owner's editable accent, highlight and radius settings.
- `polish.css` owns avatar 3-click flip mechanics, contact icons, About/Friends structure, and calm reveal transitions.
- `mobile.css` owns the solid sticky mobile top bar, focus-managed navigation drawer, safe-area insets, and small-screen layout.
- `glass.css` provides clean tactile button, link, tooltip (`pointer-note`), and Studio control states without blur or 3D tilt glare, while preserving `--glass-*` custom properties and pointer variable hooks for `glass.js` and `companions.css`.
- `frost.css` and `editorial.css` serve as the final shared composition and reading-rhythm layers (loaded after `companions.css`), covering the home hub, notebook directory, About layout, secret room, PCB figures, and code blocks.
- `note-filter.js` and `companions.css` remain intact: immediate filter updates with bounded Web Animations and the one-second companion snuggle animation.

## Guardrails

The three separate avatar clicks into `/about-secret/`, half-second pointer hints, manual map load, sidebar-only contacts, public/private boundaries and all four language catalogs remain unchanged. Visual assets add zero network dependencies, third-party fonts, external imagery or npm runtime packages. Forced colors strips shadows and decorative strokes; reduced motion and owner `data-motion="false"` disable animation while keeping all navigation and textual feedback functional.

## Verification

Run `node scripts/build.mjs`, `node --test tests/*.test.mjs`, `python -m unittest discover -s tests -q`, and `git diff --check`. The build must remain deterministic with pure LF line endings.
