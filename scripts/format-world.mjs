// Écrit un fichier de monde comme JSON.stringify(…, 2), mais avec les listes courtes
// (« requires », « mechanics ») sur une seule ligne, pour garder les fichiers lisibles.
const INLINE = new Set(['requires', 'mechanics']);

export function formatWorld(world) {
  return JSON.stringify(world, null, 2).replace(
    /^(\s*)"(\w+)": \[\n([^\[\]{}]*?)\n\s*\]/gm,
    (all, indent, key, body) => INLINE.has(key) ? `${indent}"${key}": [${body.split('\n').map(s => s.trim().replace(/,$/, '')).join(', ')}]` : all,
  ) + '\n';
}
