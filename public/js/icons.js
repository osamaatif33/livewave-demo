/* Icon set for LiveWave. UI icons are stroke-based on a 24x24 grid.
   Gift art is filled and multi-colour so the gifts read at a glance. */

const s = (paths, extra = '') =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${paths}</svg>`;

export const icons = {
  wave: s('<path d="M3 14c2.4-6 4-6 6.4 0s4 6 6.4 0" stroke="white" stroke-width="2.4"/><circle cx="20" cy="8" r="1.6" fill="white" stroke="none"/>'),
  home: s('<path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M9.5 20.5v-6h5v6"/>'),
  compass: s('<circle cx="12" cy="12" r="8.5"/><path d="m15 9-2 5.2L8.8 16l2-5.2z"/>'),
  plus: s('<path d="M12 5v14M5 12h14" stroke-width="2.2"/>'),
  inbox: s('<path d="M4 13.5V18a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4.5"/><path d="M4 13.5h4l1.2 2h5.6l1.2-2h4"/><path d="m6.5 5 1.2 8.5M17.5 5l-1.2 8.5M8 5h8"/>'),
  user: s('<circle cx="12" cy="8.5" r="3.8"/><path d="M4.8 20c.8-3.7 3.7-5.6 7.2-5.6s6.4 1.9 7.2 5.6"/>'),
  eye: s('<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.9"/>'),
  chat: s('<path d="M20.5 12c0 4-3.8 7.2-8.5 7.2a10 10 0 0 1-2.7-.36L4.5 20.5l1.2-3.6A6.7 6.7 0 0 1 3.5 12C3.5 8 7.3 4.8 12 4.8s8.5 3.2 8.5 7.2z"/>'),
  gift: s('<path d="M3.5 10.5h17v3.2h-17z"/><path d="M5 13.7V20h14v-6.3"/><path d="M12 10.5V20"/><path d="M12 10.5S10.6 5 8.2 5a2.3 2.3 0 0 0 0 5.5zM12 10.5S13.4 5 15.8 5a2.3 2.3 0 0 1 0 5.5z"/>'),
  share: s('<path d="M12 16V4"/><path d="m8 7.5 4-3.5 4 3.5"/><path d="M5 13v5.5a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 18.5V13"/>'),
  close: s('<path d="M6 6l12 12M18 6 6 18" stroke-width="2"/>'),
  back: s('<path d="M14.5 5 8 12l6.5 7" stroke-width="2"/>'),
  check: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1.8l2.3 2 3-.3 1.2 2.8 2.7 1.4-.6 3 1.8 2.4-1.8 2.4.6 3-2.7 1.4-1.2 2.8-3-.3-2.3 2-2.3-2-3 .3-1.2-2.8-2.7-1.4.6-3L2 12l1.8-2.4-.6-3 2.7-1.4L7 2.4l3 .3z"/><path d="m8.6 12.2 2.3 2.3 4.4-4.7" stroke="#08080d" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  copy: s('<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 5.5H6A1.5 1.5 0 0 0 4.5 7v9.5"/>'),
  hash: s('<path d="M9.2 3.5 7.4 20.5M16.6 3.5 14.8 20.5M3.5 9h17M3 15h17"/>'),
  key: s('<circle cx="8" cy="8" r="3.8"/><path d="m10.8 10.8 8 8M16 16l-2 2M18.5 13.5l-2 2"/>'),
  message: s('<path d="M20 11.5c0 3.9-3.6 7-8 7-1 0-2-.16-2.9-.45L5 20l1.3-3.3A6.6 6.6 0 0 1 4 11.5c0-3.9 3.6-7 8-7s8 3.1 8 7z"/>'),
  mail: s('<rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="m4.5 7 7.5 6 7.5-6"/>'),
  link: s('<path d="M10 13.5a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1.5 1.5"/><path d="M14 10.5a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1.5-1.5"/>'),
  more: s('<circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/>'),
  sparkle: s('<path d="M12 3.5 13.8 9l5.7 1.8-5.7 1.8L12 18l-1.8-5.4L4.5 10.8 10.2 9z" fill="white" stroke="none"/><path d="M18.5 16.5 19.3 19l2.2.8-2.2.8-.8 2.4-.8-2.4-2.2-.8 2.2-.8z" fill="white" stroke="none" opacity=".8"/>'),
  send: s('<path d="m4 12 16-7.5-6.5 16-2.7-6.2z"/>'),
};

/* Gift art: filled, multi-colour, readable at 38-92px. */
export const giftArt = {
  rose: `<svg viewBox="0 0 48 48"><defs><linearGradient id="g-rose" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fb7185"/><stop offset="1" stop-color="#be123c"/></linearGradient></defs>
    <path d="M24 44V26" stroke="#22c55e" stroke-width="3.2" stroke-linecap="round"/>
    <path d="M24 34c-5 0-8-2.5-8.6-6 4.6-1 8 .8 8.6 6z" fill="#22c55e"/>
    <circle cx="24" cy="17" r="11" fill="url(#g-rose)"/>
    <path d="M24 9c4.5 0 8 3 8 7s-3.6 7-8 7-8-3-8-7" fill="none" stroke="#fecdd3" stroke-width="2.2" stroke-linecap="round" opacity=".85"/>
    <circle cx="24" cy="17" r="3.4" fill="#fda4af"/></svg>`,
  spark: `<svg viewBox="0 0 48 48"><defs><linearGradient id="g-spark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fde68a"/><stop offset="1" stop-color="#f59e0b"/></linearGradient></defs>
    <path d="M24 3l4.6 12.4L41 20l-12.4 4.6L24 37l-4.6-12.4L7 20l12.4-4.6z" fill="url(#g-spark)"/>
    <path d="M36 32l1.8 5.2L43 39l-5.2 1.8L36 46l-1.8-5.2L29 39l5.2-1.8z" fill="#fbbf24" opacity=".9"/></svg>`,
  rocket: `<svg viewBox="0 0 48 48"><defs><linearGradient id="g-rocket" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#0ea5e9"/><stop offset="1" stop-color="#38bdf8"/></linearGradient></defs>
    <path d="M24 4c6 5 9 12 9 19l-4 7H19l-4-7c0-7 3-14 9-19z" fill="url(#g-rocket)"/>
    <circle cx="24" cy="18" r="4" fill="#e0f2fe"/>
    <path d="M15 24l-6 6 6-1.5M33 24l6 6-6-1.5" fill="#0284c7"/>
    <path d="M21 32h6l-3 11z" fill="#fb923c"/></svg>`,
  crown: `<svg viewBox="0 0 48 48"><defs><linearGradient id="g-crown" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fde68a"/><stop offset="1" stop-color="#d97706"/></linearGradient></defs>
    <path d="M6 17l7 8 11-13 11 13 7-8-4 20H10z" fill="url(#g-crown)"/>
    <circle cx="6" cy="15" r="2.6" fill="#fbbf24"/><circle cx="42" cy="15" r="2.6" fill="#fbbf24"/><circle cx="24" cy="9" r="2.8" fill="#fde68a"/>
    <rect x="12" y="30" width="24" height="3.4" rx="1.7" fill="#92400e" opacity=".45"/></svg>`,
  gem: `<svg viewBox="0 0 48 48"><defs><linearGradient id="g-gem" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c4b5fd"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs>
    <path d="M16 6h16l10 12-18 24L6 18z" fill="url(#g-gem)"/>
    <path d="M6 18h36M16 6l8 12 8-12M24 18v24" stroke="#ede9fe" stroke-width="1.8" opacity=".55" fill="none"/>
    <path d="M16 6 6 18l10-12z" fill="#a78bfa" opacity=".7"/></svg>`,
  fireworks: `<svg viewBox="0 0 48 48"><g stroke-linecap="round" stroke-width="2.8" fill="none">
    <g stroke="#34d399"><path d="M24 24 24 5M24 24 39 9M24 24 43 24M24 24 39 39M24 24 24 43M24 24 9 39M24 24 5 24M24 24 9 9"/></g></g>
    <circle cx="24" cy="24" r="4.4" fill="#a7f3d0"/>
    <circle cx="24" cy="5" r="2.4" fill="#34d399"/><circle cx="43" cy="24" r="2.4" fill="#34d399"/><circle cx="24" cy="43" r="2.4" fill="#34d399"/><circle cx="5" cy="24" r="2.4" fill="#34d399"/>
    <circle cx="39" cy="9" r="2" fill="#6ee7b7"/><circle cx="39" cy="39" r="2" fill="#6ee7b7"/><circle cx="9" cy="39" r="2" fill="#6ee7b7"/><circle cx="9" cy="9" r="2" fill="#6ee7b7"/></svg>`,
};

export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    const name = el.getAttribute('data-icon');
    if (icons[name] && !el.firstElementChild) el.innerHTML = icons[name];
  });
}

export function iconMarkup(name) {
  return icons[name] || '';
}
