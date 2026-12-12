# Proposal: analysis pages and an authoring log in Storybook

- Date: 2026-12-12
- Status: Accepted (2026-12-12, by Ben Averill, as written, logs committed). The authoring log is m6-authoring-log; the analysis pages are m7-analysis.
- Covers: which architecture and analysis pages Storybook gains, an authoring log of how agents build each task, where their data comes from, what is committed, and when each is built

At the milestone 5 review the owner asked when Storybook would chart the architecture and the flow of generation from YAML, pointed at the analysis pages in Nathan Curtis's Spectacular (a dependency graph per component), and asked for an authoring log like his session timelines. His timelines plot what an agent read while authoring a component (skills and rules, references and guides, schema types, tokens, existing specs, conventions), each write, correction, failure, and pass, and the time to first write.

## What the brief already plans

- **The living pipeline diagram** (m7-diagram, milestone 7). Storybook's Architecture section draws `pipeline.yaml` as a flowchart: sources, validators, generators, and outputs, colored by state, with change scenarios that highlight the stages a change runs and the files it touches. This is the "flow of generation from YAML" chart.
- **An agent activity log** (Storybook's Agents section). Today that is the `sessions` list in `progress.yaml`: one paragraph and a file list per session. It says what was done, not how.

Not planned: a dependency graph or any other analysis of the specs, and any record of an agent's reads, writes, and checks over time.

## What the people we follow do

- **Nathan Curtis, Spectacular.** `specs analyze` writes reports into the repo (dependencies, props, styling), and Storybook shows one Analysis page per report. Storybook computes nothing; the report file is the durable artifact and the page is a view of it.
  - *Dependencies* is a directed graph of which components place which. Edges are typed: an instance edge carries every change, so blast radius is computed over instance edges only; slot and example edges are listed as contract relations.
  - *Props* is a census of prop names, types, and enums across every spec, flagging the same name with different types or different enum values.
  - *Styling* lists token usage per component, an inverted index from each token to its users, and unused tokens.
  - His Props page shipped on 2026-12-03, hand-written React with no new dependency.
- **His authoring harness** (2026-11-20). He watched transcripts for file reads, tokens spent, and repeated reads. One session spent about 44% of its reads on procedure before the first write; another re-read the same skill six times. He staged reads into packs as a result. The timeline image comes from his LinkedIn post, which I could not open; the article describes no capture tool, so the format below is Datum's own.
- I did not research Brad Frost or TJ Pitre for this proposal.

## Proposal

### 1. Analysis pages: Dependencies and Styling, in milestone 7 beside the pipeline diagram

v1 has only two components, so a graph of components alone is a single edge (Button places Icon). Datum's dependencies that matter run through tokens, so Datum's Dependencies page centers a component and shows both sides of it, in the layout of the Spectacular page:

- **Depends on:** components it places (instance edges), glyphs from the icon set, and the tokens it binds, each traced through its alias chain (component binding, semantic token, primitive).
- **Depended on by:** components and, later, patterns that place it.
- **Outputs:** the generated files it produces (React, CSS, stories, resolved table, and Figma in milestone 6).
- **Blast radius:** pick a token or a component and see every component, resolved-table row, and output it changes. This is the same data the pipeline diagram's change scenarios need ("edit a semantic color": which stages run, which files change), so both are built together.

**Styling** lists each component's bindings by property and tier, an inverted index from each token to the components and rows that use it, and semantic tokens nothing binds. It reports the same fact the provisional control tier warning reports today (`control` is used by one spec), across every token.

**Props** waits until there are more components: with two specs there is nothing to compare.

- Data: a new `ds analyze` stage reads `specs/`, the resolver, and `packages/specs/` and writes `storybook/.generated/analysis.json` (gitignored, like the navigation). `ds analyze --json` prints the same for agents; the spec-reviewer can use it to check consistency with the other specs. Nothing new is committed, so there is no new drift check.
- Drawing: hand-written React and SVG on Datum tokens, as Spectacular does. No new dependency. The brief names React Flow as one way to draw the pipeline diagram; if pan and zoom turn out to need it, that comes back to you separately.
- Pages: Architecture / Pipeline, Architecture / Dependencies, Architecture / Styling.

### 2. Authoring log: recorded and backfilled now, at the start of milestone 6

Claude Code already records every session as a transcript: each tool call with its time, input, result, and the git branch it ran on. Datum's branches name their task (`m5/lint` is m5-lint). So the log needs no new hook to record anything; it needs a reader.

- `ds log import <transcript>` reads a transcript and writes one condensed file per task in `logs/authoring/<task>.json`. The Stop hook already receives the current transcript's path, so `ds hook stop` imports the session as it ends. `logs/` is left out of the hook's handoff check, which otherwise compares modification times.
- **Recorded:** the time of each event, the tool, the repository-relative path, the check that ran (validate, build, generate, test, typecheck, test-storybook, CI), and whether it passed. **Not recorded:** prompts, replies, file contents, command text, and any path outside the repository, which becomes a category ("web", "user skill").
- **Categories** follow Curtis's, in Datum's folders: rules and skills (`AGENTS.md`, `.claude/`), references (the brief, ADRs, proposals), schema, tokens, specs, code (`cli/`, `generators/`, `storybook/`), web.
- **Events:** read, write, correction (a write to a file already written in the task, after a failed check), check passed, check failed, review (a subagent), and owner (a message from the owner).
- **Measures per task:** active time (gaps over 10 minutes dropped, since the work waits on the owner), time to first write, reads before the first write, repeated reads, and failed checks.
- **Page:** Agents / Authoring log. A timeline per task in the layout of Curtis's image (a lane per category of read, lanes for writes and for checks), plus a table of the measures that can be sorted by milestone.

**Why now.** One transcript on this machine covers every task from m2-oklch (2026-12-06) to this one, each line labelled with its branch. Milestone 1 and the spike are gone already. Claude Code deletes local transcripts after 30 days by default (`cleanupPeriodDays`), so importing it soon keeps milestones 2 to 5. Building it first in milestone 6 also logs the Figma work, the riskiest of the build, as it happens.

**A prototype over the milestone 5 tasks** (rough):

| Task | Active time | Time to first write | Reads | Writes | Checks |
| --- | --- | --- | --- | --- | --- |
| m5-a11y-tests | 17 min | 4:45 | 41 | 18 | 23 |
| m5-visual | 19 min | 0:30 | 58 | 24 | 43 |
| m5-snapshots | 7 min | 2:01 | 27 | 8 | 8 |
| m5-lint | 14 min | 4:00 | 49 | 13 | 10 |
| m5-ci | 12 min | 2:37 | 33 | 11 | 10 |
| m5-agents | 9 min | 1:03 | 15 | 9 | 6 |

It showed two things the importer has to handle:

- **Most reads and writes run through the shell** (`cat`, `sed -n`, `grep`, heredocs, `sed -i`), not the Read and Write tools. Counting tool names alone missed three quarters of them, so the importer reads paths out of shell commands.
- **Reading before a task often happens before its branch exists.** m5-a11y-tests shows no reads before its first write because they ran on the previous branch. A task starts at the owner's message that starts it, not at `git checkout`.

## Decisions for the owner

1. **Approve the authoring log as the first task of milestone 6**, before m6-button-fixes.
2. **Commit the logs.** I recommend committing `logs/authoring/` so Storybook shows them and the case study can cite them; they become public at launch, and hold paths and times only. The alternative keeps them gitignored and local, and Storybook shows them only on this machine.
3. **Approve Dependencies and Styling in milestone 7**, built with m7-diagram, and Props deferred until there are more components.

## If you approve

- `progress.yaml`: m6-authoring-log first in milestone 6; m7-analysis beside m7-diagram.
- m6-authoring-log builds `ds log import`, the Stop hook import, the classifier with tests over a fixture transcript, the backfill of milestones 2 to 5, the Agents / Authoring log page, a pipeline stage, and an ADR.
- The brief: the Agents section and Progress Visibility name the authoring log; the Architecture section names the analysis pages.

## Sources

- Spectacular Storybook and its Analysis pages: https://spectacular.systems/storybook/, https://spectacular.systems/storybook/analysis/
- Spectacular analyzers: https://spectacular.systems/cli/analyze/dependencies/, https://spectacular.systems/cli/analyze/props/, https://spectacular.systems/cli/analyze/styling/
- Props analysis page, generated: https://github.com/DirectedEdges/spectacular/issues/637
- Nathan Curtis, A Spec-first Component Authoring Harness: https://nathanacurtis.substack.com/p/a-spec-first-component-authoring
- Nathan Curtis, Dealing with Dependencies Inside Design Systems: https://medium.com/eightshapes-llc/dealing-with-dependencies-inside-design-systems-aa6ce2cf7bc3
- Claude Code settings (`cleanupPeriodDays`) and hooks (`transcript_path`): https://code.claude.com/docs/en/settings, https://code.claude.com/docs/en/hooks
