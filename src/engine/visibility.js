// Przenosi stan z Navigatora na siatki 3D:
// widoczność (ukryte / izolowane / zdjęte), „duchy” (części poza bieżącym poziomem)
// oraz podświetlenie (najechanie, zaznaczenie).
import * as THREE from 'three';
import { walk } from './dataLoader.js';
import { Navigator } from './navigator.js';
import { carrierOf } from './explode.js';

const HOVER = new THREE.Color(0xc4ccd4);  // najechanie: neutralny jasny szary
const SELECT = new THREE.Color(0xff7a1a); // zaznaczenie: kolor akcentu (pomarańcz sygnałowy)
const WHITE = new THREE.Color(0xffffff);
const GHOST_OPACITY = 0.1;      // części poza bieżącym poziomem
const GHOST_DEEP_OPACITY = 0.04; // to samo, gdy jesteśmy głęboko (np. w zestawie kołowym)
const GHOST_DARKEN = 0.3;       // przyciemnienie koloru „duchów”

// Lista siatek, które można kliknąć (aktualizowana razem z widocznością)
export const pickables = [];

export function applyVisibility(nav) {
  pickables.length = 0;
  // Najbliższa część (bieżąca lub wyżej) z flagą "ukryj_otoczenie", np. zestaw kołowy.
  // Wszystko poza nią znika, a reszta wewnątrz niej jest prawie przezroczysta.
  let scope = null;
  for (let n = nav.focus; n; n = n.parent) if (n.ukryjOtoczenie) { scope = n; break; }
  const ghostOpacity = scope ? GHOST_DEEP_OPACITY : GHOST_OPACITY;

  for (const node of walk(nav.root)) {
    let visible = isNodeVisible(node, nav);
    if (scope && !Navigator.isInside(node, scope)) visible = false;
    // „duch” = poza bieżącym poziomem; poziom z flagą bez_duchow (oznakowanie) zostawia wagon pełny
    const ghost = !Navigator.isInside(node, nav.focus) && !nav.focus.bezDuchow;
    const removing = anyUp(node, (n) => n.removed && !n.object.userData.opens);
    for (const m of node.meshes) {
      m.visible = visible;
      setGhost(m, ghost, ghostOpacity);
      if (visible && !ghost && !removing) pickables.push(m);
    }
  }
  applyHighlight(nav);
}

function isNodeVisible(node, nav) {
  if (anyUp(node, (n) => n.hidden)) return false;
  // zdjęta część znika dopiero po zakończeniu animacji zdejmowania
  // (część otwierana obrotem, np. klapa, zostaje widoczna)
  if (anyUp(node, (n) => n.removed && !n.object.userData.opens && n.object.userData.curR > 0.97)) return false;
  if (nav.isolated && !Navigator.isInside(node, nav.isolated)) return false;
  // znak namalowany na części (param.nosnik) znika razem z nią (ukryta, zdjęta)
  const c = carrierOf(node, nav.root);
  if (c && (anyUp(c, (n) => n.hidden) || anyUp(c, (n) => n.removed && !n.object.userData.opens && n.object.userData.curR > 0.97))) return false;
  return true;
}

function anyUp(node, fn) {
  for (let n = node; n; n = n.parent) if (fn(n)) return true;
  return false;
}

// „Duch” = część poza bieżącym poziomem: prawie przezroczysta, przyciemniona i bez odbić otoczenia,
// żeby nie świeciła jasnymi plamami (np. rama wózka nad maźnicą)
function setGhost(m, ghost, opacity) {
  const key = ghost ? opacity : false;
  if (m.userData.ghost === key) return;
  m.userData.ghost = key;
  const mat = m.material;
  if (mat.color && !m.userData.baseColor) {
    m.userData.baseColor = mat.color.clone();
    m.userData.baseEnv = mat.envMapIntensity ?? 1;
  }
  if (m.userData.baseColor) {
    mat.color.copy(m.userData.baseColor);
    if (ghost) mat.color.multiplyScalar(GHOST_DARKEN);
    if ('envMapIntensity' in mat) mat.envMapIntensity = ghost ? m.userData.baseEnv * 0.15 : m.userData.baseEnv;
  }
  mat.transparent = ghost ? true : m.userData.baseTransparent;
  mat.opacity = ghost ? opacity * (m.userData.baseOpacity ?? 1) : m.userData.baseOpacity;
  mat.depthWrite = ghost ? false : m.userData.baseDepthWrite;
  m.castShadow = !ghost;
  mat.needsUpdate = true;
}

// Podświetlenie: szare przy najechaniu, pomarańczowe dla zaznaczenia
export function applyHighlight(nav) {
  for (const node of walk(nav.root)) {
    for (const m of node.meshes) {
      if (!m.material.emissive) continue;
      // znak oznakowania: przywrócenie koloru (biały albo przyciemniony „duch” – setGhost)
      if (m.material.userData?.decal && !m.userData.ghost) m.material.color.copy(m.userData.baseColor ?? WHITE);
      m.material.emissive.setRGB(0, 0, 0);
      m.material.emissiveIntensity = 1;
    }
  }
  // tryb „Oznakowanie”: wszystkie znaki lekko w kolorze akcentu
  for (const n of nav.highlightSet ?? []) paint(n, SELECT, 0.16);
  paint(nav.selected, SELECT, 0.35);
  if (nav.hovered && nav.hovered !== nav.selected) paint(nav.hovered, HOVER, 0.22);
  // pozycja listy części (wiersz tabeli / numer): wszystkie sztuki
  for (const n of nav.hoverNodes ?? []) if (n !== nav.selected) paint(n, HOVER, 0.22);
}

function paint(node, color, intensity) {
  if (!node) return;
  for (const n of walk(node)) {
    for (const m of n.meshes) {
      if (!m.material.emissive || m.userData.ghost) continue;
      // znaki oznakowania: białe napisy nie pokażą świecenia – barwimy sam napis w stronę koloru wyróżnienia
      if (m.material.userData?.decal) { m.material.color.lerp(color, Math.min(1, intensity * 2.4)); continue; }
      m.material.emissive.copy(color).multiplyScalar(intensity);
    }
  }
}
