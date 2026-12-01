// Ikony SVG z pliku assets/icons.svg (sprite). Element tworzony przez DOM, bez innerHTML.
const NS = 'http://www.w3.org/2000/svg';

export function icon(name, className = 'ico') {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(NS, 'use');
  use.setAttribute('href', `./assets/icons.svg#i-${name}`);
  svg.appendChild(use);
  return svg;
}

// Ten sam znacznik jako tekst HTML (do budowania panelu przez innerHTML; nazwa ikony jest stała z kodu)
export const iconHTML = (name) => `<svg class="ico" aria-hidden="true"><use href="./assets/icons.svg#i-${name}"></use></svg>`;
