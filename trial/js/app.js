'use strict';
/* Private trial client. Visual language matches prototype/landroche-map. */
(function () {
  const W = window.TrialWallet;
  const P = window.TrialPresent;
  const $ = function (s) { return document.querySelector(s); };
  const esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  };
  const SHARE_TEXT = "I'm in a private family-tree trial. I can't forward my link. Each person gets their own from Jeff. If you're a sibling or a spouse and want to add what you know, ask Jeff and he'll send you a link.";
  const TREE_CTA = 'Unlock your whole tree — $19 (proposed), includes 10 credits';
  const NS = 'http://www.w3.org/2000/svg';
  const S = {
    screen: 'boot',
    invite: null,
    family: null,
    example: false,
    entry: false,
    ledger: null,
    realLedger: null,
    view: 'people',
    profileId: '',
    busy: false,
    poll: 0,
    geo: null,
    cam: null,
    bookAsked: false,
    lb: []
  };

  function k(name) { return 'rootsTrial.v1.' + S.invite.id + '.' + name; }
  function readStore(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); }
    catch (err) { return null; }
  }
  function writeStore(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch (err) { /* private mode or a full disk */ }
  }
  function loadLedger() {
    const raw = readStore(W.storageKey(S.invite.id));
    if (!raw || typeof raw.balance !== 'number' || !Array.isArray(raw.entries)) {
      const fresh = W.emptyLedger(S.invite.id);
      writeStore(W.storageKey(S.invite.id), fresh);
      return fresh;
    }
    raw.unlocked_cards = raw.unlocked_cards || [];
    raw.unlocked_photos = raw.unlocked_photos || [];
    raw.research_rounds = raw.research_rounds || [];
    return raw;
  }
  function saveLedger() {
    if (!S.example) writeStore(W.storageKey(S.invite.id), S.ledger);
  }
  function loadSubmitted() { return S.invite && readStore(k('submitted')); }

  let toastTimer = 0;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 4600);
  }

  function setMode(mode) {
    S.screen = mode;
    document.documentElement.classList.toggle('flow', mode !== 'app');
    document.body.classList.toggle('flow', mode !== 'app');
    document.body.classList.toggle('app', mode === 'app');
    if (mode !== 'app') {
      $('#strip').hidden = true;
      $('#tabs').innerHTML = '';
      $('#bottombar').innerHTML = '';
      $('#stats').innerHTML = '';
      document.body.dataset.view = 'flow';
      closeProfile(true);
    }
  }

  async function api(path, opts) {
    const res = await fetch(path, Object.assign({ credentials: 'same-origin', headers: {} }, opts || {}));
    let data = null;
    try { data = await res.json(); } catch (err) { data = null; }
    return { res: res, data: data };
  }

  function people() {
    const bag = S.family && S.family.people;
    if (!bag || typeof bag !== 'object') return [];
    return Object.keys(bag).map(function (id) {
      const p = bag[id];
      if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
      if (!p.id) p.id = id;
      return p;
    }).filter(Boolean);
  }
  function person(id) {
    const bag = S.family && S.family.people;
    if (!bag || typeof bag !== 'object') return null;
    const p = bag[id];
    if (!p || typeof p !== 'object' || Array.isArray(p)) return null;
    if (!p.id) p.id = id;
    return p;
  }
  function label(v) { return P.text(v).trim(); }
  function isLiving(p) { return !!(p && (p.is_living === true || p.living === true)); }
  function teaserOf(p) {
    return p && p.teaser && typeof p.teaser === 'object' && !Array.isArray(p.teaser) ? p.teaser : null;
  }
  function teaserRelation(p) {
    const teaser = teaserOf(p);
    return label(teaser && teaser.relation) || label(p && p.relation) || 'Relative';
  }
  function teaserBlurb(p) {
    const teaser = teaserOf(p);
    return label(teaser && teaser.blurb);
  }
  function cardOpen(p) {
    if (!p) return false;
    if (S.entry) return true;
    return p.locked !== true;
  }
  function shownPhotos(p) {
    if (!cardOpen(p)) return [];
    return P.list(p.photos).filter(function (ph) { return ph && ph.src && (S.entry || ph.locked !== true); });
  }
  function photoCaption(p) {
    const n = shownPhotos(p).length;
    if (!n || !cardOpen(p)) return '';
    return n === 1 ? '1 photo' : n + ' photos';
  }
  function lineOf(id) {
    return P.list(S.family && S.family.lines).filter(function (l) { return l && l.id === id; })[0] || null;
  }
  function lineColor(id) {
    const line = lineOf(id);
    return (line && line.color) || '#c9a45c';
  }
  function hex(h) {
    const x = String(h || '#c9a45c').replace('#', '');
    return [0, 2, 4].map(function (i) { return parseInt(x.substr(i, 2), 16) || 0; });
  }
  function lum(h) {
    const f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const rgb = hex(h);
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  }
  function contrast(a, b) {
    const x = lum(a);
    const y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }
  function mix(a, b, t) {
    const A = hex(a);
    const B = hex(b);
    return '#' + A.map(function (v, i) {
      return Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0');
    }).join('');
  }
  function tone(c) {
    let cd = c;
    let cl = c;
    for (let t = 0; t <= 1 && contrast(cd, '#fbf6ea') < 4.7; t += 0.04) cd = mix(c, '#0c111b', t);
    for (let t = 0; t <= 1 && contrast(cl, '#222d40') < 4.8; t += 0.04) cl = mix(c, '#fbf6ea', t);
    return '--c:' + c + ';--cd:' + cd + ';--cl:' + cl;
  }
  function safeSrc(src) {
    if (typeof src !== 'string') return '';
    const s = src.trim();
    if (!s || s.indexOf('..') !== -1 || s.indexOf('\\') !== -1 || /\s/.test(s)) return '';
    if (s.indexOf('media/') === 0) return '/api/media?f=' + encodeURIComponent(s);
    if (s.indexOf('assets/') === 0) return s;
    if (/^https:\/\/[^\s"'<>]+$/.test(s)) return s;
    return '';
  }
  function initials(p) {
    const raw = (label(p.short) || label(p.name) || '?').replace(/\(.*?\)/g, ' ');
    const bits = raw.split(/\s+/).filter(Boolean);
    return ((bits[0] || '?')[0] + (bits.length > 1 ? bits[bits.length - 1][0] : '')).toUpperCase();
  }
  function sourceIds(s) { return String(s || '').match(/S\d+/g) || []; }
  function sourceTitle(id) {
    const bag = (S.family && S.family.sources) || {};
    const src = bag[id];
    return src ? (src.title || id) : '';
  }

  function renderLoading() {
    setMode('boot');
    $('#brandName').textContent = 'Roots';
    $('#brandSub').textContent = 'Private trial';
    $('#main').innerHTML = '<div class="gatecard"><h1>Opening your trial</h1><p class="lede">Checking the invite link.</p></div>';
  }
  function renderGate(bad) {
    setMode('gate');
    stopPoll();
    $('#brandName').textContent = 'Roots';
    $('#brandSub').textContent = 'Private trial';
    $('#main').innerHTML = '<div class="gatecard"><p class="freebanner">Private trial</p><h1>This link is invite-only</h1><p class="lede">' +
      (bad ? 'That invite link did not work. Ask Jeff to send it again.' : 'Ask Jeff for your link. It is a private address with a long code at the end.') +
      '</p></div>';
  }
  function renderNotReady() {
    setMode('gate');
    stopPoll();
    $('#brandName').textContent = 'Roots';
    $('#brandSub').textContent = 'Private trial';
    $('#main').innerHTML = '<div class="gatecard"><h1>This trial isn\'t ready yet.</h1><p class="lede">The host still needs its session secret. Ask Jeff to finish the setup, then open your link again.</p></div>';
  }

  function showWelcome() {
    setMode('welcome');
    stopPoll();
    $('#brandName').textContent = 'Roots';
    $('#brandSub').textContent = S.invite.label || 'Private trial';
    $('#main').innerHTML = '<div class="gatecard"><p class="freebanner">Trial: payment skipped</p><h1>A private look at your family</h1><p class="lede">This trial is just for your invite. Start with what you know: parents, grandparents, a story, a place. A researcher then builds a free peek, a few people and a map, usually within a day.</p><div class="rowbtns"><button class="ibtn" type="button" data-act="intake">Tell us about your family</button></div><p class="lede" style="margin-top:16px"><button class="secondary ibtn" type="button" data-act="already">I already sent this</button></p></div>';
  }

  function field(name, label, value, area) {
    const v = esc(value || '');
    if (area) return '<label class="fld"><span>' + label + '</span><textarea name="' + name + '" rows="4">' + v + '</textarea></label>';
    return '<label class="fld"><span>' + label + '</span><input name="' + name + '" type="text" value="' + v + '" autocomplete="off"></label>';
  }
  function personFields(prefix, legend, draft, yearLabel) {
    return '<p class="subhead">' + legend + '</p><div class="pair">' +
      field(prefix + '_name', 'Full name', draft[prefix + '_name']) +
      field(prefix + '_maiden', 'Maiden name', draft[prefix + '_maiden']) +
      field(prefix + '_' + (yearLabel === 'years' ? 'years' : 'year'), yearLabel === 'years' ? 'Approximate years' : 'Birth year', draft[prefix + '_' + (yearLabel === 'years' ? 'years' : 'year')]) +
      field(prefix + '_place', yearLabel === 'years' ? 'Place' : 'Birthplace', draft[prefix + '_place']) +
      '</div>';
  }
  function draftToFlat(d) {
    d = d || {};
    const flat = { name: d.name || '', email: d.email || '', side: d.side || '', great: d.great_grandparents || '', heritage: d.heritage || '', stories: d.stories || '', military: d.military_or_immigration || '', learn: d.want_to_learn || '', consent: d.consent === true };
    (d.parents || []).forEach(function (p) {
      const pre = p.role === 'parent_2' ? 'p2' : 'p1';
      flat[pre + '_name'] = p.name || '';
      flat[pre + '_year'] = p.birth_year || '';
      flat[pre + '_place'] = p.birthplace || '';
      flat[pre + '_maiden'] = p.maiden_name || '';
    });
    const map = { maternal_grandmother: 'mgm', maternal_grandfather: 'mgf', paternal_grandmother: 'pgm', paternal_grandfather: 'pgf' };
    (d.grandparents || []).forEach(function (p) {
      const pre = map[p.role];
      if (!pre) return;
      flat[pre + '_name'] = p.name || '';
      flat[pre + '_years'] = p.years || '';
      flat[pre + '_place'] = p.place || '';
      flat[pre + '_maiden'] = p.maiden_name || '';
    });
    return flat;
  }
  function showIntake() {
    setMode('intake');
    stopPoll();
    const saved = readStore(k('draft')) || (loadSubmitted() && loadSubmitted().payload) || {};
    const d = draftToFlat(saved.payload || saved);
    const side = function (value, label) {
      return '<label><input type="radio" name="side" value="' + value + '"' + (d.side === value ? ' checked' : '') + '> ' + label + '</label>';
    };
    $('#main').innerHTML = '<form class="sheet" id="intake" novalidate><p class="freebanner">Trial: payment skipped</p><h1>What you know</h1><p class="lede">Rough is enough. Leave a blank where you are not sure. This stays on your invite, not on a public page.</p>' +
      '<div id="formerr" class="formerr" hidden></div>' +
      field('name', 'Your name', d.name) +
      '<label class="fld"><span>Email, optional</span><input name="email" type="email" inputmode="email" autocomplete="email" value="' + esc(d.email) + '"></label>' +
      '<fieldset class="group"><legend class="groupleg">Which side should we start with?</legend><div class="choices">' +
      side('maternal', "Mother's side") + side('paternal', "Father's side") + side('either', 'Whichever you can') + side('unsure', 'Not sure') +
      '</div></fieldset>' +
      '<fieldset class="group"><legend class="groupleg">Your parents</legend>' +
      personFields('p1', 'Parent 1', d, 'year') + personFields('p2', 'Parent 2', d, 'year') + '</fieldset>' +
      '<fieldset class="group"><legend class="groupleg">Your grandparents</legend><p class="lede">All four, as far as you know. Approximate years are fine.</p>' +
      personFields('mgm', "Mother's mother", d, 'years') + personFields('mgf', "Mother's father", d, 'years') +
      personFields('pgm', "Father's mother", d, 'years') + personFields('pgf', "Father's father", d, 'years') + '</fieldset>' +
      '<fieldset class="group"><legend class="groupleg">Great-grandparents you know</legend>' +
      field('great', 'Names, years, places, maiden names', d.great, true) + '</fieldset>' +
      field('heritage', 'Family origin countries or heritage', d.heritage, true) +
      field('stories', 'Family stories and legends', d.stories, true) +
      field('military', 'Known military service or immigration', d.military, true) +
      field('learn', 'What you most want to learn', d.learn, true) +
      '<label class="consent"><input type="checkbox" name="consent"' + (d.consent ? ' checked' : '') + '><span>I\'m sharing info about my family for a private trial; living people stay private</span></label>' +
      '<button class="ibtn" type="submit">Send to your researcher</button></form>';
    const name = $('#intake').elements.name;
    if (name) name.focus();
  }

  function payloadFromForm(form) {
    const g = function (name) {
      const el = form.elements[name];
      return el && 'value' in el ? String(el.value || '').trim() : '';
    };
    const gp = function (role, pre) {
      return { role: role, name: g(pre + '_name'), years: g(pre + '_years'), place: g(pre + '_place'), maiden_name: g(pre + '_maiden') };
    };
    return {
      name: g('name'),
      email: g('email'),
      side: g('side'),
      parents: [
        { role: 'parent_1', name: g('p1_name'), birth_year: g('p1_year'), birthplace: g('p1_place'), maiden_name: g('p1_maiden') },
        { role: 'parent_2', name: g('p2_name'), birth_year: g('p2_year'), birthplace: g('p2_place'), maiden_name: g('p2_maiden') }
      ],
      grandparents: [
        gp('maternal_grandmother', 'mgm'),
        gp('maternal_grandfather', 'mgf'),
        gp('paternal_grandmother', 'pgm'),
        gp('paternal_grandfather', 'pgf')
      ],
      great_grandparents: g('great'),
      heritage: g('heritage'),
      stories: g('stories'),
      military_or_immigration: g('military'),
      want_to_learn: g('learn'),
      consent: !!(form.elements.consent && form.elements.consent.checked)
    };
  }
  function clientProblems(payload) {
    if (!payload.name) return 'Add your name.';
    if (!payload.side) return 'Choose which side to start with.';
    if (!payload.parents.some(function (p) { return p.name; })) return 'Add at least one parent\'s full name.';
    if (payload.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) return 'That email does not look right. You can leave it blank.';
    if (payload.consent !== true) return 'Tick the consent box to send this. Living people stay on this private trial.';
    return '';
  }

  function showStatus() {
    setMode('status');
    $('#brandName').textContent = 'Roots';
    $('#brandSub').textContent = S.invite.label || 'Private trial';
    $('#main').innerHTML = '<div class="gatecard"><p class="freebanner">Trial: payment skipped</p><h1>Your researcher is on it. Your free peek appears here, usually within a day.</h1><div class="rowbtns"><button class="ibtn" type="button" data-act="check">Check for your peek</button><button class="ibtn secondary" type="button" data-act="example">Look at an example peek</button></div><p class="lede" style="margin-top:14px"><button class="secondary ibtn" type="button" data-act="edit">Edit what you sent</button></p></div>';
    stopPoll();
    S.poll = setInterval(function () { refreshRealFamily(false); }, 45000);
  }

  function stopPoll() {
    if (S.poll) clearInterval(S.poll);
    S.poll = 0;
  }

  function hasPeople(family) {
    return !!(family && family.people && Object.keys(family.people).length);
  }

  async function refreshRealFamily(announce) {
    const out = await api('/api/family');
    if (!out.res.ok) {
      if (announce) toast((out.data && out.data.message) || 'Could not check yet.');
      return;
    }
    if (hasPeople(out.data.family)) {
      S.example = false;
      S.family = out.data.family;
      S.entry = out.data.entry_unlocked === true;
      S.ledger = S.realLedger || loadLedger();
      showApp();
      if (announce) toast('Your peek is here.');
      return;
    }
    if (announce) toast('Still in progress. Your free peek appears here, usually within a day.');
  }

  const ICONS = {
    people: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16 14c3 0 5 2 5 5"/></svg>',
    timeline: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h10M4 12h16M4 18h7"/></svg>',
    places: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
    walls: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/></svg>',
    ask: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 16.5 3 21l4.8-1.6A8.5 8.5 0 1 0 5 16.5z"/></svg>',
    more: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/></svg>'
  };

  function navItems() {
    const items = [['people', 'People']];
    if (S.entry) items.push(['timeline', 'Timeline'], ['places', 'Map'], ['walls', 'Walls']);
    items.push(['ask', 'Ask'], ['more', 'More']);
    return items;
  }

  function fillNav() {
    const tabs = navItems().map(function (item) {
      return '<a href="#/' + item[0] + '" data-v="' + item[0] + '"><span>' + ICONS[item[0]] + '</span>' + item[1] + '</a>';
    }).join('');
    $('#tabs').innerHTML = tabs;
    $('#bottombar').innerHTML = navItems().map(function (item) {
      return '<a href="#/' + item[0] + '" data-v="' + item[0] + '"><span>' + ICONS[item[0]] + '</span>' + item[1] + '</a>';
    }).join('');
  }

  function scoreBits() {
    const fam = S.family || {};
    const pct = fam.completion_pct;
    const finish = W.creditsToFinish(P.wallsOpen(fam));
    let score = '';
    if (typeof pct === 'number') {
      score = '<p class="scoreline"><b>' + esc(String(pct)) + '%</b> complete · ' + esc(String(finish)) + ' credits to finish</p>';
    }
    const nextText = P.text(fam.next_best_action).trim();
    const next = nextText ? '<p class="nextbest">' + esc(nextText) + '</p>' : '';
    const ex = S.example ? '<p class="exbanner">Example preview, not your family. <button type="button" class="textlink" data-act="leave-example">Back to your trial</button></p>' : '';
    return '<p class="freebanner">Trial: payment skipped</p>' + score + next + ex;
  }
  function syncStrip() {
    const strip = $('#strip');
    const h = !strip || strip.hidden ? 0 : strip.offsetHeight;
    document.body.style.setProperty('--stripH', h + 'px');
  }

  function showApp() {
    stopPoll();
    setMode('app');
    const meta = P.metaView(S.family);
    $('#brandName').textContent = meta.title || 'Your family';
    $('#brandSub').textContent = S.example ? 'Example preview' : (S.invite.label || 'Private trial');
    const pct = S.family.completion_pct;
    const bal = S.ledger.balance;
    const finish = W.creditsToFinish(P.wallsOpen(S.family));
    $('#stats').innerHTML = '<div class="stat"><b>' + esc(String(bal)) + '</b><span>credits</span></div>' +
      (typeof pct === 'number' ? '<div class="stat"><b>' + esc(String(pct)) + '%</b><span>complete</span></div><div class="stat"><b>' + esc(String(finish)) + '</b><span>to finish</span></div>' : '');
    const strip = $('#strip');
    strip.hidden = false;
    strip.innerHTML = scoreBits();
    syncStrip();
    fillNav();
    S.view = hashView();
    S.cam = null;
    $('#main').innerHTML = '<section class="view scroll" id="v-people"></section><section class="view scroll" id="v-timeline"></section><section class="view" id="v-places"><div class="vp" id="mapvp"><svg id="map" role="img" aria-label="Travel map"></svg></div><aside class="jlist" id="jlist"></aside><div class="placecard" id="placecard"></div><div class="zoom"><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">−</button><button type="button" data-z="fit" aria-label="Fit the routes">◎</button></div></section><section class="view scroll" id="v-walls"></section><section class="view scroll" id="v-ask"></section><section class="view scroll" id="v-more"></section>';
    renderPeople();
    renderTimeline();
    renderWalls();
    renderAsk();
    renderMore();
    showView(S.view, false);
    const raw = location.hash.replace(/^#\/?/, '');
    if (raw.indexOf('p/') === 0) openProfile(decodeURIComponent(raw.slice(2)), true);
  }

  function hashView() {
    const h = location.hash.replace(/^#\/?/, '').split(/[?#]/)[0];
    if (h.indexOf('p/') === 0) return 'people';
    const allowed = navItems().map(function (item) { return item[0]; });
    return allowed.indexOf(h) === -1 ? 'people' : h;
  }
  function showView(name, writeHash) {
    const allowed = navItems().map(function (item) { return item[0]; });
    const view = allowed.indexOf(name) === -1 ? 'people' : name;
    S.view = view;
    document.body.dataset.view = view;
    document.querySelectorAll('.view').forEach(function (el) { el.classList.toggle('on', el.id === 'v-' + view); });
    document.querySelectorAll('[data-v]').forEach(function (el) { el.classList.toggle('on', el.dataset.v === view); });
    if (writeHash !== false && location.hash !== '#/' + view && location.hash.indexOf('#/p/') !== 0) {
      history.replaceState(null, '', '#/' + view);
    }
    if (view === 'places') requestAnimationFrame(drawMap);
  }

  function renderPeople() {
    const host = $('#v-people');
    if (!host) return;
    const lines = P.list(S.family.lines).slice();
    const seen = {};
    lines.forEach(function (l) { seen[l.id] = 1; });
    people().forEach(function (p) { if (p.line && !seen[p.line]) { seen[p.line] = 1; lines.push({ id: p.line, label: p.line, color: '#c9a45c' }); } });
    const meta = P.metaView(S.family);
    let html = '<div class="wrap"><h1 class="vh">' + esc(meta.title || 'Your people') + '</h1><p class="vsub">' + esc(meta.subtitle || (S.entry ? 'Every card and photo found so far.' : 'Locked cards stay a teaser until you unlock the whole tree.')) + '</p><input class="search" id="psearch" placeholder="Search a name or a relationship" aria-label="Search people">';
    lines.forEach(function (line) {
      const group = people().filter(function (p) { return p.line === line.id; }).sort(function (a, b) { return (a.gen || 0) - (b.gen || 0); });
      if (!group.length) return;
      html += '<div class="lineblock" style="' + tone(line.color || '#c9a45c') + '"><h2><i></i>' + esc(line.label || line.id) + '</h2><div class="pgrid">' + group.map(cardHTML).join('') + '</div>' + researchButton(line.id) + '</div>';
    });
    const walls = P.wallsOpen(S.family);
    if (walls.length) {
      html += '<div class="wallnote"><h2 class="vh" style="font-size:32px">Still open</h2><div class="wgrid">' + walls.map(function (w) {
        return '<div class="wcard open"><h3>' + esc(w.title || 'Open question') + '</h3><p>' + esc(w.detail || '') + '</p>' + researchButton(w.id || w.line) + '</div>';
      }).join('') + '</div></div>';
    }
    host.innerHTML = html + '</div>';
    const search = $('#psearch');
    if (search) search.addEventListener('input', function () {
      const q = search.value.toLowerCase();
      host.querySelectorAll('.pcard').forEach(function (card) {
        const p = person(card.dataset.go);
        const hay = (p && (cardOpen(p) ? (label(p.name) + ' ' + label(p.relation)) : teaserRelation(p)) || '').toLowerCase();
        card.style.display = !q || hay.indexOf(q) !== -1 ? '' : 'none';
      });
    });
  }
  function researchButton(lineId) {
    if (S.ledger.research_rounds.indexOf(lineId) !== -1) {
      return '<p class="asked">Requested, your researcher will add it</p>';
    }
    const cost = W.COSTS.research_round;
    const short = S.ledger.balance < cost;
    return '<div class="line-actions"><button type="button" data-act="research" data-line="' + esc(lineId) + '"' + (short ? ' disabled' : '') + '>Research this branch — ' + cost + ' credits</button></div>';
  }
  function cardHTML(p) {
    const open = cardOpen(p);
    const style = tone(lineColor(p.line));
    if (!open) {
      return '<article class="pcard locked" data-go="' + esc(p.id) + '" style="' + style + '"><div class="ph mono" aria-hidden="true"></div><span class="tag">Locked</span><div class="meta"><h3>' + esc(teaserRelation(p)) + '</h3><p>' + esc(teaserBlurb(p)) + '</p></div><button class="creditbtn treecta" type="button" data-act="entry">' + esc(TREE_CTA) + '</button></article>';
    }
    const ph = shownPhotos(p)[0];
    const src = ph ? safeSrc(ph.src) : '';
    const photo = src ? '<div class="ph" style="background-image:url(\'' + esc(src) + '\')"></div>' : '<div class="ph mono">' + esc(initials(p)) + '</div>';
    const badge = isLiving(p) ? '<span class="living-badge"><i></i>Living</span>' : '';
    const bits = [];
    const years = label(p.years);
    if (!isLiving(p) && years) bits.push(years);
    const cap = photoCaption(p);
    if (cap) bits.push(cap);
    return '<article class="pcard" data-go="' + esc(p.id) + '" style="' + style + '">' + photo + badge + '<span class="tag">' + esc(label(p.relation)) + '</span><div class="meta"><h3>' + esc(label(p.short) || label(p.name)) + '</h3><p>' + esc(bits.join(' · ')) + '</p></div></article>';
  }

  function factHTML(f, label) {
    const view = P.factView(f);
    if (!view) return '';
    const c = label || view.c;
    return '<div class="fact"><span class="badge b-' + esc(c) + '">' + esc(c === 'STORY' ? 'FAMILY STORY' : c) + '</span><b>' + esc(view.t) + '</b>: ' + esc(view.v) + ((view.s || view.n) ? '<span class="n">' + esc(view.s) + (view.n ? (view.s ? ' · ' : '') + esc(view.n) : '') + '</span>' : '') + '</div>';
  }
  function openProfile(id, silent) {
    const p = person(id);
    if (!p) return;
    S.profileId = id;
    $('#pscroll').innerHTML = profileHTML(p);
    $('#pscroll').scrollTop = 0;
    const pr = $('#profile');
    pr.classList.add('open');
    pr.setAttribute('aria-hidden', 'false');
    if (!silent && location.hash !== '#/p/' + encodeURIComponent(id)) history.pushState(null, '', '#/p/' + encodeURIComponent(id));
  }
  function closeProfile(silent) {
    const pr = $('#profile');
    if (!pr.classList.contains('open')) return;
    pr.classList.remove('open');
    pr.setAttribute('aria-hidden', 'true');
    S.profileId = '';
    if (!silent && location.hash.indexOf('#/p/') === 0) history.pushState(null, '', '#/' + (S.view || 'people'));
  }
  function profileHTML(p) {
    if (!cardOpen(p)) {
      return '<div class="psec" style="padding-top:48px"><span class="tag">Locked</span><h1 style="font-family:var(--disp);font-size:36px;margin:12px 0">' + esc(teaserRelation(p)) + '</h1><p class="lede">' + esc(teaserBlurb(p)) + '</p>' +
        '<button class="creditbtn treecta" type="button" data-act="entry">' + esc(TREE_CTA) + '</button>' +
        '<p class="note">One unlock opens every card and photo found so far. The price is proposed. This trial skips payment.</p></div>';
    }
    const photos = shownPhotos(p);
    const hero = photos[0];
    const src = hero ? safeSrc(hero.src) : '';
    let html = '<div style="' + tone(lineColor(p.line)) + '">';
    if (src) {
      html += '<div class="hero" data-pi="0"><div class="bk" style="background-image:url(\'' + esc(src) + '\')"></div><img alt="' + esc(hero.caption || p.name) + '" src="' + esc(src) + '"><div class="grad"></div>' +
        (shownPhotos(p).length > 1 ? '<span class="count">' + esc(photoCaption(p)) + '</span>' : '') + '</div>';
    } else {
      html += '<div class="hero nophoto"><div class="bigmono">' + esc(initials(p)) + '</div><div class="grad"></div></div>';
    }
    const years = label(p.years);
    html += '<div class="ptitle">' + (isLiving(p) ? '<span class="living-badge"><i></i>Living</span> ' : '') +
      '<span class="ptag">' + esc(label(p.relation)) + '</span><h1>' + esc(label(p.name)) + '</h1>' +
      (years ? '<div class="yrs">' + esc(years) + '</div>' : '') + '</div><div class="psec">';
    const rel = []
      .concat(P.list(p.parents), P.list(p.siblings), P.list(p.children))
      .filter(function (id, i, arr) { return typeof id === 'string' && person(id) && arr.indexOf(id) === i; });
    if (rel.length) {
      html += '<div class="minitree"><div class="mtlab">Family on this peek</div><div class="mtrow">' + rel.map(function (id) {
        const other = person(id);
        const labelText = cardOpen(other) ? (label(other.short) || label(other.name)) : teaserRelation(other);
        return '<button type="button" class="mt" data-go="' + esc(id) + '"><span>' + esc(labelText) + '</span></button>';
      }).join('') + '</div></div>';
    }
    const props = P.list(p.props);
    if (props.length) {
      html += '<div class="tiles">' + props.map(function (pair) {
        const label = Array.isArray(pair) ? pair[0] : (pair && pair.t);
        const value = Array.isArray(pair) ? pair[1] : (pair && (pair.v != null ? pair.v : pair.value));
        if (label == null && value == null) return '';
        return '<div class="tile"><span>' + esc(label) + '</span><b>' + esc(value) + '</b></div>';
      }).join('') + '</div>';
    }
    if (typeof p.bio === 'string' && p.bio.trim()) html += '<div class="ph">Life story</div><div class="story"><p>' + esc(p.bio).replace(/\n+/g, '</p><p>') + '</p></div>';
    if (typeof p.military === 'string' && p.military.trim()) html += '<div class="ph">Military service</div><div class="story"><p>' + esc(p.military) + '</p></div>';
    const fun = P.list(p.fun).map(P.factView).filter(Boolean);
    if (fun.length) {
      html += '<div class="ph">Did you know?</div><div class="dyk">' + fun.map(function (f, i) {
        return '<div class="dykc"><i>' + (i + 1) + '</i><p>' + esc(f.v) + '</p>' + (f.c ? '<span class="badge b-' + esc(f.c) + '">' + esc(f.c) + '</span>' : '') + '</div>';
      }).join('') + '</div>';
    }
    const factRows = P.list(p.facts).map(P.factView).filter(Boolean);
    const facts = factRows.filter(function (f) { return f.c !== 'LEAD'; });
    const leads = P.list(p.leads).map(P.factView).filter(Boolean).concat(factRows.filter(function (f) { return f.c === 'LEAD'; }));
    if (facts.length) html += '<div class="ph">Facts &amp; confidence</div>' + facts.map(function (f) { return factHTML(f); }).join('');
    const stories = P.list(p.stories);
    if (stories.length) html += '<div class="ph">Family stories</div><div class="note">Told in the family. Not proven by a record yet.</div>' + stories.map(function (f) { return factHTML(f, 'STORY'); }).join('');
    if (leads.length) html += '<div class="ph">Leads, not yet proven</div>' + leads.map(function (f) { return factHTML(f, 'LEAD'); }).join('');
    if (photos.length) {
      html += '<div class="ph">Photos</div><p class="lede">' + esc(photoCaption(p)) + '</p><div class="gal">' + photos.map(function (ph, i) {
        const u = safeSrc(ph.src);
        return '<figure data-pi="' + i + '"><img alt="' + esc(ph.caption || '') + '" src="' + esc(u) + '"><figcaption>' + esc(ph.caption || '') + '</figcaption></figure>';
      }).join('') + '</div>';
    }
    const ids = [];
    facts.concat(leads, P.list(p.stories), photos).forEach(function (item) {
      sourceIds(item && item.s).forEach(function (id) { if (ids.indexOf(id) === -1) ids.push(id); });
    });
    if (ids.length) {
      html += '<div class="ph">Sources</div><ol class="srcs">' + ids.map(function (id) {
        return '<li><b>' + esc(id) + '</b> ' + esc(sourceTitle(id) || id) + '</li>';
      }).join('') + '</ol>';
    }
    return html + '</div></div>';
  }

  function renderTimeline() {
    const host = $('#v-timeline');
    if (!host) return;
    const events = P.list(S.family && S.family.events).filter(function (ev) { return ev && typeof ev === 'object'; }).slice().sort(function (a, b) {
      return (Number(a.year) || 0) - (Number(b.year) || 0);
    });
    let html = '<div class="wrap"><h1 class="vh">Timeline</h1><p class="vsub">Births, deaths, and the moves in the family file. Tap a row to open that person.</p>';
    if (!events.length) html += '<p class="lede">No events are in the file yet.</p>';
    events.forEach(function (ev) {
      const who = person(ev.person);
      const name = who && cardOpen(who) ? (label(who.short) || label(who.name)) : '';
      html += '<button type="button" class="vrow" data-go="' + esc(ev.person || '') + '"><b>' + esc(String(ev.year || '')) + '</b><span>' + esc(name) + (ev.type ? ' · ' + esc(P.text(ev.type)) : '') + '</span><p>' + esc(P.text(ev.text)) + '</p></button>';
    });
    host.innerHTML = html + '</div>';
  }
  function renderWalls() {
    const host = $('#v-walls');
    if (!host) return;
    const open = P.wallsOpen(S.family);
    const fellBag = S.family && S.family.walls && typeof S.family.walls === 'object' && !Array.isArray(S.family.walls) ? S.family.walls.fell : [];
    const fell = P.list(fellBag);
    let html = '<div class="wrap"><h1 class="vh">Brick walls</h1><p class="vsub">A brick wall is a spot where the records run out, for now.</p><div class="wgrid">' + open.map(function (w) {
      return '<div class="wcard open"><h3>' + esc(w.title || 'Open question') + '</h3><p>' + esc(w.detail || '') + '</p>' + researchButton(w.id || w.line) + '</div>';
    }).join('') + '</div>';
    if (fell.length) {
      html += '<h1 class="vh" style="font-size:32px;margin-top:36px">Walls that fell</h1><div class="wgrid">' + fell.map(function (w) {
        return '<div class="wcard fell"><h3>' + esc(w.title || '') + '</h3><p>' + esc(w.detail || '') + '</p></div>';
      }).join('') + '</div>';
    }
    host.innerHTML = html + '</div>';
  }
  function renderAsk() {
    const host = $('#v-ask');
    if (!host) return;
    const qa = P.list(S.family && S.family.qa).filter(function (item) { return item && typeof item === 'object'; });
    const mine = S.example ? (S.localQuestions || []) : (readStore(k('questions')) || []);
    let html = '<div class="wrap qa"><h1 class="vh">Ask your researcher</h1><p class="vsub">Questions land with the person building your tree. Answers show up here when the family file is updated.</p><form id="askform"><label class="fld"><span>Your question</span><textarea name="text" rows="4" maxlength="4000" required></textarea></label><button class="ibtn" type="submit">Send question</button></form>';
    if (qa.length) {
      html += '<h2 class="vh" style="font-size:28px;margin-top:28px">Answers</h2>' + qa.map(function (item) {
        return '<article><h3>' + esc(item.question || '') + '</h3><p>' + (item.answer ? esc(item.answer) : 'Waiting on your researcher.') + '</p></article>';
      }).join('');
    }
    if (mine.length) {
      html += '<h2 class="vh" style="font-size:28px;margin-top:28px">You asked</h2>' + mine.map(function (item) {
        return '<article><h3>' + esc(item.text) + '</h3><p>Received' + (item.at ? ' · ' + esc(item.at.slice(0, 10)) : '') + '</p></article>';
      }).join('');
    }
    host.innerHTML = html + '</div>';
  }

  function renderMore() {
    const host = $('#v-more');
    if (!host) return;
    const uploads = S.example ? (S.localUploads || []) : (readStore(k('uploads')) || []);
    const bookOn = W.bookAvailable(S.family && S.family.completion_pct);
    const asked = S.example ? S.bookAsked : !!readStore(k('book'));
    const entries = (S.ledger.entries || []).slice().reverse();
    host.innerHTML = '<div class="wrap"><h1 class="vh">Your trial</h1><p class="vsub">' + esc(S.invite.label || '') + (S.example ? ' · example preview' : '') + '. Credits stay on this phone.</p>' +
      '<section class="panel"><h2>' + esc(String(S.ledger.balance)) + ' credits</h2><p class="freebanner">Trial: payment skipped</p><ul class="ledger">' + entries.map(function (entry) {
        const sign = entry.delta > 0 ? '+' : '';
        return '<li><span>' + esc(reasonText(entry)) + '<br><small style="color:var(--mut)">' + esc(when(entry.at)) + '</small></span><b class="' + (entry.delta < 0 ? 'neg' : 'pos') + '">' + sign + esc(String(entry.delta)) + '</b></li>';
      }).join('') + '</ul></section>' +
      '<section class="panel"><h2>Add a photo or document</h2><p class="lede">One file at a time, up to 4 MB. Photos are reduced so they can be sent. Your researcher receives the file and the caption.</p><form id="upform"><label class="fld"><span>File</span><input name="file" type="file" accept="image/*,.pdf,.png,.jpg,.jpeg,.webp,.gif" required></label><label class="fld"><span>Caption</span><input name="caption" type="text" maxlength="1000" placeholder="Who, when, or what this is" required></label><button class="ibtn" type="submit">Send file</button></form>' +
      (uploads.length ? '<div class="qa" style="margin-top:12px">' + uploads.map(function (u) {
        return '<article><h3>' + esc(u.filename) + '</h3><p>' + esc(u.caption || '') + ' · Received</p></article>';
      }).join('') + '</div>' : '') + '</section>' +
      '<section class="panel"><h2>Share with a sibling or spouse</h2><p class="lede">The trial does not send invites. Jeff sends each person a link.</p><button class="ibtn" type="button" data-act="share">Share with a sibling or spouse</button><div id="sharebox" hidden class="sharebox" style="margin-top:12px"><textarea readonly>' + esc(SHARE_TEXT) + '</textarea><button class="ibtn secondary" type="button" data-act="copy" style="margin-top:8px">Copy text</button></div></section>' +
      (bookOn
        ? '<section class="bookcard"><h2>Heirloom book</h2><p class="price">$129 proposed, trial: request a proof</p><p class="lede">Printed from the tree as it stands. This trial requests a proof. It does not take payment.</p>' +
          (asked ? '<p class="asked">Requested. Your researcher has the proof request.</p>' : '<button class="ibtn" type="button" data-act="book">Request a proof</button>') + '</section>'
        : '<section class="bookcard locked"><h2>Heirloom book</h2><p class="price">unlocks at 80%</p><p class="lede">The book card opens when the tree reaches 80% complete.</p></section>') +
      '</div>';
  }
  function reasonText(entry) {
    if (entry.reason === 'trial_grant') return 'Trial credits';
    if (entry.reason === 'research_round') return 'Research round';
    return entry.reason || 'Credit';
  }
  function when(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso || '';
    return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  function svgEl(name, attrs, parent) {
    const node = document.createElementNS(NS, name);
    Object.keys(attrs || {}).forEach(function (key) {
      if (attrs[key] != null) node.setAttribute(key, String(attrs[key]));
    });
    if (parent) parent.appendChild(node);
    return node;
  }
  function proj(lon, lat) {
    const geo = S.geo;
    const K = geo.w / (geo.lon1 - geo.lon0);
    const m = function (l) { return Math.log(Math.tan(Math.PI / 4 + l * Math.PI / 360)); };
    return [(lon - geo.lon0) * K, (m(geo.lat1) - m(lat)) * K * 180 / Math.PI];
  }
  function placePoint(id) {
    const p = S.family.places && S.family.places[id];
    if (!p || typeof p.lat !== 'number' || typeof p.lon !== 'number') return null;
    const xy = proj(p.lon, p.lat);
    return { id: id, place: p, x: xy[0], y: xy[1] };
  }
  function visiblePeople() { return people().filter(cardOpen); }
  async function drawMap() {
    if (S.view !== 'places' || !S.family) return;
    if (!S.geo) {
      if (!drawMap.promise) {
        drawMap.promise = fetch('data/geo.json').then(function (res) { return res.json(); });
      }
      S.geo = await drawMap.promise;
    }
    if (S.view !== 'places') return;
    const vp = $('#mapvp');
    const svg = $('#map');
    if (!vp || !svg) return;
    const stops = [];
    visiblePeople().forEach(function (p) {
      if (p.place) stops.push(p.place);
      ((S.family.places && Object.keys(S.family.places)) || []).forEach(function (pid) {
        const pl = S.family.places[pid];
        if (pl && P.list(pl.people).indexOf(p.id) !== -1) stops.push(pid);
      });
    });
    if (!S.cam) S.cam = fitBox(homeStops(stops));
    paintMap(svg);
    paintJourneys();
    if (!vp.dataset.bound) {
      vp.dataset.bound = '1';
      bindMap(vp, svg);
    }
  }
  function homeStops(ids) {
    const pts = [];
    const seen = {};
    ids.forEach(function (id) {
      if (seen[id]) return;
      seen[id] = 1;
      const pt = placePoint(id);
      if (pt) pts.push(pt);
    });
    if (pts.length < 2) return pts.map(function (p) { return p.id; });
    const lons = pts.map(function (p) { return p.place.lon; }).sort(function (a, b) { return a - b; });
    const lats = pts.map(function (p) { return p.place.lat; }).sort(function (a, b) { return a - b; });
    if ((lons[lons.length - 1] - lons[0]) < 22 && (lats[lats.length - 1] - lats[0]) < 16) {
      return pts.map(function (p) { return p.id; });
    }
    const medLon = lons[Math.floor(lons.length / 2)];
    const medLat = lats[Math.floor(lats.length / 2)];
    const near = pts.filter(function (p) {
      return Math.abs(p.place.lon - medLon) <= 8 && Math.abs(p.place.lat - medLat) <= 6;
    });
    return (near.length ? near : pts).map(function (p) { return p.id; });
  }
  function viewFrac() {
    const vp = $('#mapvp');
    const vh = vp && vp.clientHeight ? vp.clientHeight : window.innerHeight;
    const vw = vp && vp.clientWidth ? vp.clientWidth : window.innerWidth;
    const strip = $('#strip');
    const topCover = 64 + (strip && !strip.hidden ? strip.offsetHeight : 0);
    const t = Math.min(0.46, (topCover + 28) / Math.max(vh, 1));
    if (vw <= 860) return { l: 0.12, r: 0.88, t: t, b: Math.min(0.58, Math.max(t + 0.22, 0.5)) };
    const right = Math.max(0.42, (vw - 520) / vw);
    return { l: 0.08, r: right, t: Math.max(0.12, t), b: 0.9 };
  }
  function fitBox(ids) {
    const pts = [];
    ids.forEach(function (id) {
      const pt = placePoint(id);
      if (pt) pts.push(pt);
    });
    if (!pts.length) return { x: 0, y: 0, w: S.geo.w, h: S.geo.h };
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    pts.forEach(function (p) {
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
      y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    });
    x1 += Math.max(90, (x1 - x0) * 0.28);
    const pad = Math.max(80, (x1 - x0) * 0.45, (y1 - y0) * 0.45);
    const cw = Math.max(120, x1 - x0 + pad * 2);
    const ch = Math.max(120, y1 - y0 + pad * 2);
    const frac = viewFrac();
    const vp = $('#mapvp');
    const aspect = vp && vp.clientWidth && vp.clientHeight ? vp.clientWidth / vp.clientHeight : 1.5;
    let w = cw / Math.max(0.2, frac.r - frac.l);
    let h = ch / Math.max(0.2, frac.b - frac.t);
    if (w / h < aspect) w = h * aspect;
    else h = w / aspect;
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    return {
      x: cx - ((frac.l + frac.r) / 2) * w,
      y: cy - ((frac.t + frac.b) / 2) * h,
      w: w,
      h: h
    };
  }
  function paintMap(svg) {
    const cam = S.cam;
    svg.setAttribute('viewBox', [cam.x, cam.y, cam.w, cam.h].join(' '));
    svg.innerHTML = '';
    svgEl('path', { class: 'land', d: S.geo.land }, svg);
    if (S.geo.lakes) svgEl('path', { class: 'lake', d: S.geo.lakes }, svg);
    if (S.geo.borders) svgEl('path', { class: 'border', d: S.geo.borders, 'stroke-width': (cam.w / 280).toFixed(2) }, svg);
    const journeys = P.list(S.family.journeys);
    journeys.forEach(function (j) {
      if (!j || typeof j !== 'object') return;
      const on = journeyOn(j);
      const color = lineColor(j.line);
      const stops = P.list(j.stops);
      for (let i = 0; i < stops.length - 1; i++) {
        const a = placePoint(stops[i]);
        const b = placePoint(stops[i + 1]);
        if (!a || !b) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const mx = (a.x + b.x) / 2 - dy * 0.18, my = (a.y + b.y) / 2 + dx * 0.18;
        svgEl('path', {
          d: 'M' + a.x + ',' + a.y + ' Q' + mx + ',' + my + ' ' + b.x + ',' + b.y,
          fill: 'none', stroke: color, 'stroke-width': (cam.w / 180).toFixed(2),
          'stroke-opacity': on ? '0.95' : '0.28', 'stroke-linecap': 'round',
          'stroke-dasharray': (cam.w / 80).toFixed(1) + ' ' + (cam.w / 100).toFixed(1)
        }, svg);
      }
    });
    const seenPlaces = {};
    visiblePeople().forEach(function (p) {
      Object.keys(S.family.places || {}).forEach(function (pid) {
        const pl = S.family.places[pid];
        if (pl && P.list(pl.people).indexOf(p.id) !== -1) seenPlaces[pid] = pl;
      });
    });
    const placedLabels = [];
    const labelJobs = [];
    Object.keys(seenPlaces).forEach(function (pid) {
      const pt = placePoint(pid);
      if (!pt) return;
      const r = Math.max(cam.w / 110, 4);
      const g = svgEl('g', { 'data-pl': pid, class: 'pm' }, svg);
      svgEl('circle', { cx: pt.x, cy: pt.y, r: r * 2.4, fill: 'transparent' }, g);
      svgEl('circle', { cx: pt.x, cy: pt.y, r: r, class: 'dot', fill: '#c9a45c', stroke: '#fbf6ea', 'stroke-width': (r / 5).toFixed(2) }, g);
      let lx = pt.x + r * 1.8;
      let ly = pt.y + r * 0.35;
      placedLabels.forEach(function (prev) {
        if (Math.abs(prev.x - lx) < cam.w / 4.5 && Math.abs(prev.y - ly) < cam.w / 24) ly = prev.y + cam.w / 22;
      });
      placedLabels.push({ x: lx, y: ly });
      labelJobs.push({ x: lx, y: ly, name: pt.place.name, size: Math.max(11, cam.w / 48).toFixed(1) });
    });
    const byPlace = {};
    visiblePeople().forEach(function (p) {
      const pid = p.place || ((S.family.places && Object.keys(S.family.places).filter(function (id) {
        return S.family.places[id] && P.list(S.family.places[id].people).indexOf(p.id) !== -1;
      })[0]));
      if (!pid || !placePoint(pid)) return;
      if (!byPlace[pid]) byPlace[pid] = [];
      byPlace[pid].push(p);
    });
    Object.keys(byPlace).forEach(function (pid) {
      const pt = placePoint(pid);
      const list = byPlace[pid];
      list.forEach(function (p, n) {
        const angle = -Math.PI / 2 + (n - (list.length - 1) / 2) * 0.85;
        const dist = cam.w / 18;
        const x = pt.x + Math.cos(angle) * dist;
        const y = pt.y + Math.sin(angle) * dist;
        const r = Math.max(cam.w / 80, 5);
        const g = svgEl('g', { 'data-id': p.id, class: 'pm' }, svg);
        svgEl('circle', { cx: x, cy: y, r: r * 1.25, fill: 'transparent' }, g);
        if (isLiving(p)) {
          svgEl('path', {
            d: 'M' + x + ',' + (y - r) + ' L' + (x + r) + ',' + y + ' L' + x + ',' + (y + r) + ' L' + (x - r) + ',' + y + ' Z',
            class: 'pin-living', 'stroke-width': (r / 4).toFixed(2)
          }, g);
        } else {
          svgEl('circle', { cx: x, cy: y, r: r * 0.86, fill: lineColor(p.line), stroke: '#fbf6ea', 'stroke-width': (r / 4).toFixed(2) }, g);
        }
        const title = document.createElementNS(NS, 'title');
        title.textContent = (label(p.short) || label(p.name)) + (isLiving(p) ? ' · Living' : '');
        g.appendChild(title);
      });
    });
    labelJobs.forEach(function (job) {
      const label = svgEl('text', { class: 'pml', x: job.x, y: job.y, 'font-size': job.size }, svg);
      label.textContent = job.name;
    });
  }
  function journeyOn(j) {
    const who = P.list(j && j.who);
    if (!who.length) return false;
    return who.every(function (id) { const p = person(id); return p && cardOpen(p); });
  }
  function paintJourneys() {
    const host = $('#jlist');
    if (!host) return;
    const cards = P.list(S.family.journeys).map(function (j) {
      if (!j || typeof j !== 'object') return '';
      const on = journeyOn(j);
      const names = P.list(j.who).map(person).filter(function (p) { return p && cardOpen(p); });
      const route = P.list(j.stops).map(function (id) {
        const pl = S.family.places && S.family.places[id];
        return pl ? pl.name : id;
      }).join(' → ');
      return '<div class="jcard' + (on ? '' : '') + '" data-j="' + esc(j.id) + '" style="' + tone(lineColor(j.line)) + '"><h3>' + esc(j.title || 'Route') + '</h3><div class="route">' + esc(route) + (on ? '' : ' · greyed') + '</div><p>' + esc(j.text || '') + '</p><div class="who">' +
        (names.length ? names.map(function (p) {
          return '<i title="' + esc(label(p.name)) + '">' + esc(initials(p)) + '</i>';
        }).join('') : '<i>Locked</i>') + '</div></div>';
    }).join('');
    host.innerHTML = '<div class="jhead"><h2>Where they went</h2><p>Routes come from the family file. Locked people stay off the map. A grey route is still waiting.</p><div class="maplegend"><span><i class="circ"></i>Circle: a person who has died</span><span><i class="dia"></i>Diamond: living</span></div><div class="jquick"><button type="button" data-z="fit">Fit the family</button></div></div>' + cards;
  }
  function bindMap(vp, svg) {
    let drag = null;
    function openHit(node) {
      if (!node || !node.closest) return;
      const idNode = node.closest('[data-id]');
      if (idNode) { openProfile(idNode.getAttribute('data-id')); return; }
      const pl = node.closest('[data-pl]');
      if (pl) showPlace(pl.getAttribute('data-pl'));
    }
    vp.addEventListener('pointerdown', function (e) {
      if (e.button != null && e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, cam: Object.assign({}, S.cam), moved: 0, id: e.pointerId, target: e.target, cap: false };
    });
    vp.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      drag.moved = Math.abs(dx) + Math.abs(dy);
      if (drag.moved < 6) return;
      if (!drag.cap) {
        try { vp.setPointerCapture(drag.id); } catch (err) { /* already released */ }
        drag.cap = true;
        vp.classList.add('drag');
      }
      S.cam.x = drag.cam.x - dx * (S.cam.w / vp.clientWidth);
      S.cam.y = drag.cam.y - dy * (S.cam.h / vp.clientHeight);
      paintMap(svg);
    });
    vp.addEventListener('pointerup', function (e) {
      if (!drag || (e.pointerId != null && e.pointerId !== drag.id)) return;
      const info = drag;
      drag = null;
      vp.classList.remove('drag');
      if (info.moved >= 6) return;
      openHit(info.target);
    });
    vp.addEventListener('pointercancel', function () { drag = null; vp.classList.remove('drag'); });
    vp.addEventListener('wheel', function (e) {
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, e.deltaY > 0 ? 1.15 : 1 / 1.15, vp, svg);
    }, { passive: false });
    $('#jlist').addEventListener('click', function (e) {
      const card = e.target.closest('[data-j]');
      const fit = e.target.closest('[data-z="fit"]');
      if (fit) { S.cam = null; drawMap(); return; }
      if (!card) return;
      const j = P.list(S.family.journeys).filter(function (item) { return item && item.id === card.dataset.j; })[0];
      if (!j) return;
      S.cam = fitBox(P.list(j.stops));
      paintMap(svg);
      document.querySelectorAll('.jcard').forEach(function (el) { el.classList.toggle('on', el === card); });
    });
    document.querySelector('#v-places .zoom').addEventListener('click', function (e) {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.z === 'fit') { S.cam = null; drawMap(); return; }
      const rect = vp.getBoundingClientRect();
      zoomAt(rect.left + rect.width / 2, rect.top + rect.height / 2, b.dataset.z === 'in' ? 1 / 1.35 : 1.35, vp, svg);
    });
    $('#placecard').addEventListener('click', function (e) {
      if (e.target.closest('.x')) { $('#placecard').classList.remove('on'); return; }
      const go = e.target.closest('[data-go]');
      if (go) openProfile(go.dataset.go);
    });
  }
  function zoomAt(cx, cy, factor, vp, svg) {
    const rect = vp.getBoundingClientRect();
    const cam = S.cam;
    const px = cam.x + ((cx - rect.left) / rect.width) * cam.w;
    const py = cam.y + ((cy - rect.top) / rect.height) * cam.h;
    const w = Math.min(S.geo.w * 1.4, Math.max(80, cam.w * factor));
    const h = Math.min(S.geo.h * 1.4, Math.max(80, cam.h * factor));
    S.cam = { x: px - (w * (cx - rect.left) / rect.width), y: py - (h * (cy - rect.top) / rect.height), w: w, h: h };
    paintMap(svg);
  }
  function showPlace(id) {
    const pl = S.family.places && S.family.places[id];
    if (!pl) return;
    const who = P.list(pl.people).map(person).filter(function (p) { return p && cardOpen(p); });
    const events = P.list(S.family.events).filter(function (ev) {
      return ev.place === id && person(ev.person) && cardOpen(person(ev.person));
    });
    $('#placecard').innerHTML = '<button class="x" type="button" aria-label="Close">×</button><h3>' + esc(pl.name) + '</h3><p style="color:var(--mut);font-size:12.5px;margin:0 0 10px">' + (pl.kind === 'region' ? 'Region in the example or the file' : 'Place') + '</p><div class="mtrow">' +
      who.map(function (p) { return '<button type="button" class="mt" data-go="' + esc(p.id) + '"><span>' + esc(label(p.short) || label(p.name)) + (isLiving(p) ? ' · Living' : '') + '</span></button>'; }).join('') +
      '</div>' + (events.length ? '<div style="margin-top:12px;font-size:13.5px">' + events.slice(0, 6).map(function (ev) {
        return '<div style="margin:4px 0"><b style="color:var(--gold)">' + esc(String(ev.year || '')) + '</b> ' + esc(ev.text || '') + ' <span class="badge b-' + esc(ev.c || '') + '">' + esc(ev.c || '') + '</span></div>';
      }).join('') + '</div>' : '');
    $('#placecard').classList.add('on');
  }

  function pause(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }
  function showCheckout() {
    setMode('flow');
    $('#main').innerHTML = '<div class="gatecard" id="checkout"><h1>Unlock your whole tree</h1><p class="price">$19 (proposed), includes 10 credits</p><p class="lede">Trial: payment skipped</p></div>';
  }
  async function runCheckout(follow) {
    if (S.entry) {
      if (follow && follow.action === 'research_round') return spend('research_round', follow.id);
      return;
    }
    if (follow && follow.action === 'research_round') {
      const preview = W.spend(S.ledger, { action: 'research_round', id: follow.id });
      if (!preview.ok && !preview.already) {
        toast('That costs ' + preview.cost + ' credits and you have ' + preview.balance + '. You\'re ' + preview.shortfall + ' short.');
        return;
      }
    }
    const shownAt = Date.now();
    showCheckout();
    try {
      if (S.example) {
        await pause(700);
        toast('This example peek stays a preview.');
        showApp();
        return;
      }
      const out = await api('/api/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'entry_unlock', payload: {} })
      });
      if (!out.res.ok) throw new Error((out.data && out.data.message) || 'Could not unlock the tree.');
      const fam = await api('/api/family');
      if (!fam.res.ok || !fam.data || fam.data.entry_unlocked !== true) throw new Error('Could not open the tree.');
      S.family = fam.data.family;
      S.entry = true;
      const wait = 2000 - (Date.now() - shownAt);
      if (wait > 0) await pause(wait);
      if (follow && follow.action === 'research_round') await spend('research_round', follow.id);
      showApp();
    } catch (error) {
      toast(error.message);
      showApp();
    }
  }
  async function spend(action, id) {
    const result = W.spend(S.ledger, { action: action, id: id });
    if (!result.ok) {
      toast('That costs ' + result.cost + ' credits and you have ' + result.balance + '. You\'re ' + result.shortfall + ' short.');
      return;
    }
    if (result.already) return;
    if (!S.example) {
      const out = await api('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'research_round', payload: { line_id: id } }) });
      if (!out.res.ok) throw new Error((out.data && out.data.message) || 'Could not send that.');
    }
    S.ledger = result.ledger;
    saveLedger();
    toast('Requested, your researcher will add it');
    const view = S.view;
    const profile = S.profileId;
    showApp();
    showView(view, false);
    if (profile) openProfile(profile, true);
  }

  async function submitIntake(form) {
    const payload = payloadFromForm(form);
    writeStore(k('draft'), payload);
    const problem = clientProblems(payload);
    const err = $('#formerr');
    if (problem) {
      err.hidden = false;
      err.textContent = problem;
      return;
    }
    err.hidden = true;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = 'Sending…';
    try {
      const out = await api('/api/intake', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ payload: payload }) });
      if (!out.res.ok) throw new Error((out.data && out.data.message) || 'Could not send that.');
      writeStore(k('submitted'), { at: new Date().toISOString(), payload: payload });
      showStatus();
    } catch (error) {
      button.disabled = false;
      button.textContent = 'Send to your researcher';
      err.hidden = false;
      err.textContent = error.message;
    }
  }

  async function submitQuestion(form) {
    const text = String(form.elements.text.value || '').trim();
    if (!text) return;
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      if (!S.example) {
        const out = await api('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'question', payload: { text: text } }) });
        if (!out.res.ok) throw new Error((out.data && out.data.message) || 'Could not send that.');
        const list = readStore(k('questions')) || [];
        list.unshift({ text: text, at: new Date().toISOString() });
        writeStore(k('questions'), list.slice(0, 40));
      } else {
        S.localQuestions = S.localQuestions || [];
        S.localQuestions.unshift({ text: text, at: new Date().toISOString() });
      }
      toast('Received. Your researcher has the question.');
      renderAsk();
    } catch (error) {
      button.disabled = false;
      toast(error.message);
    }
  }

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () {
        const raw = String(reader.result || '');
        const i = raw.indexOf(',');
        resolve({ content_type: file.type || 'application/octet-stream', data_base64: i >= 0 ? raw.slice(i + 1) : raw, filename: file.name });
      };
      reader.onerror = function () { reject(new Error('Could not read that file.')); };
      reader.readAsDataURL(file);
    });
  }
  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        const scale = Math.min(1, 1600 / Math.max(w, h));
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        let quality = 0.82;
        let data = canvas.toDataURL('image/jpeg', quality);
        while (data.length > 1500000 && quality > 0.45) {
          quality -= 0.1;
          data = canvas.toDataURL('image/jpeg', quality);
        }
        resolve({
          content_type: 'image/jpeg',
          data_base64: data.split(',')[1],
          filename: file.name.replace(/\.[^.]+$/, '') + '.jpg'
        });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('This photo could not be prepared. Try a JPEG or PNG.'));
      };
      img.src = url;
    });
  }
  async function prepareFile(file) {
    if (file.size > 4 * 1024 * 1024 && !/^image\//.test(file.type)) {
      throw new Error('That file is over 4 MB. Choose a smaller one.');
    }
    if (/^image\//.test(file.type) && file.size > 600000) return compressImage(file);
    if (file.size > 3 * 1024 * 1024) {
      throw new Error('That file is under 4 MB, but this host can only receive about 3 MB once it is encoded. Choose a smaller one.');
    }
    return readFile(file);
  }
  async function submitUpload(form) {
    const file = form.elements.file.files && form.elements.file.files[0];
    const caption = String(form.elements.caption.value || '').trim();
    if (!file) return;
    if (!caption) { toast('Add a short caption so your researcher knows what this is.'); return; }
    const button = form.querySelector('button');
    button.disabled = true;
    button.textContent = 'Sending…';
    try {
      const packed = await prepareFile(file);
      if (!S.example) {
        const out = await api('/api/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'upload',
            payload: {
              filename: packed.filename,
              content_type: packed.content_type,
              caption: caption,
              data_base64: packed.data_base64
            }
          })
        });
        if (!out.res.ok) throw new Error((out.data && out.data.message) || 'Could not send that file.');
        const list = readStore(k('uploads')) || [];
        list.unshift({ filename: packed.filename, caption: caption, at: new Date().toISOString() });
        writeStore(k('uploads'), list.slice(0, 30));
      } else {
        S.localUploads = S.localUploads || [];
        S.localUploads.unshift({ filename: packed.filename, caption: caption, at: new Date().toISOString() });
      }
      toast('Received.');
      renderMore();
    } catch (error) {
      button.disabled = false;
      button.textContent = 'Send file';
      toast(error.message);
    }
  }

  function openLightbox(list, index) {
    S.lb = list || [];
    S.lbI = index || 0;
    $('#lb').classList.add('open');
    showSlide();
  }
  function showSlide() {
    const ph = S.lb[S.lbI];
    if (!ph) return;
    const src = safeSrc(ph.src);
    $('#lbimg').src = src;
    $('#lbimg').alt = ph.caption || '';
    $('#lbcap').textContent = ph.caption || '';
    const ids = sourceIds(ph.s);
    $('#lbsrc').textContent = ids.length ? ('Source ' + ids.join(', ') + (sourceTitle(ids[0]) ? ': ' + sourceTitle(ids[0]) : '')) : '';
    $('#lbcount').textContent = (S.lbI + 1) + ' / ' + S.lb.length;
    const many = S.lb.length > 1;
    $('#lbprev').classList.toggle('hide', !many);
    $('#lbnext').classList.toggle('hide', !many);
  }
  function stepSlide(d) {
    if (S.lb.length < 2) return;
    S.lbI = (S.lbI + d + S.lb.length) % S.lb.length;
    showSlide();
  }

  function bind() {
    $('#main').addEventListener('click', function (e) {
      const act = e.target.closest('[data-act]');
      if (act && $('#main').contains(act)) {
        onAct(act);
        return;
      }
      const go = e.target.closest('[data-go]');
      if (go && $('#main').contains(go)) openProfile(go.dataset.go);
    });
    $('#main').addEventListener('submit', function (e) {
      if (e.target.id === 'intake') { e.preventDefault(); submitIntake(e.target); }
      if (e.target.id === 'askform') { e.preventDefault(); submitQuestion(e.target); }
      if (e.target.id === 'upform') { e.preventDefault(); submitUpload(e.target); }
    });
    $('#main').addEventListener('input', function (e) {
      if (e.target.form && e.target.form.id === 'intake') {
        writeStore(k('draft'), payloadFromForm(e.target.form));
      }
    });
    $('#strip').addEventListener('click', function (e) {
      const act = e.target.closest('[data-act]');
      if (act) onAct(act);
    });
    $('#pclose').addEventListener('click', function () { closeProfile(false); });
    $('#pscroll').addEventListener('click', function (e) {
      const act = e.target.closest('[data-act]');
      if (act) { onAct(act); return; }
      const go = e.target.closest('[data-go]');
      if (go) { openProfile(go.dataset.go); return; }
      const fig = e.target.closest('[data-pi]');
      if (!fig || !S.profileId) return;
      const p = person(S.profileId);
      if (p) openLightbox(shownPhotos(p), Number(fig.dataset.pi) || 0);
    });
    $('#lbclose').addEventListener('click', function () { $('#lb').classList.remove('open'); });
    $('#lbprev').addEventListener('click', function () { stepSlide(-1); });
    $('#lbnext').addEventListener('click', function () { stepSlide(1); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if ($('#lb').classList.contains('open')) $('#lb').classList.remove('open');
        else closeProfile(false);
      }
    });
    window.addEventListener('hashchange', function () {
      if (S.screen !== 'app') return;
      const h = location.hash.replace(/^#\/?/, '');
      if (h.indexOf('p/') === 0) { openProfile(decodeURIComponent(h.slice(2)), true); return; }
      closeProfile(true);
      showView(h || 'people', false);
    });
  }

  async function onAct(node) {
    const act = node.dataset.act;
    if (act === 'intake') return showIntake();
    if (act === 'welcome') return showWelcome();
    if (act === 'already') return showStatus();
    if (act === 'edit') return showIntake();
    if (act === 'check') return refreshRealFamily(true);
    if (act === 'example') return loadExample();
    if (act === 'leave-example') {
      S.example = false;
      S.ledger = S.realLedger || loadLedger();
      const fam = await api('/api/family');
      if (fam.res.ok && hasPeople(fam.data && fam.data.family)) {
        S.family = fam.data.family;
        S.entry = fam.data.entry_unlocked === true;
        location.hash = '#/people';
        return showApp();
      }
      S.family = null;
      S.entry = false;
      return showStatus();
    }
    if (act === 'share') { const box = $('#sharebox'); if (box) box.hidden = false; return; }
    if (act === 'copy') {
      try { await navigator.clipboard.writeText(SHARE_TEXT); toast('Copied.'); }
      catch (err) { toast('Select the text and copy it.'); }
      return;
    }
    if (act === 'entry') {
      try { await runCheckout(null); }
      catch (error) { toast(error.message); }
      return;
    }
    if (act === 'research') {
      const id = node.dataset.line;
      try {
        if (!S.entry) await runCheckout({ action: 'research_round', id: id });
        else await spend('research_round', id);
      } catch (error) { toast(error.message); }
      return;
    }
    if (act === 'book') return requestBook();
  }

  async function loadExample() {
    const out = await api('/api/family?example=1');
    if (!out.res.ok || !out.data || !out.data.family) {
      toast((out.data && out.data.message) || 'The example is not available.');
      return;
    }
    S.realLedger = S.ledger;
    S.example = true;
    S.entry = false;
    S.family = out.data.family;
    S.ledger = W.emptyLedger(S.invite.id);
    S.bookAsked = false;
    S.localQuestions = [];
    S.localUploads = [];
    location.hash = '#/people';
    showApp();
  }

  async function requestBook() {
    if (!W.bookAvailable(S.family.completion_pct)) return;
    try {
      if (!S.example) {
        const out = await api('/api/action', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'book_request', payload: { completion_pct: S.family.completion_pct, note: 'Trial proof request' } })
        });
        if (!out.res.ok) throw new Error((out.data && out.data.message) || 'Could not send that.');
        writeStore(k('book'), { at: new Date().toISOString() });
      } else S.bookAsked = true;
      toast('Requested. Your researcher has the proof request.');
      renderMore();
    } catch (error) { toast(error.message); }
  }

  async function boot() {
    const params = new URLSearchParams(location.search);
    const token = params.get('i');
    renderLoading();
    try {
      let out;
      if (token) out = await api('/api/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: token }) });
      else out = await api('/api/session');
      if (token && (out.res.ok || out.res.status === 401)) {
        history.replaceState(null, '', location.pathname + location.hash);
      }
      if (out.res.status === 503) return renderNotReady();
      if (!out.res.ok) return renderGate(!!token);
      S.invite = { id: out.data.invite_id, label: out.data.label };
      S.ledger = loadLedger();
      const fam = await api('/api/family');
      if (!fam.res.ok) return renderGate(false);
      if (hasPeople(fam.data.family)) {
        S.family = fam.data.family;
        S.entry = fam.data.entry_unlocked === true;
        S.example = false;
        return showApp();
      }
      if (loadSubmitted() || (fam.data.family && fam.data.family.status)) return showStatus();
      return showWelcome();
    } catch (err) {
      renderGate(false);
      toast('We could not open the trial. Check the connection and try the link again.');
    }
  }

  bind();
  boot();
})();
