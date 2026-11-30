// Tests du graphe de progression : structure (tronc, branches, jonctions), prérequis des niveaux, déblocages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORLDS, LEVELS, checkGraph, checkLevel, buildGraph, detectMechanics, progression, graphGaps, layoutGraph, graphSvg } from '../src/index.js';

test('le graphe des niveaux est valide (structure et prérequis)', () => {
  assert.deepEqual(checkGraph(WORLDS), []);
});

test('détection des mécaniques sur un plan', () => {
  assert.deepEqual(detectMechanics(['#P.R/O#', '#S.+DE#']), ['carre', 'deflecteur', 'porte', 'rond', 'trou']);
});

// Mini-graphe : tronc → rond, tronc → porte, et la jonction rond × porte
const mini = [{ world: 'Test', nodes: [
  { id: 'tronc', kind: 'tronc', name: 'Bases', requires: [], mechanics: ['carre'], levels: [{ name: 'a', mechanics: ['carre'], map: ['PSE'] }] },
  { id: 'rond', kind: 'branche', name: 'Rond', requires: ['tronc'], mechanics: ['rond'], levels: [{ name: 'b', mechanics: ['rond'], map: ['PRE'] }, { name: 'b+', bonus: true, mechanics: ['rond'], map: ['PRE'] }] },
  { id: 'porte', kind: 'branche', name: 'Porte', requires: ['tronc'], mechanics: ['porte'], levels: [{ name: 'c', mechanics: ['porte'], map: ['P+DE'] }] },
  { id: 'rp', kind: 'jonction', name: 'Rond × porte', requires: ['rond', 'porte'], mechanics: ['rond', 'porte'], levels: [{ name: 'd', mechanics: ['rond', 'porte'], map: ['PR+DE'] }] },
] }];

test('un niveau de branche qui utilise la mécanique d\'une autre branche est signalé', () => {
  const { nodes } = buildGraph(mini);
  assert.deepEqual(checkLevel({ name: 'x', mechanics: ['rond'], map: ['PRE'] }, nodes.get('rond')), []);
  assert.match(checkLevel({ name: 'x', mechanics: ['rond', 'porte'], map: ['PR+DE'] }, nodes.get('rond')).join(), /prérequis implicite/);
  assert.match(checkLevel({ name: 'x', mechanics: ['rond'], map: ['PR+DE'] }, nodes.get('rond')).join(), /sans le déclarer/);
  assert.match(checkLevel({ name: 'x', mechanics: ['carre'], map: ['PSE'] }, nodes.get('rond')).join(), /n'utilise pas/);
  assert.deepEqual(checkLevel({ name: 'x', mechanics: ['rond', 'porte', 'carre'], map: ['PSR+DE'] }, nodes.get('rp')), []);
});

test('une jonction s\'ouvre quand ses deux branches sont terminées, bonus non compris', () => {
  let p = progression(mini, []);
  assert.ok(p.get('tronc').open && !p.get('rond').open && !p.get('rp').open);
  p = progression(mini, ['a', 'b']);
  assert.ok(p.get('rond').done && p.get('porte').open && !p.get('rp').open);
  p = progression(mini, ['a', 'b', 'c']);
  assert.ok(p.get('rp').open && !p.get('rp').done);
});

test('chaque niveau du jeu sait à quel nœud il appartient', () => {
  const { nodes } = buildGraph(WORLDS);
  for (const l of LEVELS) assert.ok(nodes.has(l.node), l.name);
});

test('nœuds qui manquent de niveaux : branche trop courte, jonction d\'un seul niveau', () => {
  const gaps = graphGaps(mini);
  assert.deepEqual(gaps.map(g => [g.id, g.missing]), [['rond', 1], ['porte', 1], ['rp', 1]]);
  assert.match(gaps[0].issues.join(), /ne commence pas par une découverte/);
});

test('mise en page et dessin du graphe : chaque nœud a une place et une boîte', () => {
  const { pos, cols } = layoutGraph(WORLDS), { nodes } = buildGraph(WORLDS);
  assert.equal(pos.size, nodes.size);
  for (const [id, n] of nodes) for (const r of n.requires) assert.ok(pos.get(r).col < pos.get(id).col, id);
  assert.equal(pos.get('tronc').col, 0);
  assert.ok(cols >= 2);
  const svg = graphSvg(WORLDS, { solved: ['Pousser'] });
  for (const id of nodes.keys()) assert.ok(svg.includes(`data-node="${id}"`), id);
});
