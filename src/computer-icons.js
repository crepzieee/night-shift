// KeeperOS icon set: small original pixel-ish SVGs. No emoji, no external images.

const S = (body, vb = 32) =>
  `<svg viewBox="0 0 ${vb} ${vb}" width="100%" height="100%" aria-hidden="true" focusable="false" shape-rendering="geometricPrecision">${body}</svg>`;

export const ICONS = {
  lookout: S(`
    <circle cx="15" cy="16" r="12" fill="#2f6f8f" stroke="#0d1a24" stroke-width="2"/>
    <path d="M5 14c3-2 5 2 8 0s5 2 8 0 4 1 5 0" fill="none" stroke="#9fd6e8" stroke-width="1.6"/>
    <path d="M4.5 19c3-2 5 2 8 0s5 2 8 0 4 1 6 0" fill="none" stroke="#cfeaf2" stroke-width="1.6"/>
    <path d="M9 8c2 1 2 3 1 4" fill="none" stroke="#7fc2a0" stroke-width="2"/>
    <g transform="rotate(-35 20 22)">
      <rect x="12" y="19" width="16" height="6" rx="1" fill="#d6aa58" stroke="#0d1a24" stroke-width="1.6"/>
      <rect x="9" y="20" width="4" height="4" fill="#8a6a2f" stroke="#0d1a24" stroke-width="1.4"/>
      <rect x="27" y="18" width="3" height="8" fill="#f2d18a" stroke="#0d1a24" stroke-width="1.4"/>
    </g>`),
  notepad: S(`
    <path d="M7 3h14l5 5v21H7z" fill="#fbf4df" stroke="#0d1a24" stroke-width="2" stroke-linejoin="round"/>
    <path d="M21 3v5h5" fill="#e2d6b4" stroke="#0d1a24" stroke-width="2" stroke-linejoin="round"/>
    <path d="M10 13h12M10 17h12M10 21h9M10 25h6" stroke="#5a7d96" stroke-width="1.6"/>
    <path d="M24 30l2-6 6-12-3-1.5-6 12z" fill="#f0b050" stroke="#0d1a24" stroke-width="1.4" stroke-linejoin="round"/>`),
  paint: S(`
    <path d="M16 4C8 4 3 9 3 16c0 6 4 11 10 11 3 0 3-3 2-5s0-4 3-4h4c5 0 7-3 7-6 0-5-6-8-13-8z" fill="#ead9b4" stroke="#0d1a24" stroke-width="2"/>
    <circle cx="9" cy="14" r="2.4" fill="#d8553f"/><circle cx="13" cy="9" r="2.4" fill="#f2c14e"/>
    <circle cx="19" cy="8.5" r="2.4" fill="#3f9b6b"/><circle cx="24" cy="12" r="2.4" fill="#2f6f8f"/>
    <circle cx="9" cy="21" r="2.2" fill="#0d1a24"/>
    <path d="M30 18l-9 9" stroke="#8a5a2b" stroke-width="3" stroke-linecap="round"/>
    <path d="M21 27l-3 3 1-4z" fill="#d8553f" stroke="#0d1a24" stroke-width="1"/>`),
  sweeper: S(`
    <rect x="3" y="3" width="26" height="26" rx="2" fill="#2f6f8f" stroke="#0d1a24" stroke-width="2"/>
    <path d="M5 10c2-1.5 4 1.5 6 0s4 1.5 6 0 4 1.5 6 0 4 1 4 0M5 23c2-1.5 4 1.5 6 0s4 1.5 6 0" fill="none" stroke="#8fcbe0" stroke-width="1.4"/>
    <path d="M6 26l3-7 4-2 4 3 2 6z" fill="#6f6a62" stroke="#0d1a24" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M22 26V8" stroke="#0d1a24" stroke-width="2"/>
    <path d="M22 8l7 3-7 3z" fill="#d8553f" stroke="#0d1a24" stroke-width="1.4" stroke-linejoin="round"/>
    <ellipse cx="22" cy="26" rx="4" ry="2" fill="#f2efe6" stroke="#0d1a24" stroke-width="1.4"/>`),
  tape: S(`
    <rect x="2" y="7" width="28" height="19" rx="2" fill="#3a3f46" stroke="#0d1a24" stroke-width="2"/>
    <rect x="5" y="9.5" width="22" height="9" rx="1" fill="#f3e3b8"/>
    <path d="M6 12h20" stroke="#d8553f" stroke-width="1.4"/>
    <circle cx="11" cy="16" r="2.6" fill="#0d1a24" stroke="#f3e3b8" stroke-width="1"/>
    <circle cx="21" cy="16" r="2.6" fill="#0d1a24" stroke="#f3e3b8" stroke-width="1"/>
    <path d="M8 26l2-4h12l2 4" fill="#5b616a" stroke="#0d1a24" stroke-width="1.4"/>`),
  trash: S(`
    <path d="M8 10h16l-2 19H10z" fill="#c9ced2" stroke="#0d1a24" stroke-width="2" stroke-linejoin="round"/>
    <path d="M12 13l1 13M16 13v13M20 13l-1 13" stroke="#7e878e" stroke-width="1.6"/>
    <rect x="5" y="6" width="22" height="4" rx="1" fill="#e3e7ea" stroke="#0d1a24" stroke-width="2"/>
    <path d="M13 6V4h6v2" fill="none" stroke="#0d1a24" stroke-width="2"/>
    <path d="M21 3c3-2 6 0 5 3" fill="none" stroke="#fbf4df" stroke-width="2.4"/>`),
  settings: S(`
    <g stroke="#0d1a24" stroke-width="2" stroke-linecap="round">
      <path d="M16 2v28M2 16h28M6 6l20 20M26 6L6 26" stroke="#8a5a2b" stroke-width="3"/>
    </g>
    <circle cx="16" cy="16" r="9" fill="none" stroke="#0d1a24" stroke-width="5"/>
    <circle cx="16" cy="16" r="9" fill="none" stroke="#c08a48" stroke-width="3"/>
    <circle cx="16" cy="16" r="3.4" fill="#f2d18a" stroke="#0d1a24" stroke-width="1.6"/>
    <g fill="#c08a48" stroke="#0d1a24" stroke-width="1.4"><circle cx="16" cy="2.8" r="2"/><circle cx="16" cy="29.2" r="2"/><circle cx="2.8" cy="16" r="2"/><circle cx="29.2" cy="16" r="2"/>
    <circle cx="6.6" cy="6.6" r="2"/><circle cx="25.4" cy="25.4" r="2"/><circle cx="25.4" cy="6.6" r="2"/><circle cx="6.6" cy="25.4" r="2"/></g>`),
  about: S(`
    <rect x="4" y="4" width="24" height="18" rx="2" fill="#e8dcc0" stroke="#0d1a24" stroke-width="2"/>
    <rect x="7" y="7" width="18" height="12" fill="#1d3b53"/>
    <path d="M16 9l2 8h-4z" fill="#ffd9a0"/><path d="M18 11l6-2v3z" fill="#ffd9a0" opacity=".7"/>
    <path d="M10 22h12l2 6H8z" fill="#d4c6a6" stroke="#0d1a24" stroke-width="2" stroke-linejoin="round"/>`),
  file: S(`
    <path d="M8 3h12l5 5v21H8z" fill="#fbf4df" stroke="#0d1a24" stroke-width="2" stroke-linejoin="round"/>
    <path d="M20 3v5h5" fill="#e2d6b4" stroke="#0d1a24" stroke-width="2" stroke-linejoin="round"/>
    <path d="M11 14h11M11 18h11M11 22h7" stroke="#8b9aa5" stroke-width="1.6"/>`),
  lighthouse: S(`
    <path d="M16 3l3 3v2h-6V6z" fill="#d8553f" stroke="#0d1a24" stroke-width="1.6" stroke-linejoin="round"/>
    <rect x="13" y="8" width="6" height="4" fill="#ffd9a0" stroke="#0d1a24" stroke-width="1.6"/>
    <path d="M13 12h6l2 17H11z" fill="#f2efe6" stroke="#0d1a24" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M12.4 18h7.2l.5 4h-8.2z" fill="#d8553f"/>
    <path d="M19 9l11-3v8z" fill="#ffd9a0" opacity=".55"/>
    <path d="M5 29h22" stroke="#0d1a24" stroke-width="2"/>`),
};

export const GLYPH = {
  back: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  fwd: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  home: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2.5 8L8 3l5.5 5M4.5 7v6h7V7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  reload: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M13 8a5 5 0 1 1-1.6-3.7M13 2.5v3h-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  star: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  x: '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  min: '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 9h7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  max: '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><rect x="2.2" y="2.2" width="7.6" height="7.6" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  play: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4.5 2.5l9 5.5-9 5.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor"/></svg>',
  next: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2.5 3l6 5-6 5zM8.5 3l5 5-5 5z" fill="currentColor"/><path d="M14 3v10" stroke="currentColor" stroke-width="1.6"/></svg>',
  prev: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M13.5 3l-6 5 6 5zM7.5 3l-5 5 5 5z" fill="currentColor"/><path d="M2 3v10" stroke="currentColor" stroke-width="1.6"/></svg>',
  stop: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="3.5" y="3.5" width="9" height="9" fill="currentColor"/></svg>',
  flag: '<svg viewBox="0 0 20 20" width="100%" height="100%" aria-hidden="true"><path d="M8 17V3" stroke="#0d1a24" stroke-width="1.8"/><path d="M8 3l8 3.2L8 9.4z" fill="#d8553f" stroke="#0d1a24" stroke-width="1.2" stroke-linejoin="round"/><ellipse cx="8" cy="16.5" rx="4.4" ry="1.9" fill="#f2efe6" stroke="#0d1a24" stroke-width="1.2"/></svg>',
  rock: '<svg viewBox="0 0 20 20" width="100%" height="100%" aria-hidden="true"><path d="M3 16l2.5-6 4-3.5 4 2 3 3.5 1 4z" fill="#5f5a54" stroke="#0d1a24" stroke-width="1.4" stroke-linejoin="round"/><path d="M7 10l2.6-1.6 2 1.4" fill="none" stroke="#9a948a" stroke-width="1.2"/><path d="M2 16.5c2-1 4 1 6 0s4 1 6 0 3 1 4 0" fill="none" stroke="#bfe3ef" stroke-width="1.2"/></svg>',
};
