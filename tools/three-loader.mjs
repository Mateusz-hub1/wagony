// Hook modułów dla Node (używany przez tools/check-data.mjs).
// Przeglądarka rozwiązuje "three" i "three/addons/..." przez importmapę w index.html.
// Node importmap nie zna, więc tutaj robimy to samo: mapowanie jest czytane z index.html,
// żeby było jedno źródło prawdy.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve as resolvePath } from 'node:path';

const ROOT = resolvePath(import.meta.dirname, '..');
const html = readFileSync(resolvePath(ROOT, 'index.html'), 'utf8');
const json = html.match(/<script type="importmap">([\s\S]*?)<\/script>/)?.[1];
const imports = json ? JSON.parse(json).imports : {};
const base = pathToFileURL(ROOT + '/');

export function resolve(specifier, context, next) {
  // dokładne dopasowanie ("three") albo prefiks zakończony "/" ("three/addons/")
  if (imports[specifier]) return next(new URL(imports[specifier], base).href, context);
  for (const [key, target] of Object.entries(imports)) {
    if (key.endsWith('/') && specifier.startsWith(key)) {
      return next(new URL(target + specifier.slice(key.length), base).href, context);
    }
  }
  return next(specifier, context);
}
