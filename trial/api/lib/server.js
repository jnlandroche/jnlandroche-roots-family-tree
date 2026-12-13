'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const COOKIE = 'trial_session';
const MAX_AGE = 30 * 24 * 60 * 60;
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const ID_RE = /^[a-z][a-z0-9-]{0,31}$/;
const SIDES = new Set(['maternal', 'paternal', 'either', 'unsure']);
const ACTIONS = new Set([
  'entry_unlock',
  'research_round',
  'question',
  'upload',
  'book_request'
]);
const ENTRY_BLOB = 'trial-entry-state.json';
const MEDIA_TYPES = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif'
};

function projectRoot() {
  if (projectRoot.cached && fs.existsSync(path.join(projectRoot.cached, 'data', 'families'))) {
    return projectRoot.cached;
  }
  const starts = [__dirname, process.cwd(), '/var/task'];
  const seen = new Set();
  for (const start of starts) {
    let dir = start;
    for (let i = 0; i < 8; i++) {
      if (!dir || seen.has(dir)) break;
      seen.add(dir);
      if (fs.existsSync(path.join(dir, 'invites.json')) && fs.existsSync(path.join(dir, 'data', 'families'))) {
        projectRoot.cached = dir;
        return dir;
      }
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return path.join(__dirname, '..', '..');
}

function invitesFile() {
  if (process.env.TRIAL_TEST === '1' && process.env.TRIAL_INVITES_PATH) {
    return process.env.TRIAL_INVITES_PATH;
  }
  return path.join(projectRoot(), 'invites.json');
}

function familiesDir() {
  return path.join(projectRoot(), 'data', 'families');
}

function sessionKey() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const signing = process.env.GROK_WEBHOOK_SIGNING_SECRET;
  if (!signing) return null;
  return String(signing);
}

function loadInvites() {
  const raw = fs.readFileSync(invitesFile(), 'utf8');
  const list = JSON.parse(raw);
  if (!Array.isArray(list)) return [];
  return list.filter(function (row) {
    return row && ID_RE.test(row.id) && /^[a-f0-9]{64}$/i.test(row.hash);
  });
}

function findInvite(token) {
  const hash = crypto.createHash('sha256').update(String(token || ''), 'utf8').digest();
  const invites = loadInvites();
  let found = null;
  for (const inv of invites) {
    const buf = Buffer.from(String(inv.hash), 'hex');
    if (buf.length !== hash.length) continue;
    if (crypto.timingSafeEqual(hash, buf) && !found) found = inv;
  }
  return found;
}

function signSession(data) {
  const key = sessionKey();
  if (!key) return null;
  const body = Buffer.from(JSON.stringify(data)).toString('base64url');
  const sig = crypto.createHmac('sha256', key).update(body).digest('base64url');
  return body + '.' + sig;
}

function verifySession(token) {
  const key = sessionKey();
  if (!key || typeof token !== 'string' || !token) return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = crypto.createHmac('sha256', key).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let data;
  try {
    data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch (err) {
    return null;
  }
  if (!data || data.v !== 1 || !ID_RE.test(data.id)) return null;
  if (typeof data.exp !== 'number' || data.exp * 1000 < Date.now()) return null;
  return data;
}

function isHttps(req) {
  const forwarded = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  return forwarded === 'https' || !!(req.socket && req.socket.encrypted);
}

function cookieHeader(value, req) {
  const parts = [
    COOKIE + '=' + value,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    'Max-Age=' + MAX_AGE
  ];
  if (isHttps(req)) parts.push('Secure');
  return parts.join('; ');
}

function readCookie(req) {
  const raw = req.headers.cookie || '';
  const bits = String(raw).split(/; */);
  for (const bit of bits) {
    const i = bit.indexOf('=');
    if (i === -1) continue;
    if (bit.slice(0, i).trim() === COOKIE) return bit.slice(i + 1);
  }
  return '';
}

function requestUrl(req) {
  return new URL(req.url || '/', 'http://127.0.0.1');
}

function send(res, status, obj, headers) {
  if (res.headersSent) return;
  const body = JSON.stringify(obj);
  res.writeHead(status, Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff'
  }, headers || {}));
  res.end(body);
}

function readJson(req, limit) {
  return new Promise(function (resolve, reject) {
    if (req.body != null && req.body !== '') {
      if (typeof req.body === 'string') {
        try { resolve(req.body ? JSON.parse(req.body) : {}); }
        catch (err) { reject(Object.assign(new Error('bad_json'), { status: 400, code: 'bad_json' })); }
        return;
      }
      if (Buffer.isBuffer(req.body)) {
        try { resolve(JSON.parse(req.body.toString('utf8') || '{}')); }
        catch (err) { reject(Object.assign(new Error('bad_json'), { status: 400, code: 'bad_json' })); }
        return;
      }
      if (typeof req.body === 'object') {
        resolve(req.body);
        return;
      }
    }
    const chunks = [];
    let size = 0;
    req.on('data', function (chunk) {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('too_large'), { status: 413, code: 'too_large' }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', function () {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); }
      catch (err) { reject(Object.assign(new Error('bad_json'), { status: 400, code: 'bad_json' })); }
    });
    req.on('error', function (err) {
      reject(Object.assign(err, { status: 400, code: 'bad_json' }));
    });
  });
}

function requireSession(req, res) {
  if (!sessionKey()) {
    send(res, 503, {
      ok: false,
      error: 'not_configured',
      message: 'This trial is not ready yet.'
    });
    return null;
  }
  const session = verifySession(readCookie(req));
  if (!session) {
    send(res, 401, {
      ok: false,
      error: 'unauthorized',
      message: 'This link is invite-only.'
    });
    return null;
  }
  return session;
}

function base64DecodedLength(b64) {
  const s = String(b64 || '').replace(/\s/g, '');
  if (!s || !/^[A-Za-z0-9+/]+={0,2}$/.test(s) || s.length % 4 !== 0) return null;
  const pad = s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0;
  return Math.floor((s.length * 3) / 4) - pad;
}

function signWebhook(body) {
  const secret = process.env.GROK_WEBHOOK_SIGNING_SECRET;
  if (!secret) {
    throw Object.assign(new Error('signing_secret_missing'), { code: 'signing_secret_missing', status: 500 });
  }
  const t = Math.floor(Date.now() / 1000);
  const v1 = crypto.createHmac('sha256', String(secret)).update(String(t) + '.' + body).digest('hex');
  return 't=' + t + ',v1=' + v1;
}

async function postWebhook(bodyObj) {
  const url = process.env.GROK_WEBHOOK_URL;
  if (!url) {
    throw Object.assign(new Error('webhook_not_configured'), { code: 'webhook_not_configured', status: 503 });
  }
  const body = JSON.stringify(bodyObj);
  const headers = {
    'Content-Type': 'application/json',
    'X-Roots-Signature': signWebhook(body)
  };
  if (process.env.GROK_WEBHOOK_SECRET) {
    headers.Authorization = 'Bearer ' + process.env.GROK_WEBHOOK_SECRET;
  }
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: headers,
      body: body,
      redirect: 'error',
      signal: AbortSignal.timeout(10000)
    });
  } catch (err) {
    throw Object.assign(new Error('webhook_failed'), { code: 'webhook_failed', status: 502 });
  }
  if (res.body && res.body.cancel) {
    try { await res.body.cancel(); } catch (err) { /* ignore */ }
  }
  if (!res.ok) {
    throw Object.assign(new Error('webhook_failed'), { code: 'webhook_failed', status: 502 });
  }
}

function envelope(inviteId, action, payload) {
  return {
    invite_id: inviteId,
    action: action,
    submitted_at: new Date().toISOString(),
    payload: payload
  };
}

function friendly(err) {
  if (!err) return 'Something went wrong.';
  if (err.code === 'signing_secret_missing') return 'GROK_WEBHOOK_SIGNING_SECRET is not set.';
  if (err.code === 'webhook_not_configured') return 'Your answers are saved on this phone, but the researcher is not connected yet. Try again in a little while.';
  if (err.code === 'webhook_failed') return 'We could not reach your researcher. Your draft is still on this phone. Try again.';
  if (err.code === 'too_large') return 'That is too large to send.';
  if (err.code === 'bad_json') return 'That could not be read. Try again.';
  return 'Something went wrong. Try again.';
}

function guard(fn) {
  return async function (req, res) {
    try {
      await fn(req, res);
    } catch (err) {
      if (res.headersSent) return;
      const status = err.status || 500;
      if (status >= 500) console.error('trial', err.code || err.message);
      send(res, status, { ok: false, error: err.code || 'error', message: friendly(err) });
    }
  };
}

async function handleSession(req, res) {
  const url = requestUrl(req);
  const queryToken = url.searchParams.get('i');
  if (req.method === 'GET' && !queryToken) {
    const session = sessionKey() ? verifySession(readCookie(req)) : null;
    if (!session) {
      return send(res, 401, { ok: false, error: 'invite_only', message: 'This link is invite-only.' });
    }
    return send(res, 200, { ok: true, invite_id: session.id, label: session.label || session.id });
  }
  if (req.method !== 'GET' && req.method !== 'POST') {
    return send(res, 405, { ok: false, error: 'method', message: 'Use GET or POST.' });
  }
  if (!sessionKey()) {
    return send(res, 503, { ok: false, error: 'not_configured', message: 'This trial is not ready yet.' });
  }
  let token = queryToken || '';
  if (req.method === 'POST') {
    const body = await readJson(req, 16000);
    if (body && body.token != null) token = String(body.token);
  }
  token = String(token || '').trim();
  if (token.length > 500) token = '';
  const inv = findInvite(token);
  if (!inv) {
    return send(res, 401, { ok: false, error: 'invite_only', message: 'This link is invite-only.' });
  }
  const value = signSession({
    v: 1,
    id: inv.id,
    label: String(inv.label || inv.id).slice(0, 80),
    exp: Math.floor(Date.now() / 1000) + MAX_AGE
  });
  return send(res, 200, { ok: true, invite_id: inv.id, label: inv.label || inv.id }, {
    'Set-Cookie': cookieHeader(value, req)
  });
}

function validateIntake(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return 'Send the intake form.';
  if (payload.consent !== true) return 'Consent is required.';
  if (typeof payload.name !== 'string' || !payload.name.trim()) return 'Add your name.';
  if (!SIDES.has(payload.side)) return 'Choose which side to start with.';
  const parents = Array.isArray(payload.parents) ? payload.parents : [];
  if (!parents.some(function (p) { return p && typeof p.name === 'string' && p.name.trim(); })) {
    return 'Add at least one parent\'s name.';
  }
  if (payload.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(payload.email))) {
    return 'That email does not look right. You can leave it blank.';
  }
  return '';
}

async function handleIntake(req, res) {
  if (req.method !== 'POST') {
    return send(res, 405, { ok: false, error: 'method', message: 'Use POST.' });
  }
  const session = requireSession(req, res);
  if (!session) return;
  const body = await readJson(req, 200000);
  const payload = body && body.payload && typeof body.payload === 'object' ? body.payload : body;
  const problem = validateIntake(payload);
  if (problem) return send(res, 422, { ok: false, error: 'validation', message: problem });
  await postWebhook(envelope(session.id, 'intake', payload));
  return send(res, 200, { ok: true });
}

function isShortId(v) {
  return typeof v === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(v);
}

function validateAction(body) {
  const action = body && body.action;
  const payload = body && body.payload;
  if (!ACTIONS.has(action)) return 'Unknown action.';
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return 'Missing details.';
  if (action === 'research_round') {
    if (typeof payload.line_id !== 'string' || !payload.line_id.trim() || payload.line_id.length > 80) return 'Missing line.';
  }
  if (action === 'question') {
    if (typeof payload.text !== 'string' || !payload.text.trim()) return 'Write a question first.';
    if (payload.text.length > 4000) return 'That question is too long.';
  }
  if (action === 'upload') {
    if (typeof payload.filename !== 'string' || !payload.filename.trim() || payload.filename.length > 200) return 'Missing file name.';
    if (typeof payload.data_base64 !== 'string' || !payload.data_base64) return 'Missing file.';
    const n = base64DecodedLength(payload.data_base64);
    if (n == null) return 'That file could not be read.';
    if (n < 1) return 'That file is empty.';
    if (n > MAX_UPLOAD_BYTES) return 'That file is over 4 MB. Choose a smaller one.';
    if (payload.caption && String(payload.caption).length > 1000) return 'Caption is too long.';
  }
  if (action === 'book_request' && payload.note && String(payload.note).length > 2000) return 'That note is too long.';
  return '';
}

async function handleAction(req, res) {
  if (req.method !== 'POST') {
    return send(res, 405, { ok: false, error: 'method', message: 'Use POST.' });
  }
  const session = requireSession(req, res);
  if (!session) return;
  const body = await readJson(req, 6 * 1024 * 1024);
  const problem = validateAction(body);
  if (problem) {
    const status = problem.indexOf('4 MB') !== -1 ? 413 : 422;
    return send(res, status, { ok: false, error: status === 413 ? 'too_large' : 'validation', message: problem });
  }
  if (body.action === 'entry_unlock') {
    let open = false;
    try {
      open = entryRowOpen(await readEntryMap(), session.id);
    } catch (err) {
      console.error('trial entry state failed');
      return send(res, 500, { ok: false, error: 'entry_state', message: 'Could not save the unlock. Try again.' });
    }
    if (!open) {
      try {
        await postWebhook(envelope(session.id, 'research_round', { line_id: 'all' }));
      } catch (err) {
        console.error('trial webhook failed');
        return send(res, 502, { ok: false, error: 'webhook', message: 'Could not start research. Try again.' });
      }
      try {
        await markEntry(session.id);
      } catch (err) {
        console.error('trial entry state failed');
        return send(res, 500, { ok: false, error: 'entry_state', message: 'Could not save the unlock. Try again.' });
      }
    }
    return send(res, 200, { ok: true, entry_unlocked: true });
  }
  if (body.action === 'research_round') {
    try {
      await markEntry(session.id);
    } catch (err) {
      console.error('trial entry state failed');
      return send(res, 500, { ok: false, error: 'entry_state', message: 'Could not save the unlock. Try again.' });
    }
  }
  await postWebhook(envelope(session.id, body.action, body.payload));
  return send(res, 200, { ok: true, entry_unlocked: body.action === 'research_round' ? true : undefined });
}

function entryFile() {
  if (process.env.ENTRY_STATE_PATH) return process.env.ENTRY_STATE_PATH;
  return path.join(projectRoot(), 'data', 'entry-state.json');
}

function emptyEntryMap() {
  return {};
}

function entryRowOpen(map, id) {
  const row = map && map[id];
  return !!(row && row.entry_unlocked === true);
}

function entryRow(map, id) {
  const row = map && map[id];
  if (!row || typeof row !== 'object' || Array.isArray(row)) return {};
  return row;
}

function finitePct(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value < 0 || value > 100) return null;
  return value;
}

let entryMemory = null;

function blobApi() {
  return require('@vercel/blob');
}

async function readEntryBlob() {
  const blob = blobApi();
  const result = await blob.get(ENTRY_BLOB, { access: 'private', useCache: false });
  if (!result || !result.stream) return emptyEntryMap();
  const text = await new Response(result.stream).text();
  let data;
  try { data = JSON.parse(text); }
  catch (err) { return emptyEntryMap(); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return emptyEntryMap();
  return data;
}

async function writeEntryBlob(map) {
  const blob = blobApi();
  await blob.put(ENTRY_BLOB, JSON.stringify(map), {
    access: 'private',
    allowOverwrite: true,
    addRandomSuffix: false,
    contentType: 'application/json'
  });
}

function readEntryFile() {
  try {
    const data = JSON.parse(fs.readFileSync(entryFile(), 'utf8'));
    if (!data || typeof data !== 'object' || Array.isArray(data)) return emptyEntryMap();
    return data;
  } catch (err) {
    return emptyEntryMap();
  }
}

function writeEntryFile(map) {
  const file = entryFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(map));
  fs.renameSync(tmp, file);
}

async function readEntryMap() {
  const fresh = process.env.BLOB_READ_WRITE_TOKEN ? await readEntryBlob() : readEntryFile();
  const merged = Object.assign({}, fresh, entryMemory || {});
  entryMemory = merged;
  return merged;
}

async function writeEntryMap(map) {
  if (process.env.BLOB_READ_WRITE_TOKEN) await writeEntryBlob(map);
  else writeEntryFile(map);
  entryMemory = map;
}

async function entryUnlocked(id) {
  try {
    return entryRowOpen(await readEntryMap(), id);
  } catch (err) {
    console.error('trial entry state failed');
    return false;
  }
}

async function markEntry(id) {
  if (!ID_RE.test(id)) throw new Error('entry_store_failed');
  const map = Object.assign({}, await readEntryMap());
  if (entryRowOpen(map, id)) return false;
  const prev = entryRow(map, id);
  const next = { entry_unlocked: true, at: new Date().toISOString() };
  const high = finitePct(prev.completion_high);
  if (high != null) next.completion_high = high;
  map[id] = next;
  await writeEntryMap(map);
  return true;
}

async function applyCompletionFloor(id, pct) {
  const current = finitePct(pct);
  if (!ID_RE.test(id)) return current;
  let map;
  try {
    map = await readEntryMap();
  } catch (err) {
    console.error('trial entry state failed');
    return current;
  }
  const stored = finitePct(entryRow(map, id).completion_high);
  const shown = stored == null ? current : (current == null ? stored : Math.max(stored, current));
  if (shown == null || shown === stored) return shown;
  try {
    const fresh = Object.assign({}, await readEntryMap());
    const row = entryRow(fresh, id);
    const again = finitePct(row.completion_high);
    const next = again == null ? shown : Math.max(again, shown);
    if (next !== again) {
      fresh[id] = Object.assign({}, row, { completion_high: next });
      await writeEntryMap(fresh);
    }
    return next == null ? shown : next;
  } catch (err) {
    console.error('trial entry state failed');
    return shown;
  }
}

function familyKeyBuffer() {
  const hex = process.env.FAMILY_DATA_KEY;
  if (typeof hex !== 'string' || !hex.trim()) return null;
  const trimmed = hex.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(trimmed)) return null;
  return Buffer.from(trimmed, 'hex');
}

function encryptFamilyJson(jsonBuffer, inviteId, keyBuf) {
  const gz = zlib.gzipSync(jsonBuffer);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', keyBuf, iv);
  cipher.setAAD(Buffer.from(String(inviteId), 'utf8'));
  const enc = Buffer.concat([cipher.update(gz), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, enc, tag]).toString('base64');
}

function decryptFamilyBlob(b64, inviteId, keyBuf) {
  const raw = Buffer.from(String(b64).replace(/\s/g, ''), 'base64');
  if (raw.length < 12 + 16 + 1) {
    throw new Error('short');
  }
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(raw.length - 16);
  const data = raw.subarray(12, raw.length - 16);
  const decipher = crypto.createDecipheriv('aes-256-gcm', keyBuf, iv);
  decipher.setAAD(Buffer.from(String(inviteId), 'utf8'));
  decipher.setAuthTag(tag);
  const gz = Buffer.concat([decipher.update(data), decipher.final()]);
  const family = JSON.parse(zlib.gunzipSync(gz).toString('utf8'));
  if (!family || typeof family !== 'object' || Array.isArray(family)) {
    throw new Error('shape');
  }
  return family;
}

function encFamilyPath(id) {
  if (!ID_RE.test(id)) return null;
  const dir = path.resolve(familiesDir());
  const file = path.resolve(dir, id + '.json.enc');
  if (file !== path.join(dir, id + '.json.enc')) return null;
  if (!file.startsWith(dir + path.sep)) return null;
  return file;
}

function loadInviteFamily(id) {
  const file = encFamilyPath(id);
  if (!file || !fs.existsSync(file)) return null;
  const key = familyKeyBuffer();
  if (!key) {
    console.error(process.env.FAMILY_DATA_KEY ? 'trial family decrypt failed' : 'trial family key missing');
    return null;
  }
  try {
    return decryptFamilyBlob(fs.readFileSync(file, 'utf8'), id, key);
  } catch (err) {
    console.error('trial family decrypt failed');
    return null;
  }
}

function readJsonFile(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function presentFamily(family, entryOpen) {
  const copy = JSON.parse(JSON.stringify(family));
  copy.entry_unlocked = entryOpen === true;
  if (entryOpen) return copy;
  const people = copy.people && typeof copy.people === 'object' && !Array.isArray(copy.people) ? copy.people : {};
  const lockedIds = {};
  Object.keys(people).forEach(function (id) {
    const person = people[id];
    if (!person || typeof person !== 'object' || Array.isArray(person)) return;
    if (person.locked !== true) {
      if (Array.isArray(person.photos)) {
        person.photos = person.photos.filter(function (ph) { return ph && ph.locked !== true; });
      }
      return;
    }
    lockedIds[person.id || id] = 1;
    lockedIds[id] = 1;
    const teaser = person.teaser && typeof person.teaser === 'object' && !Array.isArray(person.teaser)
      ? { relation: person.teaser.relation, blurb: person.teaser.blurb }
      : undefined;
    const next = { id: person.id || id, locked: true };
    if (typeof person.line === 'string') next.line = person.line;
    if (person.gen != null) next.gen = person.gen;
    if (teaser) next.teaser = teaser;
    people[id] = next;
  });
  if (Array.isArray(copy.events)) {
    copy.events = copy.events.filter(function (ev) { return ev && !lockedIds[ev.person]; });
  }
  return copy;
}

async function handleFamily(req, res) {
  if (req.method !== 'GET') {
    return send(res, 405, { ok: false, error: 'method', message: 'Use GET.' });
  }
  const session = requireSession(req, res);
  if (!session) return;
  const url = requestUrl(req);
  if (url.searchParams.get('example') === '1') {
    const example = path.join(familiesDir(), '_example.json');
    if (!fs.existsSync(example)) {
      return send(res, 404, { ok: false, error: 'not_found', message: 'The example family is missing.' });
    }
    const family = presentFamily(readJsonFile(example), false);
    return send(res, 200, { ok: true, example: true, entry_unlocked: false, status: family.status || 'peek_ready', family: family });
  }
  const entryOpen = await entryUnlocked(session.id);
  const family = loadInviteFamily(session.id);
  if (!family) {
    return send(res, 200, { ok: true, status: 'researching', entry_unlocked: entryOpen, family: null });
  }
  const presented = presentFamily(family, entryOpen);
  const shown = await applyCompletionFloor(session.id, presented.completion_pct);
  if (shown != null) presented.completion_pct = shown;
  return send(res, 200, {
    ok: true,
    entry_unlocked: entryOpen,
    status: family.status || 'peek_ready',
    family: presented
  });
}

function photoPathKey(src) {
  return String(src || '').replace(/^\/+/, '').replace(/^media\//, '');
}

function photoGate(family, rel, entryOpen) {
  const want = photoPathKey(rel);
  const people = family && family.people && typeof family.people === 'object' && !Array.isArray(family.people) ? family.people : null;
  if (!want || !people) return 'absent';
  let listed = false;
  let open = false;
  Object.keys(people).forEach(function (id) {
    const person = people[id];
    const photos = person && Array.isArray(person.photos) ? person.photos : [];
    photos.forEach(function (ph) {
      if (!ph || typeof ph !== 'object' || Array.isArray(ph)) return;
      if (photoPathKey(ph.src) !== want) return;
      listed = true;
      const cardLocked = !!(person && person.locked === true);
      const photoLocked = ph.locked === true;
      if (entryOpen || (!cardLocked && !photoLocked)) open = true;
    });
  });
  if (!listed) return 'absent';
  if (!open) return 'locked';
  return 'open';
}

function loadExampleFamily() {
  const example = path.join(familiesDir(), '_example.json');
  if (!fs.existsSync(example)) return null;
  try {
    const family = readJsonFile(example);
    if (!family || typeof family !== 'object' || Array.isArray(family)) return null;
    return family;
  } catch (err) {
    console.error('trial example family unreadable');
    return null;
  }
}

function resolveMedia(rel, inviteId) {
  const cleaned = String(rel || '').replace(/^\/+/, '').replace(/^media\//, '');
  if (!cleaned || cleaned.indexOf('..') !== -1 || cleaned.indexOf('\\') !== -1) return null;
  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length !== 2) return null;
  const folder = parts[0];
  const file = parts[1];
  const folderOk = folder === '_example' || folder === inviteId;
  if (!folderOk) return null;
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,120}$/.test(file)) return null;
  const ext = path.extname(file).toLowerCase();
  if (!MEDIA_TYPES[ext]) return null;
  const root = path.resolve(familiesDir(), 'media');
  const full = path.resolve(root, folder, file);
  const base = path.resolve(root, folder);
  if (!full.startsWith(base + path.sep)) return null;
  return full;
}

async function handleMedia(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return send(res, 405, { ok: false, error: 'method', message: 'Use GET.' });
  }
  const session = requireSession(req, res);
  if (!session) return;
  const url = requestUrl(req);
  const rel = url.searchParams.get('f');
  const file = resolveMedia(rel, session.id);
  if (!file || !fs.existsSync(file)) {
    return send(res, 404, { ok: false, error: 'not_found', message: 'That photo is not on file.' });
  }
  const folder = photoPathKey(rel).split('/').filter(Boolean)[0];
  const family = folder === '_example' ? loadExampleFamily() : loadInviteFamily(session.id);
  if (!family) {
    return send(res, 404, { ok: false, error: 'not_found', message: 'That photo is not on file.' });
  }
  const entryOpen = folder === '_example' ? false : await entryUnlocked(session.id);
  const access = photoGate(family, rel, entryOpen);
  if (access === 'locked') {
    return send(res, 403, { ok: false, error: 'locked', message: 'That photo is still locked.' });
  }
  if (access !== 'open') {
    return send(res, 404, { ok: false, error: 'not_found', message: 'That photo is not on file.' });
  }
  const ext = path.extname(file).toLowerCase();
  const type = MEDIA_TYPES[ext];
  const stat = fs.statSync(file);
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': stat.size,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'none'"
  });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).pipe(res);
}

function notFound(req, res) {
  send(res, 404, { ok: false, error: 'not_found', message: 'Not found.' });
}

async function route(req, res) {
  const url = requestUrl(req);
  const pathname = url.pathname;
  if (pathname === '/api/session') return handleSession(req, res);
  if (pathname === '/api/intake') return handleIntake(req, res);
  if (pathname === '/api/action') return handleAction(req, res);
  if (pathname === '/api/family') return handleFamily(req, res);
  if (pathname === '/api/media') return handleMedia(req, res);
  return notFound(req, res);
}

module.exports = {
  COOKIE: COOKIE,
  ID_RE: ID_RE,
  MAX_UPLOAD_BYTES: MAX_UPLOAD_BYTES,
  projectRoot: projectRoot,
  encryptFamilyJson: encryptFamilyJson,
  decryptFamilyBlob: decryptFamilyBlob,
  familyKeyBuffer: familyKeyBuffer,
  loadInviteFamily: loadInviteFamily,
  sessionKey: sessionKey,
  signSession: signSession,
  verifySession: verifySession,
  findInvite: findInvite,
  base64DecodedLength: base64DecodedLength,
  handleSession: guard(handleSession),
  handleIntake: guard(handleIntake),
  handleAction: guard(handleAction),
  handleFamily: guard(handleFamily),
  handleMedia: guard(handleMedia),
  route: function (req, res) {
    return guard(route)(req, res);
  }
};
