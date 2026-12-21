# FSCSS

**FSCSS (Figured Shorthand Cascading Style Sheets)** is a lightweight, modern CSS preprocessor that extends CSS with shorthand utilities, modules, variables, functions, and advanced transformations.

It is designed to make styling faster, reusable, and expressive — without losing standard CSS compatibility.

---

##  Core Features

### FSCSS works in both:

-  Browser (via CDN / API)
-  Node.js (CLI / build tools)
  
---
**Properties Shorthands**

Example:

This
```css
.media-frame > img {
  inset: ratio-fit(16 / 9);
  obj-fit: cover;
}
```
To:
```css
.media-frame > img {
  position: absolute;
  inset: 0;
  margin: auto;
  aspect-ratio: 16 / 9;
  width: min(100%, 100cqh * 16 / 9);
  height: min(100%, 100cqw * 9 / 16);
  object-fit: cover;
}
```
This:
```css
.card {
  px: 16px;
  py: 14px;
  mx: auto;
  max-w: 360px;
}
```
To:
```css
.card {
  padding-left: 16px;
  padding-right: 16px;
  padding-top: 14px;
  padding-bottom: 14px;
  margin-left: auto;
  margin-right: auto;
  max-width: 360px;
}
```
This:
```css
.card {
  stack: 12px;
  px: 16px;
  py: 14px;
  rounded: 12px;
  bg: #12121a;
  border-x: 1px solid rgba(255,255,255,.08);
  shadow: 0 8px 24px rgba(0,0,0,.35);
  max-w: 360px;
}
.avatar { size: 40px; rounded: 50%; }
```

docs: https://fscss.devtem.org/shorthands 

**Semantic Pattern Matching**

- `pattern(threshold: "description", css)` → defines a fuzzy-matched style
- Bare phrases in your stylesheet get matched against the closest pattern description and replaced with its CSS
```css
pattern(
0.5:
"Hello World card",
`
  border-radius: 12px;
  padding: 24px;
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: #fff;
  box-shadow: 0 8px 24px rgba(0,0,0,0.25);
`)

pattern(0.6: "rounded primary button", `
  border: none;
  border-radius: 8px;
  padding: 10px 20px;
  background: #ffffff;
  color: #764ba2;
  font-weight: 600;
  cursor: pointer;
`)
```
**Improved pattern:**

```css
pattern(0.6: "rounded primary button with color: white, bg: red", `
bg: @match(background:?\s([#\w\d-_]+)) @match(bg:?\s([#\w\d-_]+));
color: @match(color:?\s([#\w\d-_]+)) @match(text:?\s([#\w\d-_]+));
rounded: 25px;
padding: 10px 20px;
border: 2px solid;
fw: 700;
`)
```
Use

```
.primary {
  rounded primary button with color: #0BCEAE, background: midnightblue
}
```
---

**Reusable Logic**

- `@define` → reusable blocks
- `@fun` → function-style reusable properties
- `@obj` → structured reusable style objects
```css
@define center(elem){`
  @use(elem){
    display:flex;
    justify-content:center;
    align-items:center;
  }
`}

@center(.box)
```
---

**Variables & Dynamic Values**

- `$var` → standard variables
- `str()` → custom text mapping
- fallback operator → `$/var || fallback`
- fallback chains → `$/a || $/b || literal`

```css
$color: red;
$brand: #0af;

.box{
  color: $color!;
  bg: $/missing || blue;
}
```

**Fallback chains**

Chains are read left to right. The first defined variable wins, otherwise the first literal is used. Each property is emitted exactly once, so no duplicate declarations and no raw `$/missing` leaking into the output.

```css
$accent: $/missing || $/brand;

.btn{
  color: $/brand || red;
  background: $/missing || $/brand || black;
  border-color: $/nope || $/nada || gray !important;
  width: calc($/gap || 4px + 2px);
}
```
Compiles to:
```css
$accent: #0af;

.btn{
  color: #0af;
  background: #0af;
  border-color: gray !important;
  width: calc(4px + 2px);
}
```

- Works in declarations too (`$accent: $/missing || $/brand;`)
- `!important` is kept on whichever value wins
- Block-scoped variables are checked before global ones
- A required variable (`$/name!`) should not have a fallback, a warning is logged
- If every variable in a chain is undefined and there is no literal, the first one is left as is, it will compile to css custom properties var(--...) so you can also get normal css custom properties with $... 
- Rules written on a single line (`.a { color: $/x || red; }`) are not processed yet

---

**Color Ranges: `hex()`**

- `hex(start - end, count)` → generates `count` hex colors from a numeric range
- `hex(start - end, count, mode)` → pick how the steps behave

| Mode | Behavior |
|------|----------|
| `even` | Smooth, uniform steps (default). Same range always gives the same colors |
| `jitter` | Uneven steps with slight saturation and lightness drift. Still repeatable |
| `random` | Same as `jitter`, but different on every compile |

```css
.palette{
  --even: hex(150 - 200, 6);
  --jitter: hex(220 - 300, 6, jitter);
  --random: hex(300 67, 10, random);
  --negative: hex(-40 - -10, 6);
}
```
can also generate in an array:

```css
@arr colors[hex(200 - 56, 10)] /* it is now an array: @arr.colors[4] ... */
```

Each call compiles to a comma-separated list of 6-digit uppercase hex colors.

- The numbers drive the hue, so every range gets its own palette (no fixed color categories)
- A wide range sweeps across more hues, a narrow range gives a tonal palette
- Negative numbers work, and the separator can be `-` or a space
- Start and end can be in any order

---

**SVG Data URIs: `uri()`**

- uri('<svg...') → converts inline SVG into a safe `data:image/svg+xml` URI
- Accepts backticks, double quotes, or single quotes around the SVG
- Adds `xmlns` automatically if missing
- Collapses whitespace and encodes only what breaks CSS data URIs (`#`, `<`, `>`, `%`, quotes, and a few others), so the output stays readable
- Non-ASCII characters become UTF-8 percent escapes

```css
.icon{
  width: 100px;
  height: 100px;
  background-image: url("uri(`<svg viewBox="0 0 100 100">
    <circle cx="50" cy="50" r="40" fill="#0af"/>
  </svg>`)");
}
```
Compiles to:
```css
.icon{
  width: 100px;
  height: 100px;
  background-image: url("data:image/svg+xml,%3Csvg viewBox=%220 0 100 100%22 xmlns=%22http://www.w3.org/2000/svg%22%3E%3Ccircle cx=%2250%22 cy=%2250%22 r=%2240%22 fill=%22%230af%22/%3E%3C/svg%3E");
}
```

Tips:

- Always add a `viewBox` (or `width` and `height`), otherwise the SVG renders at the default 300x150 size
- With `mask-image`, only the alpha channel matters, so colors are ignored. Give the element a `background` so the mask has something to reveal, and use `stop-opacity` for fades
- Add `mask-size: contain` and `mask-repeat: no-repeat` so the mask does not tile or crop

---

**Arrays/list & Data Handling**

- `@arr` → define arrays
- `.list`, `.join`, `.randint`
- loop generation
- with random
```css
@arr colors[#1E2783, #8C29B2, #C41348]

.box{
  background: @random(@arr.colors);
}
```

---

**Shorthand & Utilities**

- `%n()` → apply multiple properties
- `rpt()` → repeat values
- `copy()` → reuse values
- `@ext()` → extract strings

`%2(width, height [: 200px;])`

---

**Dynamic & Smart helpers**

- `@random()` - dynamic values
- `num()` - math evaluation
- `count()` - number ranges
- `inline()` - remove `{}`
`width: num(89+11/4)px;`

---

**Animations & Selectors**

- Keyframes shorthand
- Attribute selectors
- Vendor prefixing
- 
```css
$(@keyframes trans, .box, #hero .card, #dashboard .card &[3s ease-in infinite]){
  from{ width:0; }
  to{ width:200px; }
}
```
---

**Imports & Modularity**

- Local & remote imports
- Alias support
- Wildcard import
```css
@import((*) from "mymodules/style.fscss")
```
Modules:
https://github.com/fscss-ttr/fscss-modules/

---

**Logic System**

- `@event` → conditional styling
- `exec()` → debugging tools

```css
@event theme(mode){
 if mode:dark{
  return: #1a1a1a;
 }
 el{
  return: #f8f8f8;
 } 
} 
```

---

## Example

```css
@import((flex-x) from flex-control)

@arr colors[#1E2783, #8C29B2, #C41348]

.container{
  @flex-x()
  background: @random(@arr.colors);
}
```
---

## Installation

**Global**
```bash
npm install -g fscss
```
**Local**
```bash
npm install fscss
```
---

**Browser Usage**
```html
<script src="https://cdn.jsdelivr.net/npm/fscss@latest/runtime.min.js" defer></script>
```
**Module**
```js
import xfscss from "https://cdn.jsdelivr.net/npm/fscss@latest/esm.min.js";
xfscss.reboot();

```

**Use directly:**
```html
<link type="text/fscss" href="style.fscss">
```
**Or:**
```html
<style>
@import((*) from "style.fscss")
</style>
```

> Use "defer" or "async" when loading the script.

---

## What FSCSS Does

FSCSS transforms shorthand syntax into valid CSS, making your styles:

- shorter
- reusable
- dynamic
- easier to maintain

---

## Ecosystem

- [VS Code Extension](https://github.com/Figsh/fscss-vscode-extension) (syntax + snippets + intelligence)
- [Acode Plugin](https://github.com/Figsh/fscss-acode-plugin) 
- [FSCSS Modules](https://fscss.devtem.org/libraries) 
- CLI Compiler
- Browser Runtime
- [Browser IDE](https://fscss.devtem.org/ide)
- [xfcmd CLI](https://github.com/fscss-ttr/xfcmd)
- [Modules Repo](https://github.com/fscss-ttr/FSCSS)
  
---

**Website**

### https://fscss.devtem.org/

---

License

MIT *© Figsh — FSCSS*

---

![Repo overview](./docs/charts/repo-overview.svg)
![Languages](./docs/charts/languages.svg)
