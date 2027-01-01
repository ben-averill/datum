# Contributing to Datum

Datum is a small design system where YAML specs and DTCG tokens are the only sources, and everything else is generated from them by the `ds` CLI. This page says who decides what, how a change gets in, and when a new token is justified. The detailed rules live beside the files they govern, and this page links them (ADR 044).

By taking part you agree to the [code of conduct](CODE_OF_CONDUCT.md).

## Who decides

- **Anyone can propose** a change: open an issue, or a pull request from a fork.
- **The owner** (Ben Averill, today the only maintainer) decides proposals, approves new dependencies, accepts ADRs, and is the only one who merges to main.
- **Agents** work on `m<N>/<topic>` branches and open pull requests; they never push to main or merge. Their rules are in [AGENTS.md](AGENTS.md).

## Three sizes of change

| Size | Examples | Path |
| --- | --- | --- |
| Fix or value change | a token value, a typo, a bug in a generator | A pull request, following its [playbook](packages/docs/playbooks.md). |
| Addition inside the current shape | a token, a prop, a variant, a state, an icon | An issue first is welcome, then a pull request following its playbook. A change to a spec or a React recipe or override carries the verdicts of the `spec-reviewer` and `accessibility-checker` reviewers in [.claude/agents/](.claude/agents/) (ADR 027). |
| Change of shape | a new component, a token tier or axis, a pipeline stage, a dependency, reversing an ADR | A proposal in [docs/proposals/](docs/proposals/) first. The owner decides it; then it is built with an ADR in [docs/decisions/](docs/decisions/), written from [templates/adr.md](templates/adr.md). |

Either way, change only the sources (`tokens/`, `specs/`, `icons/`, `skills/`, `pipeline.yaml`, and the code in `cli/` and `generators/`), then run `npm run sync` and commit the outputs with them. Generated files say so in their header; never edit them by hand.

## How a pull request is reviewed

1. **CI:** one required check, `checks`, passes only when every job does: validation, the generated outputs matching their sources, types, tests, every story in Chromium with axe-core, and the visual comparison (ADR 026). Visual changes are accepted with the `update screenshots` label.
2. **The reviewers**, for a spec, recipe, or override change: API, naming, token intent, and usage; and the WAI-ARIA pattern and WCAG 2.2 AA beyond what the tests catch.
3. **The owner**, for what checks cannot judge: scope, naming, and whether it belongs in the system at all.

The [pull request template](.github/pull_request_template.md) lists what to include. Feedback stays respectful and specific: name the file, the problem, and a fix.

## Naming

- Every name is lowercase, with hyphens between words: components, parts, props, and values (`icon-leading`), and each segment of a token path, joined by dots (`color.text.default`).
- Name a token for its role, never its value: `color.text.subtle`, not `color.gray-500`.
- Components are grouped by purpose (actions, forms, navigation, and so on), never by atomic level.

The full rules: [tokens/AGENTS.md](tokens/AGENTS.md) for tokens and [specs/AGENTS.md](specs/AGENTS.md) for specs. Storybook shows both on Governance / Naming.

## A new semantic token, or reuse

Answer these in the pull request:

1. **Does a semantic token already carry this role?** Reuse it. Match the role, not the value: two tokens with the same value and different roles are fine.
2. **Is the role needed in more than one place?** A one-off belongs in its spec, bound to an existing token.
3. **Do several components share it as a group?** Then it belongs in the shared tier, which needs at least two component specs (checked by `ds validate`).
4. **Does it differ by brand, theme, or density?** Then it goes in that axis's files, in every context (checked).
5. **Is it a foreground color?** Name what it sits on and the contrast it needs (checked in every brand and theme).

Architecture / Styling in Storybook lists the tokens nothing binds yet, and Architecture / Dependencies shows what a change would reach.

## Out of scope for v1

From the [product brief](docs/product-brief.md): syncing from Figma back to the sources, publishing to npm (releases ship as GitHub Releases), and components beyond Button, Icon, and the draft Text field. A proposal for any of these waits for a later version.

## Getting started

```sh
npm install              # also turns on the pre-commit hook
npm run status           # where the project stands
npm run dev              # Storybook, regenerating as you save a source
```

[README.md](README.md) has the rest of the commands, and [AGENTS.md](AGENTS.md) maps every folder.
