'use strict';
/* Turn family JSON into display fields. Extra keys are ignored. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.TrialPresent = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const TAGS = { CONFIRMED: 1, LIKELY: 1, LEAD: 1, STORY: 1, SUPERSEDED: 1 };

  function list(v) {
    return Array.isArray(v) ? v : [];
  }

  function text(v) {
    if (typeof v === 'string') return v;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    return '';
  }

  function factView(f) {
    if (!f || typeof f !== 'object' || Array.isArray(f)) return null;
    const v = text(f.v != null ? f.v : f.value).trim();
    const t = text(f.t).trim();
    if (!v && !t) return null;
    const raw = text(f.c).trim().toUpperCase();
    return {
      t: t,
      v: v,
      c: TAGS[raw] ? raw : '',
      s: text(f.s),
      n: text(f.n)
    };
  }

  function metaView(family) {
    const meta = family && family.meta && typeof family.meta === 'object' && !Array.isArray(family.meta) ? family.meta : {};
    return { title: text(meta.title).trim(), subtitle: text(meta.subtitle).trim() };
  }

  function wallsOpen(family) {
    const walls = family && family.walls;
    if (Array.isArray(walls)) return walls.filter(function (w) { return w && typeof w === 'object'; });
    if (walls && typeof walls === 'object') return list(walls.open).filter(function (w) { return w && typeof w === 'object'; });
    return [];
  }

  return {
    list: list,
    text: text,
    factView: factView,
    metaView: metaView,
    wallsOpen: wallsOpen
  };
});
