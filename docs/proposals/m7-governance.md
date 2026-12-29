# Proposal: governance and contribution docs

- Date: 2026-12-29
- Status: Accepted (2026-12-29, Ben Averill), with decision 6 changed: a code of conduct is added now. As ADR 044
- Covers: who can propose what, how a change is reviewed, when a new semantic token is justified, the naming rules, the repo map, and where all of it shows

The brief asks for "a short contribution doc covering who can propose a token, the review process, naming rules, and when a new semantic token is justified versus reusing an existing one". Storybook item 10 is "Governance: contribution process, naming rules, and repo map showing where every file type lives." Storybook item 4 is "Decisions: the full ADR log, filterable by status, with links to related specs."

## What exists today

- **The rules exist, but only for agents.** `AGENTS.md` holds the working rules and the repo map (its "Source of truth" table); `tokens/AGENTS.md` and `specs/AGENTS.md` hold the naming and authoring rules; the playbooks (ADR 037) give the steps for each kind of change; ADR 027 sets the two reviewers; the brief's "Human Review Gate" says only the owner merges.
- **No CONTRIBUTING.md, no issue templates, no code of conduct.** The repository is public, forking and issues are on, and `.github/pull_request_template.md` exists.
- **The process is real but unwritten for people:** in M7 every change of shape went proposal, owner decision, then build with an ADR. Smaller changes went straight to a pull request.
- **Some token judgment is already enforced:** a shared-tier group needs two component specs (`ds validate`), specs bind only the semantic and shared tiers, every foreground color declares its contrast, and Architecture / Styling lists the tokens nothing binds.
- **Storybook has no Governance section and no Decisions page.** The sidebar order in `preview.ts` already reserves both names.

## What others do

- **GOV.UK** asks a proposal to show the component is useful and unique, then reviews the build for being usable, consistent, and versatile.
- **CMS** asks whether it already exists, the need it solves, and what similar components there are; **Mews** rejects a proposal when an existing component can be used or adapted.
- **GitLab Pajamas** classifies each contribution as core, extended, or out of scope once it is opened.
- **Nathan Curtis** sorts contributions by size (fixes, small enhancements, new features), each with its own path.

## Proposal

### 1. CONTRIBUTING.md at the root, written by hand

GitHub links it from every new issue and pull request. It stays short and links the rules instead of restating them:

- **Who can propose:** anyone, through an issue or a pull request from a fork. The owner decides proposals, approves dependencies, accepts ADRs, and is the only one who merges. Agents work on `m<N>/` branches and never merge (the brief's Human Review Gate). Today the owner is the only maintainer; the doc says so.
- **Three sizes of change, each with its path:**
  - **Fix or value change** (a token value, a typo, a bug): a pull request, following its playbook.
  - **Addition inside the current shape** (a token, a prop, a variant, a state, an icon): an issue first is welcome, then a pull request following its playbook; a spec or template change carries the `spec-reviewer` and `accessibility-checker` verdicts (ADR 027).
  - **Change of shape** (a component, a token tier or axis, a pipeline stage, a dependency, a reversal of an ADR): a proposal in `docs/proposals/` first, decided by the owner, then built with an ADR.
- **The review:** what CI checks (the `checks` job, ADR 026), what the reviewers judge, what the owner judges (scope, naming, whether it belongs in the system).
- **Naming rules:** a short summary, linking `tokens/AGENTS.md` and `specs/AGENTS.md` for the full rules.
- **A new semantic token or reuse,** as questions to answer in the pull request:
  1. Does a semantic token already carry this **role** (not this value)? Reuse it; two tokens with the same value and different roles are fine.
  2. Is it a role a component binds or a page needs, in more than one place? A one-off belongs in the spec, bound to an existing token.
  3. Is it a group that several components share? Then it is the shared tier, which needs two specs (enforced).
  4. Does it vary by brand, theme, or density? Then it goes in that axis's files, in every context (enforced).
  5. If it is a foreground color, what does it sit on, and at what contrast (enforced)?
  
  Architecture / Styling shows the tokens nothing binds, and Architecture / Dependencies the blast radius of a change.
- **Out of scope:** what the brief lists as out of scope for v1 (npm publishing, more platforms), so a proposal knows before it is written.

### 2. Issue templates

`.github/ISSUE_TEMPLATE/` with three forms, each asking what the matching playbook needs: **Token request** (the role, where it is used, the questions above), **Component request** (the need, what exists already, the APG pattern), and **Bug** (version from the manifest's `release`, what happened, a link to the docs page). Blank issues stay allowed.

### 3. Storybook: Governance and Decisions

Storybook only displays, so every page reads a file:

- **Governance / Contributing:** CONTRIBUTING.md as written.
- **Governance / Naming:** the Rules sections of `tokens/AGENTS.md` and `specs/AGENTS.md`, read from those files, so the rules have one home.
- **Governance / Repo map:** the "Source of truth" table in `AGENTS.md`, read from that file and shown grouped by kind (source, generated, tooling, written by a command).
- **Decisions:** the ADR log from `docs/decisions/` (the data `readAdrs` already reads for the docs pages), filterable by status, each with its date, the components it shaped (its `- Components:` line, linking their docs pages), and a link to the file. Proposals in `docs/proposals/` are listed with their status beside it.

### 4. Checks

- **`ds validate`** fails when a pull request template, issue template, or CONTRIBUTING.md links a file that does not exist, as it already does for skills (ADR 040).
- **The Storybook pages' parsing** fails the build (not silently) when the table or Rules sections they read are missing, with the file and heading named.

### 5. No code of conduct for now

A code of conduct needs someone to enforce it, and today that is only the owner. CONTRIBUTING.md asks for respectful, specific feedback in one sentence. Adding the Contributor Covenant later is one file.

## Decisions for the owner

1. **CONTRIBUTING.md at the root, short, linking the existing rules** (1). The alternative is a governance page in `docs/`, which GitHub would not link from issues and pull requests.
2. **Three sizes of change: fix, addition, change of shape, each with its path; anyone may propose, the owner decides and merges** (1).
3. **The five questions for a new semantic token, answered in the pull request, with no new check** (1). The alternative is a check that fails a semantic token nothing binds; today 50 of 90 are unbound, mostly roles the pages and future components use, so it would need exceptions first.
4. **Three issue templates** (2).
5. **Governance pages and the Decisions page read from the existing files** (3). The Decisions page is in the brief but not yet built; this task adds it because the review process points at it.
6. **No code of conduct yet** (5). The alternative is the Contributor Covenant now, with the owner as the contact.

## If you approve

- **Files:** `CONTRIBUTING.md`; `.github/ISSUE_TEMPLATE/` (three forms and `config.yml`); the PR template links CONTRIBUTING.md.
- **Storybook:** Governance / Contributing, Naming, and Repo map; Decisions.
- **Code:** the link check for CONTRIBUTING.md and the templates; the parsing for the Governance pages, with tests.
- **Docs:** AGENTS.md, README, the brief; an ADR.
- **No dependency** is added.

## Sources

- GOV.UK Design System, contribution criteria: https://design-system.service.gov.uk/community/contribution-criteria/
- CMS Design System, contribution guidance: https://design.cms.gov/getting-started/contribution-guidance/
- Mews design system, contribution overview: https://www.mews.design/latest/contribution/overview-QbeswIqo
- GitLab Pajamas, contributing: https://design.gitlab.com/get-started/contributing/
- Nathan Curtis, Defining Design System Contributions: https://medium.com/eightshapes-llc/defining-design-system-contributions-eb48e00e8898
