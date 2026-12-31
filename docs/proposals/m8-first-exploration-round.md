# Proposal: the first exploration round

- Date: 2026-12-30
- Status: Accepted (2026-12-31, by Ben Averill, all four decisions as written). Each build task records its own ADR.
- Covers: what the pipeline costs today, how design systems are being built now, and what milestone 8 simplifies, replaces, tries, and keeps

The brief now calls Datum an exploration template: a place to explore how a design system can be built, with no finished state. This round asks one question: **what does it cost to add a component, and can the pipeline carry that cost instead of the author?**

## What the review found

### In Datum

Measured on 2026-12-30, at release 0.1.0.

- **Two components stand on about 15,900 lines of tooling** (`cli/src`, `generators/`, and Storybook's pages and blocks). That is not wrong for a pipeline, but two components cannot show whether it scales.

  | Area | Lines |
  | --- | --- |
  | Tokens | 2,192 |
  | Figma generation and sync | 1,732 |
  | Progress, sessions, authoring log, and hooks | 1,336 |
  | Pipeline diagram and analysis pages | 1,318 |
  | Releases, deprecation, and versioned docs | 993 |
  | Manifest, DESIGN.md, and skills | 935 |
  | React and story generation | 912 |

  The areas are the main files of each, so they do not add up to the total.

- **Each component is still partly written by hand, twice.** Button's spec is 158 lines. It also needs a 146-line React template and a 73-line Figma template, both written against that one spec. The playbook for adding a component has 13 steps.
- **Much of those templates is not about Button.** Button's Figma template already walks the anatomy, `when`, and child components in a general way. What is specific to Button is the loading arrangement. Icon's templates are more specific, since it draws glyphs.
- **The handoff history outweighs the plan.** `progress.yaml` is 2,284 lines, and 1,592 of them (70%) are past sessions. `PROGRESS.md` repeats them, at 150 KB, and agents are told to read it first. 112 of 130 commits touched `progress.yaml`.
- **The authoring log leaves the working tree dirty.** The Stop hook writes it after every turn, so it changes again after the last commit. Starting this milestone's branch failed for that reason.
- **The shared control tier is still unproven.** `ds validate` warns on every run that only Button uses it, and its three `font-size` tokens are bound by nothing.

### In the field

- **Specs now compile to components without a template for each.** Nathan Curtis's September post describes scripts that write a typed contract, CSS, stories, and a renderable component from a spec, with no model needed. A role annotation makes the generator emit the native element and its wiring; he calls roles an experiment ([Generating Code from Figma via Specs](https://nathanacurtis.substack.com/p/generating-code-from-specs)). His direction differs from Datum's: those specs come from Figma.
- **Authoring is moving to agents, with the harness as the product.** In his November post an agent writes the spec from prose, in five small files so each step loads only what it needs, and a validator runs on each edit ([A Spec-first Component Authoring Harness](https://nathanacurtis.substack.com/p/a-spec-first-component-authoring)). Datum has the per-edit validation already.
- **Round trips test what a spec loses.** His August post renders a spec to Figma, reads it back, and compares the two ([What Component Specs Leave Behind](https://nathanacurtis.substack.com/p/what-component-specs-leave-behind)). Datum writes to Figma and never reads back.
- **Datum is ahead on files for agents.** Supernova scored 31 public systems in October on five checks: 25 had no docs an agent can read, and only 3 shipped guidance for teams using the system. Datum has tokens and component APIs as data, `llms.txt`, and skills. It lacks the fifth, an MCP server ([the study](https://www.supernova.io/blog/ai-ready-design-systems-2026-study); Supernova sells in this market, and the scoring is its own).
- **Storybook now builds its own component manifest**, and recommends skills over its MCP server for most setups ([Storybook AI docs](https://storybook.js.org/docs/ai)).
- **Whole systems ship as one payload.** shadcn's registries can carry components, variables, fonts, and config in one install, with a diff command for later updates ([changelog](https://ui.shadcn.com/docs/changelog/2026-03-cli-v4)). This matters once systems are created from Datum, which is out of scope for now.

## What I recommend

### Try: component recipes in place of component templates

Replace the template per component with a general renderer per platform, plus a small recipe per behavior pattern.

- **The renderer** reads what every spec already has: anatomy in order, `when`, child components, props, states, and bindings.
- **A recipe** belongs to a pattern, such as button, and names the headless primitive, how states map to it, and which events it reports. Every component with that pattern shares it.
- **An override** is a short, named exception in the generator for what neither can say, such as Button's spinner over hidden content or Icon's glyph drawing.

ADR 018 rejected generating whole components because specs would need a markup language. This keeps that rule: **no markup enters a spec**. Arrangement stays in the generator, shared where it is common and overridden where it is not. If it works, a new ADR supersedes that part of ADR 018.

**How we will know:**

1. Button and Icon move to recipes first, and `packages/react/` and `packages/figma/` must come out unchanged. The drift checks and snapshots already test this.
2. A new component is then added. It passes if it needs no template, and at most one short override per platform.
3. **It fails, and we keep templates,** if the specs need markup, or if the renderer, recipes, and overrides come to more code than the four templates they replace plus two for the new component. A failed try is recorded as an ADR too.

### Try: a Text field as the third component

A second interactive component is the only real test of the above. Text field is the best one to learn from:

- It is the second user of the shared control tier, so the tier is proven or dropped, and the standing warning goes away.
- It stresses the spec format where Button does not: a value that changes, a description and an error tied to the input, an invalid state (the schema's five states have none), and a role with no button-like pattern behind it. Expect a schema change, with its own ADR.
- Skills have been waiting for it: ADR 040 defers the form skill to the first input.

This lifts "Components beyond Button and Icon" from the v1 out-of-scope list for this one component. It stays `draft`.

### Simplify

1. **Split sessions out of `progress.yaml`,** into one file per milestone under `logs/sessions/`. `PROGRESS.md` shows the plan and the newest five sessions. Nothing is deleted, and Storybook can still show them all.
2. **Write the authoring log at handoff, not after every turn.** `/handoff` runs `ds log import` before the commit, and the Stop hook stops writing it. The logs stay committed, as you chose in ADR 028. The cost: work after the last handoff waits for the next one.

### Keep, after looking at the alternatives

| Part | Alternative | Why keep it |
| --- | --- | --- |
| Datum's manifest | Storybook's built-in one | I built it to compare. It fails to read both components' props, because Storybook cannot read types under TypeScript 7, and it holds no tokens. Look again when Storybook supports TypeScript 7 |
| Style Dictionary with our resolver adapter | Terrazzo | Style Dictionary says its DTCG 2025.10 support is still in progress, so the adapter still earns its place. I could not open Terrazzo's docs to compare fairly |
| `ds figma sync` through the plugin | Figma's own MCP server | Figma's can now create components and variables on paid plans, but it is a tool for agents, and I found no documented way to run it from a script. The sync needs no agent |
| Skills, each with its own copies of the files it reads | An MCP server, or shared files | The copies let a skill work on its own (ADR 040). The files already hold the answers, and Storybook itself recommends skills first |
| Release, deprecation, and docs machinery | Removing it | It costs nothing while idle, and the portfolio goal uses it. No new work goes in this round |

### Leave for a later round

- A Figma round trip: read the file back after a sync and report what differs.
- An agent that drafts a spec from prose. It is worth more once a component needs only a spec.
- Shipping Datum as a registry, when you want to create systems from it.

## Tasks, if approved

| Task | What it does | Done when |
| --- | --- | --- |
| `m8-history` | Simplify items 1 and 2 | `PROGRESS.md` is under 30 KB, and a commit leaves the tree clean |
| `m8-recipes` | The renderers and recipes, with Button and Icon moved over | Generated React and Figma output is unchanged |
| `m8-text-field-spec` | The Text field spec and the schema changes it needs | It validates, both reviewers have passed it, and the control tier is no longer provisional |
| `m8-text-field` | Generate it for React, Storybook, docs, and Figma | It meets the pass test above, or the failure is recorded |
| `m8-review` | Your review: did the round answer its question? | You decide what the next round explores |

Each is its own pull request against `main`.

## Decisions for the owner

1. **The question for this round:** the cost of adding a component. The other candidates were the Figma round trip and agent-written specs. I recommend this one, because both of the others build on it.
2. **Recipes in place of templates,** as an experiment with the pass and fail tests above.
3. **Text field as the third component,** which changes the brief's v1 scope for this one component.
4. **The two simplifications,** including moving the authoring log's write from every turn to handoff.

## What I could not check

- Terrazzo's docs refused the request, so its resolver support is unverified here.
- The posts and docs were read as page summaries, not line by line. The Datum figures were measured directly.
