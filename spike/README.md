# Milestone 0 spike

Throwaway code that tests the two riskiest parts of the Datum plan. Nothing here is part of the real build. Findings are recorded in [ADR 001](../docs/decisions/001-spike-findings.md).

## What is here

| Path | Purpose |
| --- | --- |
| `tokens/resolver.json` | DTCG 2025.10 resolver document: one primitive set, three modifiers (brand, theme, density) |
| `tokens/**.json` | Placeholder DTCG 2025.10 tokens (OKLCH color objects, dimension objects) |
| `scripts/resolver.mjs` | Minimal resolver adapter, since Style Dictionary 5.8 cannot read resolver documents |
| `scripts/build.mjs` | Runs Style Dictionary per permutation, writes CSS, TypeScript, resolved JSON, and the Figma payload |
| `scripts/check-completeness.mjs` | Fails if any modifier context is missing a token that another context defines |
| `figma/button.spike.json` | Stand-in for the Button spec: layered bindings (base, variant, state) |
| `figma/build.template.js` | Figma Plugin API code run through the Figma Console MCP `figma_execute` tool |
| `scripts/emit-figma-script.mjs` | Inlines the payload and bindings into `dist/figma/build.js` |
| `demo/index.html` | Browser check of all 8 combinations plus nested axis switching |
| `dist/` | Generated output. Do not edit. |

## Commands

Run from `/spike` (Node 22 or later):

```
npm install
npm run build      # tokens to dist/
npm run check      # completeness check across modifier contexts
npm run figma      # emit dist/figma/build.js for figma_execute
node scripts/serve.mjs 4610   # then open http://localhost:4610/demo/
```

The only dependency is `style-dictionary` 5.8.0.
