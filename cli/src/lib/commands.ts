// The ds commands, as ds help lists them. ds validate reads the same list to check every command a playbook step
// names (ADR 037), so a renamed or removed command fails validation instead of leaving a playbook wrong.

export const HELP = `ds: the Datum pipeline CLI

Usage
  ds status [--since YYYY-MM-DD] [--json]   Phase, milestone, next task, blockers, checks, recent work
  ds validate [--base <git-ref>] [--json]   Validate progress.yaml, pipeline.yaml, tokens, specs, and icons; with --base,
                                            also require a session in logs/sessions/ when work files changed
  ds build [--check] [--json]               Validate tokens and icons, write packages/tokens/ and packages/icons/;
                                            --check fails on drift instead
  ds generate [component] [--check] [--json]
                                            Validate, then write packages/react/ (one component's folder when named),
                                            stories/, and packages/figma/; --check fails on drift instead
  ds figma sync [component] [--check] [--prune] [--force] [--wait <s>] [--timeout <s>] [--json]
                                            Run packages/figma/ in the Figma file through the Desktop Bridge plugin,
                                            all chunks or the preflight and one component's; --check stops before
                                            Figma; --prune removes what the data no longer lists; --force rewrites
                                            what is already current, to repair an edit made in Figma
  ds sync [path...] [--check] [--skip-figma] [--prune] [--force] [--json]
                                            Every output from the sources, the Figma file included: ds build, ds
                                            generate, ds figma sync, ds progress, and ds analyze, in pipeline.yaml's
                                            order; given changed paths, only the steps they affect; --check runs each
                                            step's check. Records each step's result for the pipeline diagram
  ds dev [--watch-only]                     Storybook, and ds sync for each saved source; Figma too while the plugin
                                            is open in the file
  ds icon add <name...> [--mirror|--no-mirror] [--json]
                                            Add Lucide glyphs to icons/icons.yaml and rebuild packages/icons/;
                                            mirror is judged from the name unless a flag says otherwise
  ds progress [--check] [--json]            Regenerate PROGRESS.md and Storybook data; --check reports drift
  ds analyze [--check] [--json]             The Architecture pages' data: the pipeline diagram's layout, stage states,
                                            and change scenarios; --check builds it without writing
  ds log import [transcript...] [--json]    Read Claude Code transcripts into logs/authoring/, one file per task;
                                            with none named, every transcript kept for this repository
  ds release [--bump <level> --reason <text>] [--check] [--notes <version>] [--json]
                                            Cut a release: compare the API with the newest snapshot in releases/,
                                            set the version, rebuild every package, and write the snapshot and
                                            CHANGELOG.md; --bump raises the computed bump, never lowers it; --check
                                            holds the releases to what ds release writes; --notes prints a section
  ds site [site-dir] [--next] [--storybook <dir>] [--check] [--json]
                                            Write the docs into a gh-pages checkout: the Storybook build and the
                                            agent files in v<version>/ (once per release) or next/ (--next), then
                                            versions.json, the root redirect, and the root llms.txt; --check
                                            assembles a folder in a temporary site and checks its links
  ds hook session-start|stop|post-edit      Claude Code hooks (reads hook JSON on stdin)
  ds hook pre-commit|install                The git pre-commit check, and pointing git at .githooks/ (npm install)

Later milestones add: new.`;

/** Each command and subcommand ds help lists, such as "build", "figma sync", and "icon add". */
export function dsCommands(): string[] {
  return [...HELP.matchAll(/^ {2}ds ([a-z]+)(?: ([a-z][a-z-]*(?:\|[a-z-]+)*))?/gm)].flatMap((m) =>
    m[2] && !m[2].startsWith('-') ? m[2].split('|').map((sub) => `${m[1]} ${sub}`) : [m[1]!]);
}

/** Why a playbook command would not run, or null when it names an npm script in package.json or a ds command. */
export function commandProblem(run: string, scripts: Record<string, string>): string | null {
  const m = /^npm (?:run ([a-z][a-z0-9:-]*)|(test|install))(?: -- (.+))?$/.exec(run.trim());
  if (!m) return 'npm run <script>, npm test, or npm install, with any arguments after --';
  const script = m[1] ?? m[2]!;
  if (m[1] && !(script in scripts)) return `an npm script in package.json, but "${script}" is not one`;
  if (script === 'ds') {
    const words = (m[3] ?? '').split(/\s+/);
    const known = dsCommands();
    if (!known.includes(`${words[0]} ${words[1]}`) && !known.includes(words[0]!)) return `a ds command from ds help, but "${words.slice(0, 2).join(' ')}" is not one`;
  }
  return null;
}
