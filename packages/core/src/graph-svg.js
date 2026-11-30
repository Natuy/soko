// Dessin du graphe des niveaux en SVG (une chaîne de caractères, sans DOM), partagé par le lab et le jeu.
// Les couleurs viennent du CSS de chaque appli, par les classes :
//   .gn (nœud) + .tronc / .branche / .jonction, et selon les options :
//   .done / .open / .locked (progression du joueur), .empty (aucun niveau), .gap (manque de niveaux) ;
//   .ge (arête) + .locked quand elle mène à un nœud fermé.
// Chaque nœud porte data-node="<id>" pour les clics ; chaque arête data-a et data-b (ses deux nœuds),
// pour la mettre en valeur au survol (géré par chaque appli).
import { buildGraph, layoutGraph, progression, graphGaps } from './graph.js';

const BW = 188, BH = 58, CW = 240, RH = 70, PAD = 10;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Coupe un nom en deux lignes au plus, d'environ max caractères
function wrap(text, max = 23) {
  const lines = [''];
  for (const w of text.split(' ')) {
    const cur = lines[lines.length - 1];
    if (!cur || (cur + ' ' + w).length <= max) lines[lines.length - 1] = cur ? cur + ' ' + w : w;
    else lines.push(w);
  }
  if (lines.length > 2) { lines.length = 2; lines[1] = lines[1].slice(0, max - 1) + '…'; }
  return lines;
}

// options : solved (noms de niveaux réussis) → affiche la progression du joueur ;
//           gaps (booléen) → marque les nœuds qui manquent de niveaux.
/**
 * @param {any[]} worlds
 * @param {{ solved?: Iterable<string> | null, gaps?: boolean }} [options]
 */
export function graphSvg(worlds, options = {}) {
  const { solved = null, gaps = false } = options;
  const { nodes } = buildGraph(worlds), { cols, rows, pos } = layoutGraph(worlds);
  const state = solved && progression(worlds, solved);
  const gapIds = new Set(gaps ? graphGaps(worlds).map(g => g.id) : []);
  const worldNo = new Map(worlds.map((w, i) => [w.world, i + 1]));
  const W = PAD * 2 + (cols - 1) * CW + BW, H = PAD * 2 + (rows - 1) * RH + BH;
  const at = id => { const p = pos.get(id); return { x: PAD + p.col * CW, y: PAD + p.row * RH }; };
  let edges = '', boxes = '';
  for (const [id, n] of nodes) {
    const b = at(id), st = state?.get(id);
    for (const r of n.requires) {
      const a = at(r), x1 = a.x + BW, y1 = a.y + BH / 2, x2 = b.x, y2 = b.y + BH / 2, dx = Math.min(60, (x2 - x1) / 2);
      edges += `<path class="ge${st && !st.open ? ' locked' : ''}" data-a="${esc(r)}" data-b="${esc(id)}" d="M${x1} ${y1}C${x1 + dx} ${y1} ${x2 - dx} ${y2} ${x2} ${y2}"/>`;
    }
    const must = n.levels.filter(l => !l.bonus).length, bonus = n.levels.length - must;
    const sub = !n.levels.length ? 'à venir'
      : st ? (st.open ? `${st.solved} / ${st.required}${bonus ? ' · +' + bonus + ' bonus' : ''}` : 'verrouillé')
      : `${n.levels.length} niveau${n.levels.length > 1 ? 'x' : ''}${bonus ? ' dont ' + bonus + ' bonus' : ''}`;
    const cls = ['gn', n.kind, st ? (st.done && must ? 'done' : st.open ? 'open' : 'locked') : '', n.levels.length ? '' : 'empty', gapIds.has(id) ? 'gap' : ''].filter(Boolean).join(' ');
    const name = wrap(n.name), ty = b.y + (name.length > 1 ? 19 : 26);
    const tip = n.name + (n.requires.length ? ' — après ' + n.requires.map(r => nodes.get(r).name).join(' + ') : '') + (n.levels.length ? '\n' + n.levels.map(l => '· ' + l.name + (l.bonus ? ' (bonus)' : '')).join('\n') : '');
    boxes += `<g class="${cls}" data-node="${esc(id)}" tabindex="0" role="button"><title>${esc(tip)}</title>` +
      `<rect x="${b.x}" y="${b.y}" width="${BW}" height="${BH}" rx="10"/>` +
      `<text class="gw" x="${b.x + BW - 8}" y="${b.y + 14}" text-anchor="end">M${worldNo.get(n.world)}</text>` +
      name.map((t, i) => `<text class="gt" x="${b.x + 10}" y="${ty + i * 14}">${esc(t)}</text>`).join('') +
      `<text class="gs" x="${b.x + 10}" y="${b.y + BH - 9}">${esc(sub)}</text></g>`;
  }
  return `<svg class="graph" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Graphe des niveaux : tronc, branches et jonctions">${edges}${boxes}</svg>`;
}

