// Niveaux du jeu : un fichier JSON par monde, dans /levels à la racine du dépôt.
// Un monde est une région de la carte ; il contient des nœuds (tronc, branches, jonctions, voir graph.js),
// et chaque nœud contient ses niveaux.
// Pour ajouter un monde, crée levels/monde-N.json et ajoute-le à la liste ci-dessous.
import monde1 from '../../../levels/monde-1.json' with { type: 'json' };
import monde2 from '../../../levels/monde-2.json' with { type: 'json' };
import monde3 from '../../../levels/monde-3.json' with { type: 'json' };
import monde4 from '../../../levels/monde-4.json' with { type: 'json' };
import monde5 from '../../../levels/monde-5.json' with { type: 'json' };
import { buildGraph } from './graph.js';

// Les mondes tels qu'ils sont écrits, plus « levels » : leurs niveaux à plat, nœud après nœud.
export const WORLDS = [monde1, monde2, monde3, monde4, monde5].map(w => ({ ...w, levels: w.nodes.flatMap(n => n.levels) }));

// Le graphe des nœuds (Map id → nœud), dans l'ordre des fichiers.
export const GRAPH = buildGraph(WORLDS);

// Liste à plat, dans l'ordre du jeu. Chaque niveau garde le nom de son monde, l'identifiant de son nœud
// (node), son genre (kind : tronc, branche ou jonction) et le nom du nœud (lot), pour l'affichage.
/**
 * @typedef {{ world: string, node: string, kind: string, lot: string, name: string, stage?: string, bonus?: boolean,
 *   mechanics: string[], map: string[], teach?: string[], hint?: string, solution?: string }} Level
 * @type {Level[]}
 */
export const LEVELS = WORLDS.flatMap(w => w.nodes.flatMap(n => n.levels.map(l => ({ world: w.world, node: n.id, kind: n.kind, lot: n.name, ...l }))));
