// The pipeline diagram's layout (ADR 035): stages in layers from top to bottom, each stage one layer below the
// deepest stage it reads from, and each source one layer above the first stage that reads it, with the order inside each layer chosen to cut edge crossings (barycenter sweeps,
// as in a Sugiyama layout). Pure and deterministic: the same pipeline.yaml always gives the same picture, and
// ds analyze writes it so the Storybook page only draws.

import type { Pipeline } from './pipeline.ts';

export interface LayoutNode {
  id: string;
  layer: number;
  x: number;
  y: number;
  /** The title, wrapped to at most two lines. */
  lines: string[];
}

export interface Layout {
  width: number;
  height: number;
  node: { width: number; height: number };
  nodes: LayoutNode[];
}

/** Sizes in SVG units. A line holds about LINE characters of the title at the page's type size. */
export const NODE = { width: 196, height: 60 };
const GAP_X = 14;
const GAP_Y = 44;
const PAD = 8;
const LINE = 19;
const SWEEPS = 8;

/** Words into at most two lines of LINE characters; a longer title ends in an ellipsis. */
export function wrap(title: string, max = LINE): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of title.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (next.length <= max) { line = next; continue; }
    if (line) lines.push(line);
    line = word;
  }
  if (line) lines.push(line);
  if (lines.length <= 2) return lines.map((l) => (l.length > max ? `${l.slice(0, max - 1)}…` : l));
  const second = lines.slice(1).join(' ');
  return [lines[0]!, `${second.slice(0, max - 1).trimEnd()}…`];
}

export function layoutPipeline(p: Pick<Pipeline, 'stages' | 'edges'>): Layout {
  const ids = p.stages.map((s) => s.id);
  const ins = new Map(ids.map((id) => [id, [] as string[]]));
  const outs = new Map(ids.map((id) => [id, [] as string[]]));
  for (const e of p.edges) { outs.get(e.from)?.push(e.to); ins.get(e.to)?.push(e.from); }

  // Longest path from a stage with no inputs. ds validate rejects cycles, so the recursion ends.
  const layer = new Map<string, number>();
  const depth = (id: string): number => {
    const known = layer.get(id);
    if (known !== undefined) return known;
    const from = ins.get(id)!;
    const d = from.length ? Math.max(...from.map(depth)) + 1 : 0;
    layer.set(id, d);
    return d;
  };
  ids.forEach(depth);
  // A source sits just above its first reader, so a source read late (the ADRs) does not widen the top row.
  for (const id of ids) {
    const readers = outs.get(id)!;
    if (!ins.get(id)!.length && readers.length) layer.set(id, Math.min(...readers.map((r) => layer.get(r)!)) - 1);
  }
  const layers: string[][] = [];
  for (const id of ids) (layers[layer.get(id)!] ??= []).push(id);

  // Barycenter sweeps, down then up: each stage moves toward the average position of its neighbours in the
  // layer it was just compared with. Array sort is stable, so ties keep pipeline.yaml's order.
  const pos = new Map<string, number>();
  const index = () => layers.forEach((l) => l.forEach((id, i) => pos.set(id, i)));
  const bary = (id: string, near: Map<string, string[]>) => {
    const n = near.get(id)!;
    return n.length ? n.reduce((t, x) => t + pos.get(x)!, 0) / n.length : pos.get(id)!;
  };
  index();
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    for (let l = 1; l < layers.length; l++) { const keys = new Map(layers[l]!.map((id) => [id, bary(id, ins)])); layers[l]!.sort((a, b) => keys.get(a)! - keys.get(b)!); index(); }
    for (let l = layers.length - 2; l >= 0; l--) { const keys = new Map(layers[l]!.map((id) => [id, bary(id, outs)])); layers[l]!.sort((a, b) => keys.get(a)! - keys.get(b)!); index(); }
  }

  // Each layer centred on the widest one.
  const widest = Math.max(...layers.map((l) => l.length));
  const step = NODE.width + GAP_X;
  const titles = new Map(p.stages.map((s) => [s.id, s.title]));
  const nodes: LayoutNode[] = [];
  layers.forEach((l, li) => {
    const offset = ((widest - l.length) * step) / 2;
    l.forEach((id, i) => nodes.push({ id, layer: li, x: PAD + offset + i * step, y: PAD + li * (NODE.height + GAP_Y), lines: wrap(titles.get(id)!) }));
  });
  nodes.sort((a, b) => a.layer - b.layer || a.x - b.x);
  return {
    width: PAD * 2 + widest * step - GAP_X,
    height: PAD * 2 + layers.length * (NODE.height + GAP_Y) - GAP_Y,
    node: { ...NODE },
    nodes,
  };
}
