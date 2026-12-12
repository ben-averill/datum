# ADR 032: Code Connect templates are generated from the specs, and ds figma sync links them

- Date: 2026-12-12
- Author: claude-code, for Ben Averill
- Status: Accepted (2026-12-12, by Ben Averill, at the milestone 6 review, with publishing from CI added from that review's decisions)

## Context

The brief links each generated Figma component to its generated React component with Code Connect (Layer 3, milestone 6). By then, ADRs 030 and 031 generate and sync the Figma components. On 2026-12-12 the owner approved the `@figma/code-connect` package as a devDependency, chose to have both Code Connect and links that work on any plan, and said the Datum file is on the Professional plan.

The facts that shape the choice:

- **Templates only.** Code Connect 2 (2.2.0, MIT) reads only template files. Each is JavaScript that reads the selected instance's properties (`getEnum`, `getString`, `getBoolean`, `getInstanceSwap`, `findInstance`) and returns a snippet built with `figma.code`, its imports, and metadata. A batch file maps many components through one template. The React parser of version 1 is gone.
- **Rendered by Figma.** Figma's servers render the templates. `figma connect preview` and `publish` need a personal access token with the Code Connect write scope, and the components must be published to a team library. `figma connect parse` reads every file offline.
- **Node ids live only in Figma.** Each template names its component's Figma URL, which holds the node id. ADR 030 keeps ids stable across runs, but they exist only in the file, never in the sources, so a generated template cannot contain them. `figma.config.json` can substitute any text in those URLs (`documentUrlSubstitutions`).
- **The plan is uncertain.** Figma's documentation lists Code Connect for Professional plans (one library, one framework). Users on Professional report that mappings are rejected as needing Organization or Enterprise.
- **Today's file.** Datum's Icon and Button are not published to a library, and the token in this environment has expired.

## Decision

1. **Templates come from the specs.** `ds generate` writes `packages/figma/code-connect/`:
   - a template per component with a Figma template (`button.figma.ts`, `icon.figma.ts`);
   - a batch template and its list (`glyphs.figma.batch.ts`, `glyphs.figma.batch.json`), which make every glyph component an `<Icon name="...">`.
2. **Each spec prop maps by what it is in Figma.**
   - An enum prop that is a variant dimension reads the variant, and its default is left out.
   - A boolean prop that is a state is true in that state's variants.
   - A string prop required with that state (Button's loading label) shows its spec example, since Figma has no field for it.
   - A string prop with a text property reads the text.
   - An icon prop reads its glyph's name, from the Icon's swap property or from the nested Icon its part places. A hidden part reads as unset.
   - A prop with no Figma counterpart (Button's `type`, Icon's `label`) is left out, and the template names it in a comment.
   - Every template exposes its values as metadata, which is how a parent template reads a nested icon's name.
3. **URLs are placeholders.** Each template names its node as `<figma:component/NAME>` or `<figma:glyph/NAME>`. After a successful run, `ds figma sync` reads the node id of every component set and glyph the chunks marked. It writes `figma.config.json` at the repo root with each placeholder's URL, and that file is committed.
4. **Links that work on any plan.** The sync also writes each component set's React import into its description, and sets its documentation link to its spec on GitHub.
5. **Checks.**
   - `ds figma sync --check` warns when a template's placeholder has no URL.
   - CI runs `npx figma connect parse --exit-on-unreadable-files`, so every template must read and every URL resolve.
   - The tests run each generated template against a stand-in for the documented template API.
6. **The owner publishes.** Publishing is not part of `ds`. Once the library is published and `FIGMA_ACCESS_TOKEN` holds a token with Code Connect write and file content read scopes, the owner runs `npx figma connect publish`.

## Alternatives considered

- **Code Connect 1 and its React parser.** It reads `figma.connect(Button, url, { props, example })` written as JSX, which is easier to read. It is the superseded major version. Figma's migration guide tells projects to move to templates, and new features (batch files, preview) are template-only.
- **Write the URLs into the generated templates.** Generated output would then depend on state in Figma. `ds generate --check` could not pass in CI without the file, and the sample project's snapshot would need a fake file.
- **Make `figma.config.json` a hand-edited source.** Someone would copy 30 node ids by hand, which is exactly the manual step the brief rules out, and nothing would keep them current.
- **One connection per glyph.** Twenty-eight template files that differ by one name are what the batch format exists to replace.
- **Map Figma's raw property values, defaults included.** The snippet would show `size="md" emphasis="primary"` on every button, which is noise. Leaving defaults out matches the stories and how the components are written by hand.
- **Links only, no dependency.** This works on every plan, and the sync does it too. On its own it leaves Dev Mode showing generic generated code instead of `<Button>`. That is the point of Code Connect, and the brief lists it.

## Consequences

- **Accurate snippets.** Dev Mode will show `<Button emphasis="secondary" iconLeading="plus" disabled label="Save" />` for an instance, once published. The snippet follows the spec, because it is generated from the same props as the React component.
- **A heavy devDependency.** `@figma/code-connect` brings TypeScript 6, jsdom, ts-morph, and Prettier into `node_modules`. It runs only in CI's parse step and the owner's publish.
- **The tests mirror Figma's documentation.** They run templates against a stand-in for the API, not Figma's renderer. On 2026-12-12 Figma's renderer agreed with them:
  - `figma connect preview` rendered all 500 Button combinations, and Icon as `<Icon name="settings" size="sm" tone="muted" />`.
  - In Dev Mode, a Button instance with its leading icon on showed `iconLeading`.
- **Preview cannot show nested icons.** For every variant, `figma connect preview` gives the template only the default variant's visible layers, a Button with just its label, even when `--props` turns an icon on. So Button's `iconLeading` and `iconTrailing` show only in Dev Mode, on a real instance. Check nested parts there, not in preview.
- **Nested templates must be published first.** A template that reads another component's template (Button reading Icon, Icon reading a glyph) resolves only once that template is published. Until then, preview shows the glyph name as unset.
- **Professional is enough.** The owner's file is on Professional, and it accepted all 30 mappings on the first publish.
- **A file written by a command.** `figma.config.json` is not generated from the sources: it records the file's ids. Commit it after a sync that changes it, the same way the sync changes the Figma file.
- **Published 2026-12-12.** The owner published the library and set a token, then the mappings were published.
- **Republished from CI.** At the milestone 6 review the owner chose to publish on every merge to main. The Publish Code Connect workflow runs when a merge changes `packages/figma/code-connect/`, `figma.config.json`, or the lockfile (and by hand). It checks the templates are current, then publishes with the repository secret `FIGMA_ACCESS_TOKEN`, the owner's token; without the secret it warns and publishes nothing. When the token expires, the run fails until the secret is replaced.

## Industry practice

- **Templates are where Figma is heading.** Its migration guide moves every framework to template files and batch files. Hand-written `figma.connect` calls are the legacy path.
- **Placeholders in config.** Teams with several Figma files (a staging copy, a branch) use `documentUrlSubstitutions` to keep URLs out of the mapping files. Datum uses it the same way, for ids that only the file knows.
- **Generated mappings.** Design systems with many components (icon sets especially) generate Code Connect files from a component list rather than writing each by hand. Batch files are Figma's built-in form of that.

## Links

- [ADR 030](030-figma-is-generated-as-plugin-chunks-run-through-the-figma-console-mcp.md): the component sets, their properties, and the marks the sync reads
- [ADR 031](031-ds-figma-sync-speaks-the-desktop-bridge-protocol-itself.md): `ds figma sync`
- [Product brief, Layer 3](../product-brief.md)
- `generators/figma/code-connect.ts`, `cli/src/stages/figma-sync.ts`, `cli/test/code-connect.test.ts`, `figma.config.json`
