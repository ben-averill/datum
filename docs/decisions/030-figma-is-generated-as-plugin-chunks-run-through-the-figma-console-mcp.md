# ADR 030: Figma is generated as Plugin API chunks run through the Figma Console MCP

- Date: 2026-12-12
- Author: Claude Code, for the project owner (Ben Averill)
- Status: Proposed (for the owner at the milestone 6 review)

## Context

The brief makes Figma a generated output (principle 1) and fixes the tool: the Figma Console MCP, since the REST API cannot create components. ADR 001's spike proved the approach and listed what the real generator needed: emitted Plugin API code, upsert by name, seeded paint fallbacks, a capability preflight, chunked payloads, a check of the connected file, and type changes treated as breaking. It also left open how a focus ring with an offset maps to Figma, which has no outline offset.

The inputs already exist. `ds build` writes the Figma variable payload (`packages/tokens/figma/variables.json`, ADR 008), each spec's resolved table (`packages/specs/`, ADR 013), and the icon set (`packages/icons/`). The Datum file still held the spike's collections, 38 variables, and a prototype Button.

Probes in the file on 2026-12-12 settled the API questions:
- an SVG glyph imports and flattens to one stroked vector;
- stroke weight, minimum height, padding, and text style properties all bind to variables;
- a bound font weight resolves the way CSS font matching does, so Segoe UI 500 renders Regular and Georgia 600 renders Bold;
- under the bridge plugin's dynamic page access, vector networks and main components need their async setters;
- the plugin can `fetch` from localhost and run what it fetches.

## Decision

1. **A generator stage writes chunks; running them is separate.** `ds generate` writes `packages/figma/`, committed with `GENERATED.md` and checked for drift like the other packages. It holds one `.js` chunk per step and `manifest.json` with their order and size. Running them in the file is `ds figma sync` (m6-sync). Until that exists, an agent runs each chunk through `figma_execute`.
2. **Each chunk is self-contained and fully resolved.**
   - A chunk is the shared runtime (`generators/figma/runtime.js`: a common section plus the chunk's own) and its data.
   - Every value in the data is already a variable name, a text style, or a glyph, so nothing is worked out inside Figma.
   - Chunks stay under 64 KB, because `figma_execute` takes the code inline. A larger chunk fails generation.
3. **Order.** The chunks run in this order:
   1. a preflight that writes nothing;
   2. variables;
   3. text styles;
   4. glyphs;
   5. one component set per component, each after the components its parts use (Icon before Button).
4. **Preflight.** It checks:
   - the file name;
   - that the plan allows several modes (with a probe collection it removes);
   - that each text style's font is installed.

   It also reports how many variables the variables chunk would create and update, and which are stale.
5. **Upsert by name, ids kept, nothing deleted by default.**
   - Every write finds what exists by name, or by a `datum` shared plugin data mark, and updates it in place: a different main component is swapped in, and a vector network is replaced. Ids and instance overrides survive every run.
   - What the data no longer lists is reported as stale. It is removed only when the chunk runs with `PRUNE` set to true, since removing a variable or variant breaks what uses it.
   - A variable whose type changed is an error, never a delete and recreate.
   - Every chunk refuses to run in any file but Datum.
6. **Variables.**
   - There is one collection per resolver layer, with a mode per context.
   - Mode names are title case (A, Light, Compact). An existing mode of another case is renamed, not replaced.
   - Values are written only when they differ. Numbers are compared at 32-bit precision, the precision Figma stores.
   - Each variable's WEB code syntax is its CSS custom property, `var(--color-action-primary-background)`.
7. **Text styles.**
   - There is one text style per typography token, with family, size, weight, letter spacing, and line height bound to variables.
   - Its base font is the style CSS would render for the default weight.
   - A style whose font is not installed is skipped and reported.
8. **Glyphs.** Each glyph in the icon set is a component, `glyph/<name>`, on the Icons page:
   - one flattened vector named `glyph`;
   - stroke color bound to `color.icon.default` and width to `icon.stroke-width`;
   - constraints that scale its geometry but not its stroke (ADR 011);
   - its mirror flag and Lucide's search terms in the description.
9. **Components.**
   - Each component needs a template in `generators/figma/`, as React does (ADR 018). A spec without one is skipped and named.
   - A variant is one row of the resolved table, named `Emphasis=primary, Size=sm, State=rest`. State is left out when the only state is rest.
   - A part's bindings become Figma fields by one map in `generators/figma/parts.ts`. A binding a part's kind cannot carry, or a token with no variable, fails generation, naming the part and property, in the spirit of ADR 025.
   - Foreground passes to the parts inside, as in CSS (ADR 014).
   - A part turned on by a prop becomes a boolean property. A part turned on by a state appears only in that state's variants.
   - The label is a text property.
   - Icon's glyph is an instance swap property offering every glyph. A nested Icon instance is exposed, so its glyph is chosen from the Button.
10. **Mapping choices for Button and Icon.**
    - Button's container is a hugging auto layout row with its border inside its size (CSS border-box), growing from `min-height`.
    - Icon is a frame sized by `icon.size.<size>` holding a scaled glyph instance. Tone binds the glyph's stroke.
    - While loading, the other parts keep their place at zero opacity (CSS `visibility: hidden`), and the spinner sits centered over them.
11. **The focus ring is a part of its own.** A focus-visible variant gets a `focus-ring` frame outside the layout:
    - it sits at the ring offset all round, and stretches with the button;
    - its outside stroke is bound to the ring color and width;
    - its radius is bound to the container's radius.

    The offset is the token's default value, since position cannot bind. This replaces the spike's drop shadow, whose spread Figma drops.

## Alternatives considered

- **The Figma Console MCP's token tools (`figma_setup_design_tokens`, `figma_import_tokens`).** These give no control over upsert by name, alias chains across collections, stale reporting, or a type change as an error. ADR 001 already preferred custom plugin code.
- **The REST API's variables endpoint.** It is limited to full members of Enterprise organizations, and it would still leave components to the Plugin API. That would mean two paths for one file.
- **One chunk for everything.** It is over 150 KB, past what one `figma_execute` call should carry, and one failure would leave the whole run unreported. Chunks also show in a pull request which step a change touches.
- **Resolve layout in Figma (send the spec and table, interpret them in the plugin).** That is a second implementation of the expansion in JavaScript the tests cannot reach. Resolving in TypeScript keeps one expansion (ADR 013) and makes every chunk snapshot-testable (ADR 024).
- **A focus ring as an effect.** Figma has no outline offset, and `setBoundVariableForEffect` drops spread (ADR 001). An inner surface-colored spread would assume the surface.
- **Delete and recreate on each run.** This is simpler, but it breaks every instance, override, and binding consumers have, which ADR 001 ruled out.
- **Bind font weight off and set a fixed style.** Brand B's heading family has no Semibold, so a fixed style name cannot serve both brands. Bound weight resolves per mode the way CSS does.

## Consequences

- One `npm run generate` now changes React, Storybook, and the Figma chunks together.
- A pull request shows each Figma change as a diff of a chunk's data. Running the chunks applies it.
- Verified on 2026-12-12 in the Datum file:
  - the first run created 192 variables, the Semantic collection, 9 text styles, 28 glyphs, Icon (9 variants), and Button (36 variants);
  - a rerun of every chunk created nothing, changed no variable, and kept every id;
  - a Button instance in brand B, dark, compact resolved to a 32px violet pill, with the label and leading icon properties set.
- The three code text styles are skipped until their font (SFMono-Regular, a placeholder) is installed or the token changes.
- The spike's 16 old primitives (`color/blue/600` and others) are reported as stale on every run. The Spike page's prototype Button still uses them. Removing both is an owner's call: run the variables chunk with `PRUNE` true, and delete the page.
- A new component needs a Figma template, as it needs a React one. A binding property new to the schema needs a mapping in `parts.ts`, or generation fails.
- Positions cannot bind, so the ring offset is fixed at its default value. The same goes for anything that sets x and y.
- Right-to-left mirroring is not drawn in Figma. Designers flip a mirrored glyph themselves; its description says which glyphs mirror.
- Follow-up m6-sync: `ds figma sync` runs the chunks in order and reports each. The plugin can fetch from localhost and run what it fetches, as this task's runs did from a local file server. So the command can serve `packages/figma/` and send one short loader per chunk, rather than the chunk itself.
- Follow-up m6-code-connect: variant and property names are stable and follow the spec's props, so Code Connect can map them to the React props.

## Industry practice

- **Variables:** Figma's REST variables endpoint covers only collections and modes, and only for Enterprise members. Tools that build components therefore run as plugins.
- **story.to.design:** it is the closest product. It is a Figma plugin that builds component sets from Storybook stories, with variants from story args, and updates them in place when code changes.
- **Datum's difference:** it generates from the spec and token layers rather than rendered stories, so every value stays bound to a variable instead of being captured as a literal.
- **Upsert:** updating in place and never deleting by default is the common rule in tools that sync into Figma, because a library's instances and overrides depend on node ids.

## Links

- [ADR 001: spike findings](001-spike-findings.md), [ADR 008: token outputs](008-token-outputs.md), [ADR 011: icon strokes keep one width](011-icon-strokes-keep-one-width.md), [ADR 013: the resolved table](013-specs-expand-into-a-resolved-table.md), [ADR 014: only props cross a component boundary](014-only-props-cross-a-component-boundary.md), [ADR 018: a template per component](018-generated-react-is-typescript-source-from-a-template-per-component.md), [ADR 024: snapshots](024-every-generator-stage-is-snapshotted-from-one-frozen-sample-project.md), [ADR 025: raw values fail generation](025-a-raw-value-in-component-css-fails-generation-and-names-its-token.md)
- `generators/figma/` (index.ts, runtime.js, parts.ts, icon.ts, button.ts), `cli/src/stages/generate-figma.ts`, `packages/figma/`, `cli/test/figma-generator.test.ts`
- [Figma REST API: variables endpoints](https://developers.figma.com/docs/rest-api/variables-endpoints/), [story.to.design](https://story.to.design/)
