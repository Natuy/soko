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
