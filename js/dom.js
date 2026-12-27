// Pieni apu elementtien luontiin. Teksti kulkee aina textContentin kautta, ei koskaan innerHTML:n,
// joten sisältö tai varmuuskopio ei voi tuoda sivulle suoritettavaa koodia.

const SVG = 'http://www.w3.org/2000/svg';

function fill(el, props, kids) {
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'text') el.textContent = v;
    else if (k === 'vars') for (const [n, x] of Object.entries(v)) el.style.setProperty(`--${n}`, x);
    else if (k in el && !(el instanceof SVGElement) && !['list', 'form', 'role'].includes(k)) el[k === 'class' ? 'className' : k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}

export const h = (tag, props, ...kids) => fill(document.createElement(tag), props && 'class' in props
  ? { ...props, class: undefined, className: props.class } : props, kids);
export const s = (tag, props, ...kids) => fill(document.createElementNS(SVG, tag), props, kids);

const ICONS = {
  cards: 'M8 7.500h9.500a1.500 1.500 0 0 1 1.500 1.500v10a1.500 1.500 0 0 1-1.500 1.500H8A1.500 1.500 0 0 1 6.500 19V9A1.500 1.500 0 0 1 8 7.500zM4 16.500V5.500A1.500 1.500 0 0 1 5.500 4H15',
  stamp: 'M4 5.500h16v13H4zM14.500 9h2.500v3h-2.500zM7 9h4M7 12.500h4M7 15.500h7',
  map: 'M9 4L3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.500zM9 4v13M15 6.500v13',
  spot: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 3v3M12 18v3M3 12h3M18 12h3',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20c.8-3.700 3.800-5.500 7.500-5.500s6.700 1.800 7.500 5.500',
  sound: 'M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',
  slow: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M14.500 5l-7 7 7 7',
  next: 'M9.500 5l7 7-7 7',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  moon: 'M19 14.500A7.500 7.500 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500z',
};

export const icon = (name, size = 24) => s('svg', {
  viewBox: '0 0 24 24', width: size, height: size, class: 'icon', 'aria-hidden': 'true',
}, s('path', { d: ICONS[name] }));

export const clear = (el) => { el.replaceChildren(); return el; };
