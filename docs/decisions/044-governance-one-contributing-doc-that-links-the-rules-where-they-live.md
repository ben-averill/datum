# ADR 044: Governance is one contributing doc that links the rules where they live, with pages that show them

- Date: 2026-12-29
- Author: claude-code, for Ben Averill
- Status: Accepted (2026-12-29, Ben Averill)

## Context

The brief asks for "a short contribution doc covering who can propose a token, the review process, naming rules, and when a new semantic token is justified versus reusing an existing one", and for a Storybook Governance section (contribution process, naming rules, repo map) and a Decisions page (the ADR log, filterable by status). The rules already existed, written for agents: `AGENTS.md` (working rules and the Source of truth table), `tokens/AGENTS.md` and `specs/AGENTS.md` (naming and authoring rules), the playbooks (ADR 037), the reviewers (ADR 027), and the brief's Human Review Gate. The repository is public with issues on, but had no CONTRIBUTING.md, issue templates, or code of conduct. GOV.UK, CMS, Mews, GitLab Pajamas, and Nathan Curtis's contribution model all ask whether something existing already covers the need, and sort contributions by size.

## Decision

- **`CONTRIBUTING.md` at the root, written by hand and short,** links the rules instead of restating them. Anyone may propose through an issue or a fork's pull request; the owner decides proposals, approves dependencies, accepts ADRs, and is the only one who merges. Changes come in three sizes, each with its path: a fix or value change is a pull request; an addition inside the current shape (a token, prop, variant, state, or icon) is a pull request following its playbook, with the reviewers' verdicts for a spec or template; a change of shape (a component, a tier or axis, a pipeline stage, a dependency, reversing an ADR) is a proposal the owner decides, then an ADR.
- **A new semantic token is justified by five questions answered in the pull request,** with no new check: does a token already carry the role; is it needed in more than one place; is it a shared group (the shared tier, checked); does it vary by an axis (checked); and, for a foreground color, what contrast (checked).
- **`CODE_OF_CONDUCT.md`,** adapted in short from the Contributor Covenant 2.1, with reports going privately to the maintainer through the contact details on the maintainer's GitHub profile, so no address is committed. (The proposal had deferred it; the owner chose to add it now.)
- **Three issue forms** in `.github/ISSUE_TEMPLATE/` (token request, component request, bug), each asking what its playbook needs; blank issues stay allowed. The pull request template links CONTRIBUTING.md.
- **Storybook shows the rules and never holds them:** Governance / Contributing and Code of conduct show those files; Naming shows the Rules sections of `tokens/AGENTS.md` and `specs/AGENTS.md`; Repo map shows `AGENTS.md`'s Source of truth table, grouped by kind; Decisions lists every ADR (status, date, the components it shaped, linking their docs pages) and every proposal with its status. `ds progress` writes their data, `storybook/.generated/governance.json`, from a new stage, `generate-governance`, and fails, naming the file and heading, when a section a page shows is missing.
- **`ds validate` fails when a contribution file links a repository file that does not exist:** CONTRIBUTING.md, CODE_OF_CONDUCT.md, the pull request template, and the issue forms, for relative links and for links to this repository on main.

## Alternatives considered

- **A governance page in `docs/`:** GitHub links CONTRIBUTING.md from every new issue and pull request, and would not link a page elsewhere.
- **Restating the naming rules in CONTRIBUTING.md:** two copies drift; the rules stay beside the files they govern, where agents already read them, and the Naming page shows them from there.
- **A check that fails a semantic token nothing binds:** 50 of 90 semantic tokens are unbound today, mostly roles the pages and future components use, so it would need exceptions first; Architecture / Styling already lists them.
- **No code of conduct until there are other maintainers:** the owner preferred to have one from the start; it costs one file.

## Consequences

- A contributor has one entry point, and each rule still has one home; changing a rule changes its page.
- Renaming the Rules or Source of truth headings fails `ds progress` with a fix, instead of emptying a page.
- The owner is the only maintainer and the only contact for conduct reports; CONTRIBUTING.md says so, and adding maintainers means updating both files.
- The issue forms apply labels (`token`, `component`, `bug`) that GitHub creates on first use.

## Links

- Proposal: [docs/proposals/m7-governance.md](../proposals/m7-governance.md)
- [CONTRIBUTING.md](../../CONTRIBUTING.md), [CODE_OF_CONDUCT.md](../../CODE_OF_CONDUCT.md), `.github/ISSUE_TEMPLATE/`
- `cli/src/lib/governance.ts`, `cli/src/stages/generate-governance.ts`, `storybook/blocks/governance.tsx`
- ADR 026 (the `checks` job), ADR 027 (reviewers), ADR 033 (Components lines), ADR 037 (playbooks)
