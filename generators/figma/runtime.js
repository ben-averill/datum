// Figma runtime: the Plugin API code each generated chunk in packages/figma/ carries (ADR 030). It runs inside
// Figma through the Figma Console MCP (figma_execute), so it is plain JavaScript with no imports. A chunk is
// one generated `const DATA = ...;`, the common section, the chunk's own section, and `return await main();`.
// Sections start at a line `// @section <name>`; generators/figma/index.ts picks them out.
//
// Every write is an upsert by name, so a run that stops partway can simply run again, and node, variable,
// and style ids survive every run (deleting and recreating would break every instance and binding). What the
// data no longer lists is reported as stale and removed only when PRUNE is true, since removing a variable
// or a variant breaks whatever uses it.

// @section common
const NS = 'datum';
const report = { chunk: DATA.chunk, created: 0, updated: 0, unchanged: 0, stale: [], warnings: [], errors: [] };

/** A problem and its fix, as ds prints every issue. */
const warn = (problem, fix) => report.warnings.push({ problem, fix });
const fail = (problem, fix) => report.errors.push({ problem, fix });

function guard() {
  if (figma.editorType !== 'figma') throw new Error(`Datum chunks run in a Figma Design file, not ${figma.editorType}`);
  if (figma.root.name !== DATA.file) throw new Error(`this chunk writes to the file "${DATA.file}", but the open file is "${figma.root.name}": open ${DATA.file} and run it again`);
}

function mark(node, key, value) { node.setSharedPluginData(NS, key, value); }
function marked(node, key) { return node.getSharedPluginData(NS, key); }
/**
 * Whether a node or style already holds what its data asks for: its hash mark (of that data and the runtime
 * that writes it) matches. Counted as unchanged and left alone, unless FORCE rewrites everything.
 */
function unchanged(node, hash) {
  if (FORCE || marked(node, 'hash') !== hash) return false;
  report.unchanged++;
  return true;
}

async function variablesByName() {
  const map = new Map();
  for (const v of await figma.variables.getLocalVariablesAsync()) map.set(v.name, v);
  return map;
}

function need(vars, name) {
  const v = vars.get(name);
  if (!v) throw new Error(`no variable ${name}: run the variables chunk first`);
  return v;
}

async function pageNamed(name) {
  await figma.loadAllPagesAsync();
  let page = figma.root.children.find((p) => p.name === name);
  if (!page) { page = figma.createPage(); page.name = name; report.created++; }
  return page;
}

function sectionNamed(page, name) {
  let s = page.children.find((n) => n.type === 'SECTION' && n.name === name);
  if (!s) { s = figma.createSection(); s.name = name; page.appendChild(s); report.created++; }
  return s;
}

/** A solid paint seeded with the variable's value where the node is, then bound, so exports never show a placeholder (ADR 001). */
function boundPaint(node, variable) {
  const { value } = variable.resolveForConsumer(node);
  const c = value && typeof value === 'object' && 'r' in value ? value : { r: 0, g: 0, b: 0, a: 1 };
  const paint = { type: 'SOLID', color: { r: c.r, g: c.g, b: c.b }, opacity: c.a === undefined ? 1 : c.a };
  return figma.variables.setBoundVariableForPaint(paint, 'color', variable);
}

function bindPaints(node, field, variable) {
  node[field] = variable ? [boundPaint(node, variable)] : [];
}

/** Shorthand fields in the data, each standing for several Figma fields bound to one variable. */
const SHORTHAND = {
  radius: ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'],
  paddingInline: ['paddingLeft', 'paddingRight'],
  paddingBlock: ['paddingTop', 'paddingBottom'],
  size: ['width', 'height'],
};

function expand(bind) {
  const out = {};
  for (const [field, name] of Object.entries(bind || {})) for (const f of SHORTHAND[field] || [field]) out[f] = name;
  return out;
}

/** Applies a part's bindings: fills and strokes take a color variable; every other field a number variable. */
function bindAll(node, short, vars) {
  const bind = expand(short);
  const fields = Object.keys(bind);
  if ('fills' in node && !fields.includes('fills') && node.type !== 'TEXT' && node.type !== 'INSTANCE') node.fills = [];
  if ('strokes' in node && !fields.includes('strokes') && node.type !== 'INSTANCE' && node.type !== 'VECTOR') node.strokes = [];
  for (const field of fields) {
    const v = need(vars, bind[field]);
    if (field === 'fills' || field === 'strokes') bindPaints(node, field, v);
    else node.setBoundVariable(field, v);
  }
}

const WEIGHTS = [[/thin|hairline/, 100], [/extra ?light|ultra ?light/, 200], [/semi ?light/, 350], [/light/, 300], [/medium/, 500], [/semi ?bold|demi ?bold/, 600], [/extra ?bold|ultra ?bold/, 800], [/bold/, 700], [/black|heavy/, 900]];

/** The numeric weight of a font style name, or null for an italic. */
function weightOf(style) {
  const s = style.toLowerCase();
  if (/italic|oblique/.test(s)) return null;
  for (const [re, w] of WEIGHTS) if (re.test(s)) return w;
  return 400;
}

/** The style CSS would render for a weight (CSS Fonts 4, font-weight matching), so Figma matches the browser. */
function pickStyle(styles, want) {
  const all = styles.map((style) => ({ style, w: weightOf(style) })).filter((s) => s.w !== null);
  if (!all.length) return null;
  const up = (from, to) => all.filter((s) => s.w >= from && s.w <= to).sort((a, b) => a.w - b.w);
  const down = (to) => all.filter((s) => s.w < to).sort((a, b) => b.w - a.w);
  let order;
  if (want >= 400 && want <= 500) order = [...up(want, 500), ...down(want), ...up(501, 1000)];
  else if (want < 400) order = [...all.filter((s) => s.w <= want).sort((a, b) => b.w - a.w), ...up(want + 1, 1000)];
  else order = [...up(want, 1000), ...down(want)];
  return order[0].style;
}

async function fontStyles() {
  const byFamily = new Map();
  for (const f of await figma.listAvailableFontsAsync()) {
    if (!byFamily.has(f.fontName.family)) byFamily.set(f.fontName.family, []);
    byFamily.get(f.fontName.family).push(f.fontName.style);
  }
  return byFamily;
}

const done = () => ({ ok: report.errors.length === 0, ...report });

// @section preflight
// Checks everything the later chunks need and writes nothing (a probe collection is made and removed).
async function main() {
  guard();
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  if (!collections.some((c) => c.modes.length > 1)) {
    const probe = figma.variables.createVariableCollection('datum preflight probe');
    try { probe.addMode('second'); } catch (e) {
      fail(`a plan that allows several modes per collection, since brand, theme, and density need ${DATA.modes}, but Figma said: ${e}`, 'move the file to a Professional plan or higher');
    } finally { probe.remove(); }
  }
  const fonts = await fontStyles();
  for (const f of DATA.fonts) {
    if (!fonts.has(f.family)) warn(`the font ${f.family} installed, but it is not, so ${f.styles.join(', ')} will be skipped`, `install ${f.family}, or change the font token`);
  }
  const vars = await variablesByName();
  const want = new Map(DATA.variables.map(([name, type]) => [name, type]));
  for (const [name, type] of want) {
    const v = vars.get(name);
    if (!v) report.created++;
    else if (v.resolvedType !== type) fail(`variable ${name} to be ${type}, as in the tokens, but it is ${v.resolvedType} in Figma`, 'a type change breaks every binding, so delete the variable in Figma by hand, then run again');
    else report.unchanged++;
  }
  const names = new Set(DATA.collections);
  for (const c of collections) {
    if (!names.has(c.name)) continue;
    for (const id of c.variableIds) {
      const v = await figma.variables.getVariableByIdAsync(id);
      if (v && !want.has(v.name)) report.stale.push(`${c.name}: ${v.name}`);
    }
  }
  return { ...done(), plan: `variables: ${report.created} to create, ${report.unchanged} already in the file, ${report.stale.length} stale` };
}

// @section variables
function sameValue(a, b) {
  if (a && typeof a === 'object' && b && typeof b === 'object') {
    if (a.type === 'VARIABLE_ALIAS' || b.type === 'VARIABLE_ALIAS') return a.type === b.type && a.id === b.id;
    return ['r', 'g', 'b', 'a'].every((k) => Math.abs((a[k] === undefined ? 1 : a[k]) - (b[k] === undefined ? 1 : b[k])) < 1 / 512);
  }
  // Figma stores numbers as 32-bit floats, so 1.3334 reads back as 1.333400011...
  if (typeof a === 'number' && typeof b === 'number') return Math.fround(a) === Math.fround(b);
  return a === b;
}

async function main() {
  guard();
  const existing = await figma.variables.getLocalVariableCollectionsAsync();
  const placed = [];
  // Pass 1: collections, modes, and every variable, so aliases in pass 2 can point anywhere.
  for (const col of DATA.collections) {
    let c = existing.find((x) => x.name === col.name);
    if (!c) { c = figma.variables.createVariableCollection(col.name); c.renameMode(c.modes[0].modeId, col.modes[0]); report.created++; }
    mark(c, 'layer', col.layer);
    if (c.hiddenFromPublishing !== col.hidden) c.hiddenFromPublishing = col.hidden;
    const modeIds = [];
    for (const name of col.modes) {
      let m = c.modes.find((x) => x.name.toLowerCase() === name.toLowerCase());
      if (m && m.name !== name) c.renameMode(m.modeId, name);
      if (!m) {
        try { m = { modeId: c.addMode(name), name }; report.created++; } catch (e) { fail(`mode ${name} in ${col.name}, but Figma said: ${e}`, 'run the preflight chunk to see why'); return done(); }
      }
      modeIds.push(m.modeId);
    }
    const inCollection = new Map();
    for (const id of c.variableIds) { const v = await figma.variables.getVariableByIdAsync(id); if (v) inCollection.set(v.name, v); }
    const wanted = new Set(col.variables.map((v) => v[0]));
    for (const [name, v] of inCollection) {
      if (wanted.has(name)) continue;
      report.stale.push(`${col.name}: ${name}`);
      if (PRUNE) v.remove();
    }
    for (const [name, type, values, css, deprecated] of col.variables) {
      let v = inCollection.get(name);
      if (v && v.resolvedType !== type) { fail(`variable ${name} to be ${type}, as in the tokens, but it is ${v.resolvedType} in Figma`, 'a type change breaks every binding, so delete the variable in Figma by hand, then run again'); continue; }
      if (!v) { v = figma.variables.createVariable(name, c, type); report.created++; }
      if (v.codeSyntax.WEB !== css) v.setVariableCodeSyntax('WEB', css);
      // A deprecated variable is hidden from publishing, with a description naming its replacement (ADR 042).
      const description = deprecated || (v.description.startsWith('Deprecated: ') ? '' : v.description);
      if (v.description !== description) v.description = description;
      if (v.hiddenFromPublishing !== Boolean(deprecated)) v.hiddenFromPublishing = Boolean(deprecated);
      placed.push({ v, modeIds, values });
    }
  }
  // Pass 2: values, as colors, numbers, strings, or aliases by name.
  const vars = await variablesByName();
  for (const { v, modeIds, values } of placed) {
    let changed = false;
    values.forEach((raw, i) => {
      let value = raw;
      if (raw && typeof raw === 'object' && 'alias' in raw) value = figma.variables.createVariableAlias(need(vars, raw.alias));
      else if (Array.isArray(raw)) value = { r: raw[0], g: raw[1], b: raw[2], a: raw[3] };
      if (!sameValue(v.valuesByMode[modeIds[i]], value)) { v.setValueForMode(modeIds[i], value); changed = true; }
    });
    if (changed) report.updated++; else report.unchanged++;
  }
  return done();
}

// @section text-styles
async function main() {
  guard();
  const vars = await variablesByName();
  const fonts = await fontStyles();
  const styles = await figma.getLocalTextStylesAsync();
  const skipped = new Map();
  for (const s of DATA.styles) {
    const available = fonts.get(s.family);
    if (!available) { skipped.set(s.family, [...(skipped.get(s.family) || []), s.name]); continue; }
    let style = styles.find((x) => x.name === s.name);
    if (style && unchanged(style, s.hash)) continue;
    const fontName = { family: s.family, style: pickStyle(available, s.weight) };
    await figma.loadFontAsync(fontName);
    if (!style) { style = figma.createTextStyle(); style.name = s.name; report.created++; } else report.updated++;
    mark(style, 'hash', s.hash);
    style.fontName = fontName;
    style.description = s.description;
    for (const [field, value] of Object.entries(s.bind)) {
      if (typeof value === 'string') style.setBoundVariable(field, need(vars, value));
      else if (field === 'fontSize') style.fontSize = value;
      else if (field === 'letterSpacing') style.letterSpacing = { unit: 'PIXELS', value };
      else if (field === 'lineHeight') style.lineHeight = { unit: 'PIXELS', value };
    }
  }
  for (const [family, names] of skipped) warn(`the font ${family} installed, but it is not, so ${names.join(', ')} were skipped`, `install ${family}, or change the font token`);
  return done();
}

// @section glyphs
async function main() {
  guard();
  const vars = await variablesByName();
  const page = await pageNamed(DATA.page);
  const section = sectionNamed(page, DATA.section);
  const color = need(vars, DATA.stroke);
  const width = need(vars, DATA.strokeWidth);
  const wanted = new Set(DATA.glyphs.map((g) => g.name));
  for (let i = 0; i < DATA.glyphs.length; i++) {
    const g = DATA.glyphs[i];
    let comp = section.children.find((n) => n.type === 'COMPONENT' && marked(n, 'glyph') === g.name);
    const x = 40 + (i % DATA.columns) * (DATA.size + 40);
    const y = 80 + Math.floor(i / DATA.columns) * (DATA.size + 40);
    if (comp && unchanged(comp, g.hash)) { comp.x = x; comp.y = y; continue; }
    const temp = figma.createNodeFromSvg(g.svg);
    const shape = figma.flatten(temp.children, temp);
    let vector;
    if (!comp) {
      comp = figma.createComponent();
      comp.resizeWithoutConstraints(DATA.size, DATA.size);
      comp.fills = [];
      section.appendChild(comp);
      mark(comp, 'glyph', g.name);
      vector = figma.createVector();
      vector.name = 'glyph';
      comp.appendChild(vector);
      report.created++;
    } else {
      vector = comp.findChild((n) => n.name === 'glyph');
      report.updated++;
    }
    if (JSON.stringify(vector.vectorNetwork) !== JSON.stringify(shape.vectorNetwork)) await vector.setVectorNetworkAsync(shape.vectorNetwork);
    vector.x = shape.x; vector.y = shape.y;
    temp.remove();
    comp.name = `glyph/${g.name}`;
    comp.description = g.description;
    vector.strokeCap = 'ROUND'; vector.strokeJoin = 'ROUND';
    vector.fills = [];
    bindPaints(vector, 'strokes', color);
    vector.setBoundVariable('strokeWeight', width);
    vector.constraints = { horizontal: 'SCALE', vertical: 'SCALE' };
    comp.x = x; comp.y = y;
    mark(comp, 'hash', g.hash);
  }
  for (const n of [...section.children]) {
    if (n.type !== 'COMPONENT' || wanted.has(marked(n, 'glyph'))) continue;
    report.stale.push(`glyph ${marked(n, 'glyph') || n.name}`);
    if (PRUNE) n.remove();
  }
  const rows = Math.ceil(DATA.glyphs.length / DATA.columns);
  section.resizeWithoutConstraints(80 + DATA.columns * (DATA.size + 40) - 40, 120 + rows * (DATA.size + 40) - 40);
  return done();
}

// @section component
// One component set, its variants, and their parts, from fully resolved data: every value a variable name.
const PROPERTY_TYPES = { text: 'TEXT', boolean: 'BOOLEAN', swap: 'INSTANCE_SWAP' };

async function componentSet(id) {
  await figma.loadAllPagesAsync();
  for (const page of figma.root.children) {
    const hit = page.findOne((n) => n.type === 'COMPONENT_SET' && marked(n, 'component') === id);
    if (hit) return hit;
  }
  return null;
}

async function glyphComponent(name) {
  await figma.loadAllPagesAsync();
  for (const page of figma.root.children) {
    const hit = page.findOne((n) => n.type === 'COMPONENT' && marked(n, 'glyph') === name);
    if (hit) return hit;
  }
  throw new Error(`no glyph ${name}: run the glyphs chunk first`);
}

const FRAME_TYPES = ['COMPONENT', 'FRAME'];

/** Finds or makes a part's node under its parent, at its place in the order. */
async function partNode(parent, spec, index, ctx) {
  let node = parent.findChild((n) => n.name === spec.part);
  const ok = node && (spec.kind === 'text' ? node.type === 'TEXT' : spec.kind === 'frame' ? node.type === 'FRAME' : node.type === 'INSTANCE');
  // An instance is rebuilt only when its type is wrong; a different main component is swapped in applyPart,
  // which keeps the instance's id and overrides.
  if (node && !ok) { node.remove(); node = null; }
  if (!node) {
    if (spec.kind === 'text') node = figma.createText();
    else if (spec.kind === 'frame') node = figma.createFrame();
    else node = (await ctx.main(spec)).createInstance();
    node.name = spec.part;
    report.created++;
  }
  if (parent.children[index] !== node) parent.insertChild(index, node);
  return node;
}

async function applyPart(node, spec, ctx) {
  if (spec.kind === 'text') {
    const style = ctx.styles.get(spec.style);
    if (!style) throw new Error(`no text style ${spec.style}: run the text-styles chunk first`);
    await figma.loadFontAsync(style.fontName);
    if (node.fontName !== figma.mixed) await figma.loadFontAsync(node.fontName);
    node.fontName = style.fontName;
    await node.setTextStyleIdAsync(style.id);
    if (!node.componentPropertyReferences || !node.componentPropertyReferences.characters) node.characters = spec.text;
    node.textAutoResize = 'WIDTH_AND_HEIGHT';
    node.textAlignHorizontal = 'CENTER';
  }
  if (spec.kind === 'glyph' || spec.kind === 'instance') {
    const main = await ctx.main(spec);
    const current = await node.getMainComponentAsync();
    if (!current || current.id !== main.id) node.swapComponent(main);
    if (spec.kind === 'instance' && spec.glyph) {
      const props = node.componentProperties;
      const key = Object.keys(props).find((k) => props[k].type === 'INSTANCE_SWAP');
      const glyph = await glyphComponent(spec.glyph);
      if (key && props[key].value !== glyph.id) node.setProperties({ [key]: glyph.id });
    }
    const vector = node.findOne((n) => n.type === 'VECTOR' && n.name === 'glyph');
    if (vector && spec.stroke) bindPaints(vector, 'strokes', need(ctx.vars, spec.stroke));
    if (vector && spec.strokeWidth) vector.setBoundVariable('strokeWeight', need(ctx.vars, spec.strokeWidth));
  }
  if (spec.kind === 'frame' || spec.kind === 'component') {
    node.clipsContent = false;
    if (spec.layout) {
      node.layoutMode = spec.layout.direction;
      node.primaryAxisAlignItems = 'CENTER';
      node.counterAxisAlignItems = 'CENTER';
      node.primaryAxisSizingMode = 'AUTO';
      node.counterAxisSizingMode = 'AUTO';
      node.strokesIncludedInLayout = false;
    } else if (node.layoutMode !== 'NONE') node.layoutMode = 'NONE';
    if (spec.strokeAlign) node.strokeAlign = spec.strokeAlign;
  }
  if (spec.kind === 'glyph' || spec.kind === 'instance') {
    for (const [field, name] of Object.entries(expand(spec.bind))) node.setBoundVariable(field, need(ctx.vars, name));
  } else bindAll(node, spec.bind, ctx.vars);
  node.opacity = spec.hidden ? 0 : 1;
  if (spec.kind === 'instance' && node.isExposedInstance !== !!spec.exposed && node.parent && node.parent.type !== 'INSTANCE') {
    try { node.isExposedInstance = !!spec.exposed; } catch (e) { warn(`${spec.part} exposed on the component's instances, but Figma said: ${e}`, 'check the part is a direct instance inside the component'); }
  }
  if (spec.children) {
    const wanted = new Set(spec.children.map((c) => c.part));
    for (const child of [...node.children]) if (!wanted.has(child.name)) child.remove();
    for (let i = 0; i < spec.children.length; i++) {
      const child = await partNode(node, spec.children[i], i, ctx);
      await applyPart(child, spec.children[i], ctx);
    }
  }
}

/** Absolute parts go where they belong once the parent has its size: centered, or around it as a ring. */
function place(node, spec) {
  for (const c of spec.children || []) {
    const child = node.findChild((n) => n.name === c.part);
    if (!child) continue;
    if (c.position === 'center' || c.position === 'ring') {
      child.layoutPositioning = 'ABSOLUTE';
      if (c.position === 'center') {
        child.constraints = { horizontal: 'CENTER', vertical: 'CENTER' };
        child.x = (node.width - child.width) / 2;
        child.y = (node.height - child.height) / 2;
      } else {
        child.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' };
        child.resizeWithoutConstraints(node.width + 2 * c.offset, node.height + 2 * c.offset);
        child.x = -c.offset;
        child.y = -c.offset;
      }
    } else if (c.position === 'fill') {
      child.constraints = { horizontal: 'SCALE', vertical: 'SCALE' };
      child.resizeWithoutConstraints(node.width, node.height);
      child.x = 0; child.y = 0;
    }
  }
}

async function ensureProperties(set, ctx) {
  const keys = {};
  const defs = () => set.componentPropertyDefinitions;
  for (const p of DATA.properties) {
    const type = PROPERTY_TYPES[p.type];
    let def = p.default;
    let options;
    if (p.type === 'swap') {
      const glyphs = await Promise.all(p.preferred.map(glyphComponent));
      def = (await glyphComponent(p.default)).id;
      options = { preferredValues: glyphs.map((g) => ({ type: 'COMPONENT', key: g.key })) };
    }
    let key = Object.keys(defs()).find((k) => k.split('#')[0] === p.name && defs()[k].type === type);
    if (!key) { key = set.addComponentProperty(p.name, type, def, options); report.created++; }
    else set.editComponentProperty(key, { defaultValue: def, ...(options || {}) });
    keys[p.name] = key;
  }
  for (const k of Object.keys(defs())) {
    const name = k.split('#')[0];
    if (defs()[k].type !== 'VARIANT' && !keys[name]) report.stale.push(`property ${name}`);
  }
  return keys;
}

function link(node, spec, keys) {
  const refs = {};
  if (spec.textProperty) refs.characters = keys[spec.textProperty];
  if (spec.visibleProperty) refs.visible = keys[spec.visibleProperty];
  if (spec.swapProperty) refs.mainComponent = keys[spec.swapProperty];
  if (Object.keys(refs).length) node.componentPropertyReferences = refs;
  for (const c of spec.children || []) {
    const child = node.findChild((n) => n.name === c.part);
    if (child) link(child, c, keys);
  }
}

async function main() {
  guard();
  const ctx = {
    vars: await variablesByName(),
    styles: new Map((await figma.getLocalTextStylesAsync()).map((s) => [s.name, s])),
    main: async (spec) => {
      if (spec.kind === 'glyph') return glyphComponent(spec.glyph);
      const set = await componentSet(spec.set);
      if (!set) throw new Error(`no ${spec.set} component set: run its chunk first`);
      const v = set.children.find((c) => c.name === spec.variant);
      if (!v) throw new Error(`${spec.set} has no variant ${spec.variant}`);
      return v;
    },
  };
  await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
  const page = await pageNamed(DATA.page);
  const section = sectionNamed(page, DATA.section);
  let set = await componentSet(DATA.id);
  const comps = [];
  for (const v of DATA.variants) {
    let comp = set && set.children.find((c) => c.name === v.name);
    if (comp && unchanged(comp, v.hash)) { comps.push(comp); continue; }
    if (!comp) { comp = figma.createComponent(); comp.name = v.name; section.appendChild(comp); report.created++; } else report.updated++;
    await applyPart(comp, v.tree, ctx);
    place(comp, v.tree);
    mark(comp, 'hash', v.hash);
    comps.push(comp);
  }
  if (!set) {
    set = figma.combineAsVariants(comps, section);
    mark(set, 'component', DATA.id);
    report.created++;
  } else for (const c of comps) if (c.parent !== set) set.appendChild(c);
  set.name = DATA.name;
  set.description = DATA.description;
  if (DATA.docs) set.documentationLinks = [{ uri: DATA.docs }];
  const names = new Set(DATA.variants.map((v) => v.name));
  for (const c of [...set.children]) {
    if (names.has(c.name)) continue;
    report.stale.push(`variant ${c.name}`);
    if (PRUNE) c.remove();
  }
  const keys = await ensureProperties(set, ctx);
  DATA.variants.forEach((v, i) => link(comps[i], v.tree, keys));
  // Lay the variants out in a grid: a row per combination of the variant props, a column per state.
  const w = Math.max(...comps.map((c) => c.width));
  const h = Math.max(...comps.map((c) => c.height));
  const gap = 24;
  DATA.variants.forEach((v, i) => {
    comps[i].x = gap + v.col * (w + gap) + (w - comps[i].width) / 2;
    comps[i].y = gap + v.row * (h + gap) + (h - comps[i].height) / 2;
  });
  const cols = Math.max(...DATA.variants.map((v) => v.col)) + 1;
  const rows = Math.max(...DATA.variants.map((v) => v.row)) + 1;
  set.resizeWithoutConstraints(gap + cols * (w + gap), gap + rows * (h + gap));
  set.x = 40; set.y = 80;
  section.resizeWithoutConstraints(set.width + 80, set.height + 120);
  // Sections sit left to right in category order; each run lays out every section it knows the order of.
  mark(section, 'order', String(DATA.order));
  let x = 0;
  const ordered = page.children.filter((n) => n.type === 'SECTION' && marked(n, 'order') !== '').sort((a, b) => Number(marked(a, 'order')) - Number(marked(b, 'order')));
  for (const s of ordered) { s.x = x; s.y = 0; x += s.width + 80; }
  return { ...done(), id: set.id, variants: comps.length };
}
