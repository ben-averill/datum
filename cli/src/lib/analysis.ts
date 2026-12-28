// The shapes of the Architecture pages' data (ADR 035): storybook/.generated/analysis.json, which ds analyze
// writes, and storybook/.generated/state.json, which each ds sync run writes. No file access here, so the
// Storybook pages can import these types.

import type { ChangeReport, SyncStep } from './affected.ts';
import type { Pipeline, Scenario, Stage } from './pipeline.ts';
import type { Layout } from './layout.ts';
import type { Status } from './progress.ts';
import type { Blast, DependencyData } from './dependencies.ts';

export interface AnalyzedStage extends Stage {
  /** The ds sync step whose last run is this stage's state; none for a source, a planned stage, or a CI-only one. */
  step?: SyncStep;
  /** The source stages upstream, whose files make this stage stale when they change after its step last ran. */
  sources: string[];
}

export interface ScenarioResult extends Omit<Scenario, 'needs'>, ChangeReport {
  needs: Array<{ id: string; title: string; status: Status | 'missing' }>;
  /** The tokens and components its example paths change, when they name a token file or a spec. */
  blast: Blast | null;
}

export interface AnalysisData {
  pipeline: {
    stages: AnalyzedStage[];
    edges: Pipeline['edges'];
    /** The milestone in progress.yaml's current pointer: its planned stages are in progress. */
    milestone: string | null;
    steps: Array<{ step: SyncStep; command: string }>;
    layout: Layout;
  };
  scenarios: ScenarioResult[];
  /** Source files a viewer can pick, grouped by the source stage that holds them, then the tooling. */
  files: Array<{ group: string; paths: string[] }>;
  /** For Architecture / Dependencies and Styling: each component's and each token's dependencies (m7-analysis). */
  dependencies: DependencyData;
  /** Every generated file the blast radius can name. */
  outputs: string[];
  /** For Architecture / Releases (ADR 041): the version, the newest release, and what changed since. */
  release: ReleaseData;
}

export interface ReleaseData {
  version: string;
  released?: string;
  changes: Array<{ level: 'major' | 'minor' | 'patch'; kind: 'breaking' | 'removed' | 'deprecated' | 'added' | 'changed'; text: string }>;
  /** The bump the API changes need at the released version, and the version it gives; patch is also decided by output changes at release time. */
  bump?: 'major' | 'minor' | 'patch';
  next?: string;
}

export interface StepRun {
  ok: boolean;
  /** When the step finished, as an ISO time. */
  at: string;
}

export interface RunState {
  steps: Partial<Record<SyncStep, StepRun>>;
  /** For each source stage, the newest modification time under its paths when the record was written. */
  sources: Record<string, string>;
}
