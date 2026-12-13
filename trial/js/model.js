'use strict';
/* Build the family-map model from a trial family file. Layout only. */
(function (root) {
  const RINGS = [];
  for (let g = 0; g < 16; g++) RINGS.push(g === 0 ? 0 : 190 + (g - 1) * 170);

  function list(v) { return Array.isArray(v) ? v : []; }
  function text(v) { return typeof v === 'string' ? v : (typeof v === 'number' ? String(v) : ''); }

  function yearFrom(event) {
    const direct = Number(event && event.year);
    if (Number.isFinite(direct) && direct >= 1500 && direct <= 2100) return Math.round(direct);
    const when = text(event && event.when);
    const found = when.match(/\b(?:1[5-9]\d{2}|20\d{2})\b/);
    return found ? Number(found[0]) : 0;
  }

  function sourcesMap(family) {
    const src = family && family.sources;
    if (Array.isArray(src)) {
      const out = {};
      src.forEach(function (item) {
        if (item && item.id) out[String(item.id)] = item;
      });
      return out;
    }
    if (src && typeof src === 'object') return src;
    return {};
  }

  function mediaSrc(src) {
    const s = text(src).trim();
    if (!s || s.indexOf('..') !== -1) return '';
    if (s.indexOf('media/') === 0) return '/api/media?f=' + encodeURIComponent(s);
    if (s.charAt(0) === '/') return s;
    return '';
  }

  function proj(geo, lon, lat) {
    const K = geo.w / (geo.lon1 - geo.lon0);
    const m = function (l) { return Math.log(Math.tan(Math.PI / 4 + l * Math.PI / 360)); };
    return [(lon - geo.lon0) * K, (m(geo.lat1) - m(lat)) * K * 180 / Math.PI];
  }

  function regionOf(place) {
    if (!place || !isFinite(place.lat) || !isFinite(place.lon)) return 'Elsewhere';
    const la = place.lat;
    const lo = place.lon;
    if (la >= 50 && la <= 59 && lo >= -11 && lo <= 2) return 'England & Ireland';
    if (la >= 45 && lo <= -52 && lo >= -141) return 'Québec & Canada';
    if (la >= 42.7 && la <= 45.3 && lo >= -72.6 && lo <= -70.6) return 'New Hampshire';
    if (la >= 41 && la < 42.9 && lo >= -73.8 && lo <= -69.7) return 'Mass., R.I. & Conn.';
    return 'Elsewhere';
  }

  function adaptFamily(family, geo) {
    const srcPeople = family && family.people && typeof family.people === 'object' && !Array.isArray(family.people) ? family.people : {};
    const ids = Object.keys(srcPeople);
    const P = {};
    ids.forEach(function (id) {
      const n = srcPeople[id] && typeof srcPeople[id] === 'object' ? srcPeople[id] : {};
      const teaser = n.teaser && typeof n.teaser === 'object' ? n.teaser : {};
      const photos = list(n.photos).map(function (ph) {
        if (!ph || typeof ph !== 'object') return null;
        const src = mediaSrc(ph.src);
        if (!src) return null;
        const creditBag = ph.credit && typeof ph.credit === 'object' ? ph.credit : {};
        const contributor = text(ph.contributor || ph.by || ph.photographer || ph.author || creditBag.contributor || creditBag.by || creditBag.name).trim();
        const credit = text(typeof ph.credit === 'string' ? ph.credit : (ph.credits || ph.attribution || creditBag.text || '')).trim();
        let source = '';
        if (typeof ph.source === 'string') source = ph.source.trim();
        else if (ph.source && typeof ph.source === 'object') source = text(ph.source.title || ph.source.name || ph.source.citation).trim();
        else source = text(creditBag.source).trim();
        const license = text(ph.license || ph.licence || ph.rights || creditBag.license).trim();
        return {
          src: src,
          caption: text(ph.caption).trim(),
          s: text(ph.s),
          contributor: contributor,
          credit: credit,
          source: source,
          license: license,
          portrait: ph.portrait === true || ph.is_portrait === true,
          doc: ph.doc === true || ph.is_document === true,
          headstone: ph.headstone === true || ph.is_headstone === true || ph.kind === 'headstone'
        };
      }).filter(Boolean);
      P[id] = {
        id: text(n.id) || id,
        name: text(n.name) || text(teaser.relation) || 'Family',
        short: text(n.short) || text(n.name) || text(teaser.relation) || 'Family',
        relation: text(n.relation) || text(teaser.relation) || '',
        line: text(n.line) || 'core',
        gen: null,
        years: text(n.years),
        bio: text(n.bio),
        props: list(n.props),
        military: text(n.military),
        facts: list(n.facts),
        leads: list(n.leads),
        stories: list(n.stories),
        fun: list(n.fun),
        superseded: list(n.superseded),
        photos: photos,
        living: n.living === true || n.is_living === true,
        parents: list(n.parents).filter(function (pid) { return !!srcPeople[pid]; }),
        siblings: list(n.siblings).filter(function (pid) { return !!srcPeople[pid]; }),
        children: list(n.children).filter(function (pid) { return !!srcPeople[pid]; }),
        kind: ''
      };
    });

    const metaIn = family && family.meta && typeof family.meta === 'object' ? family.meta : {};
    let focus = text(metaIn.proband_id);
    if (!P[focus]) focus = ids.filter(function (id) { return srcPeople[id] && (srcPeople[id].kind === 'self' || srcPeople[id].gen === 0); })[0] || ids[0] || '';
    if (!focus || !P[focus]) {
      return { meta: { title: 'Your family', focus: '', stats: { generations: 0, ancestors: 0, confirmed: 0, likely: 0, lead: 0, sources: 0, relatives: 0, events: 0, places: 0 }, rings: RINGS }, lines: [{ id: 'core', label: 'Family', color: '#c9a45c' }], people: {}, events: [], places: {}, journeys: [], landmarks: [], sources: {}, walls: { open: [], fell: [] }, rings: RINGS, numbers: null };
    }

    const dist = {};
    dist[focus] = 0;
    const queue = [focus];
    while (queue.length) {
      const id = queue.shift();
      P[id].parents.forEach(function (pid) {
        if (dist[pid] == null) { dist[pid] = dist[id] + 1; queue.push(pid); }
      });
    }
    Object.keys(dist).forEach(function (id) { P[id].gen = dist[id]; });

    const ancestor = {};
    (function mark(id, seen) {
      if (!P[id] || seen[id]) return;
      seen[id] = 1;
      ancestor[id] = 1;
      P[id].parents.forEach(function (pid) { mark(pid, seen); });
    })(focus, {});

    Object.keys(P).forEach(function (id) {
      if (id === focus) { P[id].kind = 'self'; return; }
      if (ancestor[id]) { P[id].kind = 'ancestor'; return; }
      const anchor = Object.keys(P).filter(function (oid) { return (ancestor[oid] || oid === focus) && P[oid].siblings.indexOf(id) !== -1; })[0];
      if (anchor) { P[id].kind = 'sibling'; P[id].anchor = anchor; P[id].gen = P[anchor].gen; return; }
      P[id].kind = 'child';
      const par = P[id].parents.map(function (pid) { return P[pid]; }).filter(function (p) { return p && p.gen != null; })[0];
      P[id].gen = par ? par.gen : 1;
    });

    function pathTo(id) {
      const chain = [];
      const seen = {};
      let cur = id;
      while (cur && P[cur] && !seen[cur]) {
        seen[cur] = 1;
        chain.push(cur);
        if (cur === focus) break;
        const next = P[cur].parents.slice().sort(function (a, b) { return (P[a].gen || 99) - (P[b].gen || 99); })[0];
        cur = next;
      }
      if (chain[chain.length - 1] !== focus) chain.push(focus);
      return chain.reverse();
    }
    Object.keys(P).forEach(function (id) {
      if (id === focus || ancestor[id]) P[id].path = pathTo(id);
    });

    function leavesUnder(id, seen) {
      if (!P[id] || seen[id]) return 0;
      seen[id] = 1;
      const pars = P[id].parents.filter(function (pid) { return P[pid] && !seen[pid]; });
      if (!pars.length) return 1;
      return pars.reduce(function (sum, pid) { return sum + leavesUnder(pid, seen); }, 0);
    }
    const FAN = 324;
    const CENTER = 270;
    P[focus].x = 0;
    P[focus].y = 0;
    P[focus].a = 0;
    const parents = P[focus].parents.filter(function (id) { return P[id]; });
    function place(id, a0, a1, seen) {
      const n = P[id];
      if (!n || seen[id]) return;
      seen[id] = 1;
      const mid = (a0 + a1) / 2;
      const R = RINGS[Math.min(n.gen || 1, RINGS.length - 1)];
      const rad = mid * Math.PI / 180;
      n.a0 = a0;
      n.a1 = a1;
      n.a = mid;
      n.x = Math.cos(rad) * R;
      n.y = Math.sin(rad) * R;
      const pars = n.parents.filter(function (pid) { return P[pid] && !seen[pid]; });
      if (!pars.length) return;
      const weights = pars.map(function (pid) { return Math.max(1, leavesUnder(pid, Object.assign({}, seen))); });
      const sum = weights.reduce(function (a, b) { return a + b; }, 0) || pars.length;
      let cursor = a0;
      pars.forEach(function (pid, i) {
        const w = (weights[i] / sum) * (a1 - a0);
        place(pid, cursor, cursor + w, seen);
        cursor += w;
      });
    }
    if (parents.length) {
      const weights = parents.map(function (id) { return Math.max(1, leavesUnder(id, {})); });
      const sum = weights.reduce(function (a, b) { return a + b; }, 0) || parents.length;
      let cursor = CENTER - FAN / 2;
      const seen = {};
      seen[focus] = 1;
      parents.forEach(function (id, i) {
        const w = (weights[i] / sum) * FAN;
        place(id, cursor, cursor + w, seen);
        cursor += w;
      });
    }

    Object.keys(P).forEach(function (id) {
      const n = P[id];
      if (n.kind !== 'sibling' || n.x != null) return;
      const a = P[n.anchor];
      if (!a || a.x == null) return;
      const sibs = a.siblings.filter(function (sid) { return P[sid]; });
      const i = Math.max(0, sibs.indexOf(id));
      const base = ((a.a != null ? a.a : 270) * Math.PI) / 180;
      const side = i % 2 === 0 ? 1 : -1;
      const ring = Math.floor(i / 2);
      const ang = base + side * (0.7 + ring * 0.2);
      const dist = 90 + ring * 80;
      n.x = a.x + Math.cos(ang) * dist;
      n.y = a.y + Math.sin(ang) * dist;
    });
    let extra = 0;
    Object.keys(P).forEach(function (id) {
      const n = P[id];
      if (n.x != null) return;
      const ang = ((100 + extra * 16) * Math.PI) / 180;
      n.x = Math.cos(ang) * (220 + (extra % 3) * 40);
      n.y = Math.sin(ang) * (220 + (extra % 3) * 40);
      extra += 1;
    });

    const places = {};
    const srcPlaces = family && family.places && typeof family.places === 'object' && !Array.isArray(family.places) ? family.places : {};
    Object.keys(srcPlaces).forEach(function (id) {
      const p = srcPlaces[id] && typeof srcPlaces[id] === 'object' ? srcPlaces[id] : {};
      const lat = Number(p.lat);
      const lon = Number(p.lon);
      if (!isFinite(lat) || !isFinite(lon) || !geo) return;
      const pt = proj(geo, lon, lat);
      places[id] = {
        id: id,
        name: text(p.name) || 'Place',
        lat: lat,
        lon: lon,
        x: Math.round(pt[0] * 10) / 10,
        y: Math.round(pt[1] * 10) / 10,
        kind: p.kind === 'region' ? 'region' : 'town',
        people: list(p.people).filter(function (pid) { return !!P[pid]; }),
        events: list(p.events).map(text).filter(Boolean)
      };
    });

    const events = list(family && family.events).filter(function (e) { return e && typeof e === 'object' && P[e.person]; }).map(function (e) {
      const year = yearFrom(e);
      return {
        id: text(e.id),
        person: e.person,
        type: text(e.type),
        year: year,
        when: text(e.when),
        text: text(e.text),
        place: places[e.place] ? e.place : '',
        c: text(e.c),
        s: text(e.s),
        line: text(e.line) || P[e.person].line,
        with: list(e.with).filter(function (pid) { return !!P[pid]; })
      };
    }).filter(function (e) { return e.year; });

    const journeys = list(family && family.journeys).map(function (j) {
      if (!j || typeof j !== 'object') return null;
      return {
        id: text(j.id),
        line: text(j.line) || 'core',
        title: text(j.title) || 'Route',
        who: list(j.who).filter(function (pid) { return !!P[pid]; }),
        stops: list(j.stops).filter(function (pid) { return places[pid] && places[pid].x != null; }),
        text: text(j.text)
      };
    }).filter(function (j) { return j && j.stops.length >= 2; });

    let lines = list(family && family.lines).filter(function (l) { return l && l.id; }).map(function (l) {
      return { id: text(l.id), label: text(l.label) || text(l.id), color: text(l.color) || '#c9a45c' };
    });
    if (!lines.length) lines = [{ id: 'core', label: 'Family', color: '#c9a45c' }];
    if (!lines.some(function (l) { return l.id === 'core'; })) lines.unshift({ id: 'core', label: 'Family', color: '#c9a45c' });

    const deadAnc = Object.values(P).filter(function (n) { return n.kind === 'ancestor' && !n.living; });
    const life = [];
    deadAnc.forEach(function (n) {
      const b = events.filter(function (e) { return e.person === n.id && e.type === 'birth'; })[0];
      const d = events.filter(function (e) { return e.person === n.id && e.type === 'death'; })[0];
      if (b && d && d.year > b.year && d.year - b.year < 120) life.push({ id: n.id, name: n.short, b: b.year, d: d.year, age: d.year - b.year, line: n.line });
    });
    const bornMap = {};
    deadAnc.forEach(function (n) {
      const b = events.filter(function (e) { return e.person === n.id && e.type === 'birth' && e.place; })[0];
      if (!b) return;
      const name = places[b.place] ? places[b.place].name : '';
      if (!name) return;
      bornMap[name] = (bornMap[name] || 0) + 1;
    });
    let born = Object.keys(bornMap).map(function (region) { return { region: region, n: bornMap[region] }; }).sort(function (a, b) { return b.n - a.n; });
    if (!born.length) born = [{ region: 'Not recorded yet', n: Math.max(1, deadAnc.length) }];
    const lineCounts = {};
    deadAnc.forEach(function (n) { lineCounts[n.line] = (lineCounts[n.line] || 0) + 1; });
    if (!Object.keys(lineCounts).length) lineCounts[P[focus].line || 'core'] = Math.max(1, Object.values(P).filter(function (n) { return n.kind === 'ancestor'; }).length);
    const conf = { CONFIRMED: 0, LIKELY: 0, LEAD: 0 };
    Object.values(P).forEach(function (n) { n.facts.forEach(function (f) { if (f && conf[f.c] != null) conf[f.c] += 1; }); });
    const maxGen = Object.values(P).reduce(function (m, n) { return Math.max(m, n.gen || 0); }, 0);
    const labels = ['', 'Parents', 'Grandparents', 'Great-grandparents', '2× great', '3× great', '4× great', '5× great', '6× great', '7× great', '8× great', '9× great', '10× great'];
    const genRows = [];
    for (let g = 1; g <= Math.max(1, Math.min(maxGen, 12)); g++) {
      const found = Object.values(P).filter(function (n) { return n.gen === g && (n.kind === 'ancestor' || n.kind === 'self'); }).length;
      genRows.push({ label: labels[g] || (g + ' back'), found: found, possible: Math.pow(2, g) });
    }
    const buckets = {};
    events.forEach(function (e) {
      if (!e.place || !places[e.place]) return;
      const start = Math.floor(e.year / 50) * 50;
      if (!buckets[start]) buckets[start] = {};
      const g = regionOf(places[e.place]);
      buckets[start][g] = (buckets[start][g] || 0) + 1;
    });
    let migration = Object.keys(buckets).map(Number).sort(function (a, b) { return a - b; }).map(function (start) { return { start: start, groups: buckets[start] }; });
    if (!migration.length) migration = [{ start: 1800, groups: { Elsewhere: 1 } }];
    const longest = life.slice().sort(function (a, b) { return b.age - a.age; })[0] || { age: 0, id: focus, name: P[focus].short };
    const avgAge = life.length ? Math.round(life.reduce(function (s, d) { return s + d.age; }, 0) / life.length) : 0;
    const sources = sourcesMap(family);
    const wallBag = family && family.walls && typeof family.walls === 'object' && !Array.isArray(family.walls) ? family.walls : {};
    const openWalls = list(wallBag.open || family.walls);
    const fellWalls = list(wallBag.fell);
    const confirmed = conf.CONFIRMED;
    const photos = Object.values(P).reduce(function (s, n) { return s + n.photos.length; }, 0);
    const completion = typeof family.completion_pct === 'number' ? family.completion_pct : null;
    const completionNote = text(family.completion_note).trim();
    const earliest = life.length ? Math.min.apply(null, life.map(function (d) { return d.b; })) : (events.length ? Math.min.apply(null, events.map(function (e) { return e.year; })) : '');

    return {
      meta: {
        title: text(metaIn.title) || 'Your family',
        updated: text(metaIn.updated),
        focus: focus,
        stats: {
          generations: Math.max(1, maxGen + 1),
          ancestors: Object.values(P).filter(function (n) { return n.kind === 'ancestor'; }).length,
          confirmed: confirmed,
          likely: conf.LIKELY,
          lead: conf.LEAD,
          sources: Object.keys(sources).length,
          relatives: Object.values(P).filter(function (n) { return n.kind === 'sibling' || n.kind === 'child'; }).length,
          events: events.length,
          places: Object.keys(places).length
        },
        rings: RINGS
      },
      lines: lines,
      people: P,
      events: events,
      places: places,
      journeys: journeys,
      landmarks: [],
      sources: sources,
      walls: {
        open: openWalls.filter(function (w) { return w && typeof w === 'object'; }),
        fell: fellWalls.filter(function (w) { return w && typeof w === 'object'; })
      },
      rings: RINGS,
      numbers: {
        gens: genRows,
        born: born,
        bornUnknown: deadAnc.filter(function (n) { return !events.some(function (e) { return e.person === n.id && e.type === 'birth' && e.place; }); }).length,
        life: life,
        lines: lineCounts,
        conf: conf,
        migration: migration,
        tiles: {
          ancestors: deadAnc.length,
          generations: Math.max(1, maxGen),
          earliest: earliest === '' ? '—' : earliest,
          avgAge: avgAge,
          lifeN: life.length,
          longest: { age: longest.age, id: longest.id, name: longest.name || '' },
          photos: photos,
          sources: Object.keys(sources).length
        },
        completion: completion == null ? null : {
          overall: completion,
          quality: completion,
          note: completionNote,
          formula: 'The completion percent published with this tree.',
          gens: genRows.map(function (g) { return { label: g.label, pct: g.possible ? Math.round(100 * Math.min(g.found, g.possible) / g.possible) : 0 }; })
        }
      }
    };
  }

  function pickThumb(photos) {
    const usable = list(photos).filter(function (p) {
      return p && p.src && !/not proven/i.test(text(p.caption));
    });
    return usable.find(function (p) { return p.portrait; }) || usable[0] || null;
  }

  root.adaptFamily = adaptFamily;
  root.pickThumb = pickThumb;
})(typeof window !== 'undefined' ? window : globalThis);
