# tokens/AGENTS.md

DTCG 2025.10 token source. This folder and `resolver.json` are the only places token values are authored; every output is built from them by `ds build`. All values are throwaway placeholders until the owner makes real color and type decisions.

Before changing how tokens are organized, read the ADR behind it: [004](../docs/decisions/004-axis-model.md) axes and tiers, [005](../docs/decisions/005-shared-control-tier.md) the shared control tier, [006](../docs/decisions/006-fixed-type-scale.md) the type scale and icon sizes, [007](../docs/decisions/007-oklch-scales-and-contrast.md) palette scales and contrast, [008](../docs/decisions/008-token-outputs.md) outputs and units.

## How the files combine

`resolver.json` lists two sets and three modifiers, merged in this order (later files win):

| Layer | Files | Holds |
| --- | --- | --- |
| set `primitives` | `primitives/palette.scales.json`, `primitives/dimension.json`, `primitives/type-scale.json`, `primitives/font.json` | `palette.*` colors, expanded from OKLCH scale definitions at build time; `dimension.size.*`, `dimension.radius.*`, `dimension.border.*`, `dimension.offset.*`; `font.size.*`, `font.leading.*`, `font.line-height.*`, expanded from the type scale definition; `font.family.*`, `font.weight.*`, `font.letter-spacing.*` |
| set `semantic` | `semantic/base.json` | semantic tokens whose authored value no axis changes: `border.width.*`, `radius.{sm,md,lg,full}`, `focus.ring.*`, `icon.size.{sm,md,lg}`, `icon.stroke-width`, the container steps `container.{sm,md,lg}` (the widths a component that fills its parent can respond to, ADR 020), and the typography composites `typography.{body,label,heading,code}.{sm,md,lg}`, which reference brand families and density steps |
| modifier `brand` (a, b) | `brand/a.json`, `brand/b.json` | brand slots: `brand.accent.*`, `brand.radius.*`, `brand.font.family.{body,heading,code}`, pointing at primitives |
| modifier `theme` (light, dark) | `theme/light.json`, `theme/dark.json` | semantic colors: `color.surface.*`, `color.text.*`, `color.icon.*`, `color.border.*`, `color.action.*`, `color.focus.ring` |
| modifier `density` (comfortable, compact) | `density/*.json` | semantic spacing `space.2xs` to `space.2xl`, the text steps `type.{sm,md,lg}.{font-size,line-height,leading}` (compact moves each down one type scale step), and the provisional shared control tier `control.{sm,md,lg}.{height,padding-inline,gap,font-size,radius}` |

Components only ever reference semantic and control tokens, never `palette.*`, `dimension.*`, or `brand.*`.

## Rules

- **Every context of a modifier defines the same token names.** Add a token to `brand/a.json`, and add it to `brand/b.json` in the same change.
- **A difference lives in the axis that varies.** A token whose value differs between contexts may not reference another axis: brands map slots to primitives, and the theme maps semantics to slots. If one brand needs a different dark color, add a brand slot (for example `brand.accent.on-dark`) rather than making the theme depend on the brand (ADR 001, finding 3). Theme colors are the exception, since the CSS folds light and dark into one `light-dark()` value.
- **Names are lowercase dot-separated segments** (letters, digits, hyphens). `palette.*`, `dimension.*`, and `font.*` live only in the primitive set; `brand.*` lives only in the brand files.
- **Each token is defined once per combination.** A token in a set is never redefined in a modifier, and one name belongs to one axis.
- **A shared-tier group needs two users.** A group that several components share (today only `control`) carries `"$extensions": { "org.datum.shared": {} }` on the group, in every file that defines it. It is admitted once at least two component specs use it; with fewer, `ds validate` fails. A new group starts as `{ "provisional": true }`, which only warns while fewer than two specs use it, and warns again once two do, so the flag is dropped then. `control` stays provisional until a second component spec (Input, say) binds it.
- **Only token groups at the root of a file.** A root `$description` collides when files merge; `ds validate` rejects it. File notes go here.
- **Colors come from the scale definition.** Change a hue, its peak chroma, or the shared lightness and chroma curves in `primitives/palette.scales.json` (schema: `schema/scale.schema.json`); never type palette steps by hand. Steps that would leave sRGB get less chroma, keeping lightness and hue.
- **Type sizes come from the type scale definition.** Each step in `primitives/type-scale.json` (schema: `schema/type-scale.schema.json`) is a font size and a leading in whole pixels; the build writes `font.line-height.<step>` as their ratio, the number DTCG typography expects. The scale is fixed (no fluid type). Headings keep their step in both densities; body, label, and control text follow `type.{sm,md,lg}`. `icon.size.<size>` aliases `type.<size>.leading`, so an icon and its label share a row height in both densities.
- **Typography composites name all five properties**: `fontFamily`, `fontSize`, `fontWeight`, `letterSpacing`, `lineHeight`. `ds validate` rejects a missing or unknown one. They live in a set, never a modifier (a Figma text style has no modes). A `lineHeight` that references a ratio token needs its px twin beside it, the same path with `line-height` as `leading` (`type.md.line-height` and `type.md.leading`), because Figma binds line height in px; `ds build` fails without it.
- **Every foreground color declares its contrast** with `"$extensions": { "org.datum.contrast": { "against": "color.surface.default", "min": 4.5 } }`: 4.5 for text, 3 for borders, icons, and focus rings. A token on several surfaces lists them: `[{ "against": ..., "min": 4.5 }, { "against": ..., "min": 4.5 }]`, for example a button label on its background, hover, and active colors. `ds validate` checks every pair in every brand and theme (WCAG 2.2). Disabled states and decorative borders (`color.border.default`) are exempt.
- **Container steps are the same everywhere.** `container.*` are written into the generated CSS, since a container query cannot read a custom property, so each must resolve to one value in every brand, theme, and density; `ds validate` fails otherwise. Keep them in `semantic/base.json`, referencing `dimension.container.*`.
- **Values use DTCG 2025.10 objects**: colors as `{ "colorSpace": "oklch", "components": [l, c, h] }`, dimensions as `{ "value": 16, "unit": "px" }`.
- **References use braces**: `"{brand.accent.600}"`.

## After an edit

Follow the playbook for the change, [edit a token value](../packages/docs/playbooks.md#edit-token) or [add a token](../packages/docs/playbooks.md#add-token): `ds sync` rebuilds and regenerates on its own after each save, and the pre-commit check names anything stale. A broken reference is reported with the file, the token, and the missing target in the combination that fails.

Author dimensions in px. The CSS output writes them as rem (16px to 1rem), so type, line heights, letter spacing, spacing, control sizes, icon sizes, and breakpoints follow the reader's font size. Border widths, focus ring and outline widths, icon strokes, hairlines, shadows, and radius stay px: their group (or token) carries `"$extensions": { "org.datum.css": { "unit": "px" } }`, as `dimension.border`, `dimension.radius`, `radius`, `dimension.offset`, `border.width`, `focus.ring` (width and offset), and `icon.stroke-width` do. A token marked px must reference px tokens, which `ds validate` checks. Figma and native outputs keep px everywhere. A token that depends on an axis, even through another token, is re-declared wherever an axis is set, so nested `data-brand`, `data-theme`, and `data-density` regions work in any order.
