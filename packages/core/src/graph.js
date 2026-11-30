// Progression non linéaire : les niveaux forment un graphe de nœuds.
//   tronc    : les bases, obligatoires pour tout le monde (aucun prérequis) ;
//   branche  : une mécanique seule, de la découverte à l'approfondissement (un seul prérequis) ;
//   jonction : combine deux nœuds déjà terminés (exactement deux prérequis).
// Un nœud est terminé quand ses niveaux obligatoires sont réussis (les niveaux « bonus » ne comptent pas).
// Un nœud est ouvert quand tous ses prérequis sont terminés.
// Aucune dépendance, aucun DOM : utilisable dans le navigateur, un worker et Node.

// Mécaniques, avec leur nom affiché
export const MECHANICS = {
  carre: 'carré', trou: 'trou', rond: 'rond', pendule: 'pendule', deflecteur: 'déflecteur',
  porte: 'interrupteur et porte', demi: 'demi-carré', cassant: 'bloc cassant', collant: 'bloc collant',
  miroir: 'miroir', 'miroir-ligne': 'miroir de ligne ou de colonne', inamovible: 'bloc inamovible',
  vitre: 'mur transparent', 'miroir-inter': 'miroir à interrupteur',
};

// Mécanique révélée par chaque caractère du plan (la sortie, le sol et les murs sont partout).
// Le pendule ne se voit pas sur le plan : il se déclare à la main dans « mechanics ».
const BY_CHAR = {
  S: 'carre', X: 'carre', O: 'trou', R: 'rond', Q: 'rond', B: 'cassant',
  '^': 'demi', v: 'demi', '<': 'demi', '>': 'demi', '/': 'deflecteur', '\\': 'deflecteur',
  '+': 'porte', D: 'porte', C: 'collant', G: 'collant', M: 'miroir', '=': 'miroir-ligne', '!': 'miroir-ligne',
  I: 'inamovible', T: 'vitre', Z: 'miroir-inter', '%': 'miroir-inter',
};

// Mécaniques présentes sur un plan
export function detectMechanics(map) {
  const s = new Set();
  for (const row of map) for (const ch of row) if (BY_CHAR[ch]) s.add(BY_CHAR[ch]);
  return [...s].sort();
}

const KINDS = { tronc: 0, branche: 1, jonction: 2 }; // nombre de prérequis attendu

// Construit le graphe à partir des mondes (fichiers levels/monde-N.json).
// Renvoie { nodes: Map id → nœud, order: [ids dans l'ordre des fichiers] }.
// Chaque nœud reçoit « world » et « allowed » : ses mécaniques et celles de tous ses ancêtres.
export function buildGraph(worlds) {
  const nodes = new Map(), order = [];
  for (const w of worlds) for (const n of w.nodes) {
    const node = { ...n, world: w.world, allowed: new Set(n.mechanics) };
    for (const r of n.requires) for (const m of nodes.get(r)?.allowed || []) node.allowed.add(m);
    nodes.set(n.id, node); order.push(n.id);
  }
  return { nodes, order };
}

// Problèmes de structure du graphe et des niveaux. Liste vide = tout va bien.
export function checkGraph(worlds) {
  const errs = [], seen = new Set(), { nodes } = buildGraph(worlds);
  for (const w of worlds) for (const n of w.nodes) {
    const where = `${n.name} (${n.id})`;
    if (seen.has(n.id)) errs.push(`${where} : identifiant en double`);
    if (!(n.kind in KINDS)) errs.push(`${where} : genre inconnu « ${n.kind} »`);
    else if (n.requires.length !== KINDS[n.kind]) errs.push(`${where} : un nœud « ${n.kind} » doit avoir ${KINDS[n.kind]} prérequis`);
    for (const r of n.requires) if (!seen.has(r)) errs.push(`${where} : le prérequis « ${r} » doit être défini avant`);
    for (const m of n.mechanics) if (!(m in MECHANICS)) errs.push(`${where} : mécanique inconnue « ${m} »`);
    seen.add(n.id);
    for (const l of n.levels) for (const e of checkLevel(l, nodes.get(n.id))) errs.push(`${l.name} : ${e}`);
  }
  return errs;
}

// Un niveau n'utilise que les mécaniques de son nœud et de ses prérequis,
// déclare toutes celles de son plan, et travaille toutes celles de son nœud (hors tronc).
export function checkLevel(level, node) {
  const errs = [], decl = new Set(level.mechanics || []);
  for (const m of decl) if (!(m in MECHANICS)) errs.push(`mécanique inconnue « ${m} »`);
  for (const m of detectMechanics(level.map)) if (!decl.has(m)) errs.push(`le plan utilise « ${MECHANICS[m]} » sans le déclarer`);
  for (const m of decl) if (m in MECHANICS && !node.allowed.has(m)) errs.push(`prérequis implicite : « ${MECHANICS[m]} » ne vient ni de « ${node.name} » ni de ses prérequis`);
  if (node.kind !== 'tronc') for (const m of node.mechanics) if (!decl.has(m)) errs.push(`n'utilise pas « ${MECHANICS[m]} », la mécanique de « ${node.name} »`);
  return errs;
}

// État de chaque nœud d'après les noms de niveaux réussis.
// Renvoie Map id → { open, done, solved, required } (required : nombre de niveaux obligatoires).
export function progression(worlds, solvedNames) {
  const solved = new Set(solvedNames), { nodes, order } = buildGraph(worlds), state = new Map();
  for (const id of order) {
    const n = nodes.get(id), must = n.levels.filter(l => !l.bonus);
    const open = n.requires.every(r => state.get(r)?.done);
    const count = must.filter(l => solved.has(l.name)).length;
    state.set(id, { open, done: open && count === must.length, solved: count, required: must.length });
  }
  return state;
}

// ---- Nœuds qui manquent de niveaux ----
// Une branche : 2 à 6 niveaux obligatoires, et une découverte en premier.
// Une jonction : au moins 2 niveaux (une jonction d'un seul niveau ne justifie pas le croisement).
export const BRANCH_MIN = 2, BRANCH_MAX = 6, JUNCTION_MIN = 2;
const plural = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');

// Renvoie [{ id, name, kind, world, count, missing, issues: [texte] }] pour chaque nœud à compléter,
// dans l'ordre du jeu. missing : nombre de niveaux à ajouter pour atteindre le minimum.
export function graphGaps(worlds) {
  const out = [], { nodes, order } = buildGraph(worlds);
  for (const id of order) {
    const n = nodes.get(id), must = n.levels.filter(l => !l.bonus).length, issues = [];
    let missing = 0;
    if (n.kind === 'branche') {
      if (must < BRANCH_MIN) { missing = BRANCH_MIN - must; issues.push((must ? plural(must, 'niveau obligatoire') : 'aucun niveau') + `, il en faut ${BRANCH_MIN} à ${BRANCH_MAX}`); }
      if (must > BRANCH_MAX) issues.push(`${must} niveaux obligatoires, plus que ${BRANCH_MAX} : passer les plus durs en bonus ou ouvrir une autre branche`);
      if (n.levels.length && n.levels[0].stage !== 'Découverte') issues.push('ne commence pas par une découverte');
    } else if (n.kind === 'jonction' && n.levels.length < JUNCTION_MIN) {
      missing = JUNCTION_MIN - n.levels.length;
      issues.push((n.levels.length ? 'un seul niveau' : 'aucun niveau') + `, il en faut au moins ${JUNCTION_MIN}`);
    }
    if (issues.length) out.push({ id, name: n.name, kind: n.kind, world: n.world, count: n.levels.length, missing, issues });
  }
  return out;
}

// ---- Mise en page du graphe (sans DOM) ----
// Colonne = profondeur (le plus long chemin depuis le tronc). Dans chaque colonne, les nœuds sont
// rangés par la méthode des barycentres : plusieurs passes, de gauche à droite (position moyenne des
// prérequis) puis de droite à gauche (position moyenne des suivants), en gardant l'ordre qui croise
// le moins d'arêtes.
// Renvoie { cols, rows, pos: Map id → { col, row } } ; row peut être fractionnaire (colonnes centrées).
export function layoutGraph(worlds) {
  const { nodes, order } = buildGraph(worlds), depth = new Map(), cols = [], next = new Map(order.map(id => [id, []]));
  for (const id of order) {
    const reqs = nodes.get(id).requires;
    depth.set(id, Math.max(-1, ...reqs.map(r => depth.get(r))) + 1);
    (cols[depth.get(id)] ||= []).push(id);
    for (const r of reqs) next.get(r).push(id);
  }
  const rows = Math.max(...cols.map(c => c.length)), edges = order.flatMap(id => nodes.get(id).requires.map(r => [r, id]));
  const place = () => { const pos = new Map(); cols.forEach((col, c) => col.forEach((id, i) => pos.set(id, { col: c, row: i + (rows - col.length) / 2 }))); return pos; };
  // croisements : deux arêtes se croisent si leur ordre vertical s'inverse sur la partie commune de leurs colonnes
  const crossings = pos => {
    const yAt = ([a, b], x) => { const p = pos.get(a), q = pos.get(b); return p.row + (q.row - p.row) * (x - p.col) / (q.col - p.col); };
    let n = 0;
    for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) {
      const e = edges[i], f = edges[j], lo = Math.max(pos.get(e[0]).col, pos.get(f[0]).col), hi = Math.min(pos.get(e[1]).col, pos.get(f[1]).col);
      if (lo >= hi || e[0] === f[0] || e[1] === f[1]) continue;
      if ((yAt(e, lo) - yAt(f, lo)) * (yAt(e, hi) - yAt(f, hi)) < 0) n++;
    }
    return n;
  };
  const sortBy = (col, ids, pos) => {
    const k = new Map(col.map(id => { const ys = ids(id).map(o => pos.get(o).row); return [id, ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : pos.get(id).row]; }));
    col.sort((a, b) => k.get(a) - k.get(b) || order.indexOf(a) - order.indexOf(b));
  };
  let best = place(), bestN = crossings(best);
  for (let pass = 0; pass < 8; pass++) {
    for (let c = 1; c < cols.length; c++) sortBy(cols[c], id => nodes.get(id).requires, place());
    for (let c = cols.length - 2; c > 0; c--) sortBy(cols[c], id => next.get(id), place());
    const pos = place(), n = crossings(pos);
    if (n < bestN) { best = pos; bestN = n; }
  }
  return { cols: cols.length, rows, pos: best, crossings: bestN };
}
