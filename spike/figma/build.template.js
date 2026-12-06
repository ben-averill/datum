// Figma plugin code for the spike, run through the Figma Console MCP (figma_execute).
// emit-figma-script.mjs replaces the two placeholders below with generated JSON.
// Everything is an upsert by name, so re-running keeps variable and component IDs stable.

const PAYLOAD = __PAYLOAD__;
const SPEC = __SPEC__;

const report = { variables: { created: 0, updated: 0, removed: 0 }, modes: {}, components: { created: 0, updated: 0, removed: 0 }, errors: [] };
const label = (m) => (m.length === 1 ? m.toUpperCase() : m.charAt(0).toUpperCase() + m.slice(1));
const toFigmaName = (dotted) => dotted.split('.').join('/');

// ------------------------------------------------------------------ variables
const existingCols = await figma.variables.getLocalVariableCollectionsAsync();
const existingVars = await figma.variables.getLocalVariablesAsync();
const varByName = new Map();
const colByName = new Map();
const modeIdsByCol = new Map();

for (const c of PAYLOAD.collections) {
  let col = existingCols.find((x) => x.name === c.name);
  if (!col) col = figma.variables.createVariableCollection(c.name);
  colByName.set(c.name, col);
  const wanted = c.modes.map(label);
  const ids = {};
  wanted.forEach((m, i) => {
    let mode = col.modes.find((x) => x.name === m);
    if (!mode && i === 0 && col.modes.length === 1 && !wanted.includes(col.modes[0].name)) {
      col.renameMode(col.modes[0].modeId, m);
      mode = col.modes[0];
    }
    if (!mode) {
      try { mode = { modeId: col.addMode(m) }; }
      catch (e) { report.errors.push(`addMode ${c.name}/${m}: ${e.message}`); return; }
    }
    ids[c.modes[i]] = mode.modeId;
  });
  for (const m of col.modes) if (!wanted.includes(m.name)) col.removeMode(m.modeId);
  if (col.modes[0].name !== wanted[0]) report.errors.push(`${c.name}: first mode is ${col.modes[0].name}, expected default ${wanted[0]}`);
  modeIdsByCol.set(c.name, ids);
  report.modes[c.name] = col.modes.map((m) => m.name);
  col.hiddenFromPublishing = c.axis === null || c.axis === 'brand';

  const names = new Set(c.variables.map((v) => v.name));
  for (const v of c.variables) {
    let variable = existingVars.find((x) => x.variableCollectionId === col.id && x.name === v.name);
    if (variable && variable.resolvedType !== v.type) { variable.remove(); variable = null; }
    if (variable) report.variables.updated++;
    else { variable = figma.variables.createVariable(v.name, col, v.type); report.variables.created++; }
    varByName.set(v.name, variable);
  }
  for (const x of existingVars) if (x.variableCollectionId === col.id && !names.has(x.name)) { x.remove(); report.variables.removed++; }
}

// values in a second pass, because aliases point across collections
for (const c of PAYLOAD.collections) {
  const ids = modeIdsByCol.get(c.name);
  for (const v of c.variables) {
    const variable = varByName.get(v.name);
    for (const [mode, value] of Object.entries(v.valuesByMode)) {
      if (!ids[mode]) continue;
      if (value && typeof value === 'object' && 'alias' in value) {
        const target = varByName.get(value.alias);
        if (!target) { report.errors.push(`${v.name}: alias target ${value.alias} not found`); continue; }
        variable.setValueForMode(ids[mode], figma.variables.createVariableAlias(target));
      } else {
        variable.setValueForMode(ids[mode], value);
      }
    }
  }
}

// ------------------------------------------------------------------ page and section
await figma.loadAllPagesAsync();
let page = figma.root.children.find((p) => p.name === 'Spike');
if (!page) { page = figma.createPage(); page.name = 'Spike'; }
await figma.setCurrentPageAsync(page);
let section = page.children.find((n) => n.type === 'SECTION' && n.name === 'Spike: Button');
if (!section) { section = figma.createSection(); section.name = 'Spike: Button'; section.x = 0; section.y = 0; }
await figma.loadFontAsync({ family: 'Inter', style: 'Medium' });
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });

// ------------------------------------------------------------------ layered binding resolution
const merge = (a, b) => {
  const out = { ...a };
  for (const [part, props] of Object.entries(b ?? {})) out[part] = { ...(out[part] ?? {}), ...props };
  return out;
};
function resolveBindings(emphasis, state) {
  const B = SPEC.bindings;
  let r = merge({}, B.base);
  r = merge(r, B.variants[emphasis]);
  const st = B.states[state] ?? {};
  r = merge(r, st['*']);
  r = merge(r, st[emphasis]);
  return r;
}
const v = (dotted) => {
  const x = varByName.get(toFigmaName(dotted));
  if (!x) throw new Error(`binding references missing variable ${dotted}`);
  return x;
};
// Seed each bound paint with its resolved value so exports and non-variable consumers never show a placeholder.
const seed = (variable, consumer) => {
  const x = consumer ? variable.resolveForConsumer(consumer).value : { r: 0, g: 0, b: 0, a: 1 };
  return { r: x.r, g: x.g, b: x.b, a: x.a ?? 1 };
};
const paint = (dotted, consumer) => {
  const variable = v(dotted);
  const { r, g, b, a } = seed(variable, consumer);
  return figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r, g, b }, opacity: a }, 'color', variable);
};

function applyContainer(node, b) {
  node.layoutMode = 'HORIZONTAL';
  node.primaryAxisSizingMode = 'AUTO';
  node.counterAxisSizingMode = 'FIXED';
  node.primaryAxisAlignItems = 'CENTER';
  node.counterAxisAlignItems = 'CENTER';
  node.setBoundVariable('height', v(b.height));
  node.setBoundVariable('paddingLeft', v(b.paddingInline));
  node.setBoundVariable('paddingRight', v(b.paddingInline));
  node.setBoundVariable('itemSpacing', v(b.gap));
  for (const corner of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) node.setBoundVariable(corner, v(b.radius));
  node.fills = b.fill ? [paint(b.fill, node)] : [];
  node.strokes = b.stroke ? [paint(b.stroke, node)] : [];
  node.strokeWeight = 1;
  node.strokeAlign = 'INSIDE';
  // setBoundVariableForEffect drops `spread` from the effect it returns, so re-apply it.
  node.effects = b.focusRing
    ? [{ ...figma.variables.setBoundVariableForEffect({ type: 'DROP_SHADOW', color: seed(v(b.focusRing), node), offset: { x: 0, y: 0 }, radius: 0, spread: 2, visible: true, blendMode: 'NORMAL', showShadowBehindNode: false }, 'color', v(b.focusRing)), spread: 2 }]
    : [];
}
function applyLabel(node, b) {
  node.fontName = { family: 'Inter', style: 'Medium' };
  node.setBoundVariable('fontSize', v(b.fontSize));
  node.fills = b.fill ? [paint(b.fill, node)] : [];
}

// ------------------------------------------------------------------ component set (upsert by variant name)
let set = section.children.find((n) => n.type === 'COMPONENT_SET' && n.name === SPEC.name);
const existingVariants = new Map((set?.children ?? []).map((c) => [c.name, c]));
const wantedNames = new Set();
const comps = [];
SPEC.props.emphasis.forEach((emphasis, row) => {
  SPEC.states.forEach((state, col) => {
    const name = `Emphasis=${emphasis}, State=${state}`;
    wantedNames.add(name);
    let comp = existingVariants.get(name);
    if (comp) report.components.updated++;
    else { comp = figma.createComponent(); comp.name = name; report.components.created++; }
    let text = comp.findChild((n) => n.type === 'TEXT' && n.name === 'label');
    if (!text) { text = figma.createText(); text.name = 'label'; comp.appendChild(text); }
    text.characters = 'Button';
    const b = resolveBindings(emphasis, state);
    applyContainer(comp, b.container);
    applyLabel(text, b.label);
    comp.x = 24 + col * 160;
    comp.y = 24 + row * 80;
    comps.push(comp);
  });
});
if (!set) {
  set = figma.combineAsVariants(comps, section);
  set.name = SPEC.name;
} else {
  for (const c of comps) if (c.parent !== set) set.appendChild(c);
  for (const [name, c] of existingVariants) if (!wantedNames.has(name)) { c.remove(); report.components.removed++; }
}
set.description = 'Generated by the Datum spike from figma/button.spike.json. Do not edit by hand.';
set.resizeWithoutConstraints(24 + SPEC.states.length * 160, 24 + SPEC.props.emphasis.length * 80);
set.x = 40; set.y = 60;

// Text property for the label, linked on every variant.
let labelKey = Object.keys(set.componentPropertyDefinitions).find((k) => k.startsWith('Label#'));
if (!labelKey) labelKey = set.addComponentProperty('Label', 'TEXT', 'Button');
for (const c of set.children) c.findChild((n) => n.name === 'label').componentPropertyReferences = { characters: labelKey };

// ------------------------------------------------------------------ mode matrix (demo, rebuilt each run)
section.children.filter((n) => n.name === 'Mode matrix').forEach((n) => n.remove());
const matrix = figma.createFrame();
matrix.name = 'Mode matrix';
section.appendChild(matrix);
matrix.layoutMode = 'HORIZONTAL';
matrix.layoutWrap = 'WRAP';
matrix.primaryAxisSizingMode = 'FIXED';
matrix.counterAxisSizingMode = 'AUTO';
matrix.resize(4 * 300, 100);
matrix.fills = [];
matrix.x = 40;
matrix.y = set.y + set.height + 60;

const pick = (emphasis, state) => set.children.find((c) => c.name === `Emphasis=${emphasis}, State=${state}`);
const axisCols = PAYLOAD.collections.filter((c) => c.axis);
const available = (c) => c.modes.filter((m) => modeIdsByCol.get(c.name)[m]);
report.skippedModes = axisCols.flatMap((c) => c.modes.filter((m) => !modeIdsByCol.get(c.name)[m]).map((m) => `${c.name}/${label(m)}`));
const combos = axisCols.reduce((acc, c) => acc.flatMap((p) => available(c).map((m) => ({ ...p, [c.name]: m }))), [{}]);
for (const combo of combos) {
  const cell = figma.createFrame();
  cell.name = Object.entries(combo).map(([k, m]) => `${k}=${label(m)}`).join(', ');
  matrix.appendChild(cell);
  for (const [colName, mode] of Object.entries(combo)) cell.setExplicitVariableModeForCollection(colByName.get(colName), modeIdsByCol.get(colName)[mode]);
  cell.layoutMode = 'VERTICAL';
  cell.itemSpacing = 8;
  cell.paddingLeft = cell.paddingRight = cell.paddingTop = cell.paddingBottom = 16;
  cell.primaryAxisSizingMode = 'AUTO';
  cell.counterAxisSizingMode = 'FIXED';
  cell.resize(300, 100);
  cell.fills = [paint('color.surface.default', cell)];
  const caption = figma.createText();
  caption.fontName = { family: 'Inter', style: 'Regular' };
  caption.characters = Object.values(combo).map(label).join(' / ');
  caption.fontSize = 11;
  caption.fills = [paint('color.text.default', cell)];
  cell.appendChild(caption);
  const row = figma.createFrame();
  row.name = 'row';
  row.layoutMode = 'HORIZONTAL';
  row.itemSpacing = 8;
  row.primaryAxisSizingMode = 'AUTO';
  row.counterAxisSizingMode = 'AUTO';
  row.fills = [];
  cell.appendChild(row);
  for (const [e, s] of [['primary', 'default'], ['secondary', 'default'], ['primary', 'disabled']]) row.appendChild(pick(e, s).createInstance());
}

section.resizeWithoutConstraints(Math.max(set.x + set.width, matrix.x + matrix.width) + 40, matrix.y + matrix.height + 40);

const focus = set.children.filter((c) => c.name.includes('focus-visible')).map((c) => c.effects[0]?.spread);
return {
  ...report,
  focusSpread: focus,
  collections: PAYLOAD.collections.map((c) => ({ name: c.name, id: colByName.get(c.name).id, vars: c.variables.length })),
  componentSet: { id: set.id, variants: set.children.map((c) => `${c.id} ${c.name}`) },
  matrixId: matrix.id,
  sectionId: section.id,
};
