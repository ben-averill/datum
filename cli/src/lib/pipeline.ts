export type StageKind = 'source' | 'validator' | 'generator' | 'output';

export interface Stage {
  id: string;
  kind: StageKind;
  title: string;
  description?: string;
  milestone: string;
  status: 'implemented' | 'planned';
  command?: string;
  paths?: string[];
}

/** A change scenario on the pipeline diagram: one row of the brief's change lifecycle playbook (ADR 035). */
export interface Scenario {
  id: string;
  title: string;
  /** What happens, in the playbook's words. */
  description: string;
  /** Example paths the change touches; ds analyze runs them through affected.ts. */
  paths: string[];
  /** The version bump, from the playbook until m7-versioning computes it. */
  bump: string;
  /** Tasks in progress.yaml that build the tools this change needs, while they are not done. */
  needs?: string[];
  /** The playbook: what to do for this change, in order (ADR 037). */
  steps?: Step[];
}

export interface Step {
  do: string;
  /** npm run <script>, npm test, or npm install; ds validate checks it. */
  run?: string;
  note?: string;
  /** A task that builds the tool this step needs, while it is not done. */
  needs?: string;
}

export interface Pipeline {
  version: 1;
  stages: Stage[];
  edges: Array<{ from: string; to: string }>;
  scenarios?: Scenario[];
}

// Kahn's algorithm. Returns stage ids in run order, or the ids left over when there is a cycle.
export function topoOrder(p: Pipeline): { order: string[]; cycle: string[] } {
  const indegree = new Map(p.stages.map((s) => [s.id, 0]));
  for (const e of p.edges) indegree.set(e.to, (indegree.get(e.to) ?? 0) + 1);
  const queue = [...indegree].filter(([, d]) => d === 0).map(([id]) => id);
  const order: string[] = [];
  while (queue.length) {
    const id = queue.shift()!;
    order.push(id);
    for (const e of p.edges.filter((x) => x.from === id)) {
      const d = (indegree.get(e.to) ?? 0) - 1;
      indegree.set(e.to, d);
      if (d === 0) queue.push(e.to);
    }
  }
  return { order, cycle: [...indegree.keys()].filter((id) => !order.includes(id)) };
}

// Stages run by the ds CLI itself, as opposed to npm scripts or external tools.
export const isDsStage = (s: Stage) => (s.kind === 'validator' || s.kind === 'generator') && s.command?.startsWith('ds ');
