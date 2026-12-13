'use strict';
/* Tiny checks for the private trial. Run: node trial/test/check.js */
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const root = path.resolve(__dirname, '..');
const wallet = require(path.join(root, 'js', 'wallet.js'));
const present = require(path.join(root, 'js', 'present.js'));
let failed = 0;

function assert(cond, msg) {
  if (cond) return;
  failed += 1;
  console.error('FAIL: ' + msg);
}

function deepEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function cookieLine(headers) {
  const raw = headers['set-cookie'];
  if (!raw) return '';
  return Array.isArray(raw) ? raw.join('\n') : String(raw);
}

function request(port, method, urlPath, options) {
  const opts = options || {};
  const body = opts.body == null ? null : (typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body));
  return new Promise(function (resolve, reject) {
    const headers = Object.assign({}, opts.headers || {});
    if (body && !headers['Content-Type'] && !headers['content-type']) {
      headers['Content-Type'] = 'application/json';
    }
    const req = http.request({
      hostname: '127.0.0.1',
      port: port,
      method: method,
      path: urlPath,
      headers: headers
    }, function (res) {
      const chunks = [];
      res.on('data', function (chunk) { chunks.push(chunk); });
      res.on('end', function () {
        const raw = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try { json = JSON.parse(raw); } catch (err) { json = null; }
        resolve({ status: res.statusCode, headers: res.headers, raw: raw, json: json });
      });
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

function listen(server) {
  return new Promise(function (resolve) {
    server.listen(0, '127.0.0.1', function () {
      resolve(server.address().port);
    });
  });
}

function close(server) {
  return new Promise(function (resolve) {
    if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
    server.close(function () { resolve(); });
  });
}

function checkFiles() {
  const invites = JSON.parse(fs.readFileSync(path.join(root, 'invites.json'), 'utf8'));
  assert(deepEqual(invites, [{
    id: 'fam01',
    hash: 'aa1f8501f90250a7673160385e92a1f9e494726b3e298b440100c5c4cbf7f9f4',
    label: 'Trial family 1'
  }]), 'invites.json must be exactly the fam01 hash entry');
  assert(!fs.existsSync(path.join(root, 'data', 'families', 'fam01.json')), 'do not commit plaintext fam01.json');
  const encFile = path.join(root, 'data', 'families', 'fam01.json.enc');
  assert(fs.existsSync(encFile), 'fam01 ciphertext file exists');
  const encRaw = fs.readFileSync(encFile, 'utf8').replace(/\s/g, '');
  assert(/^[A-Za-z0-9+/]+={0,2}$/.test(encRaw) && encRaw.length > 40, 'fam01 ciphertext is base64');
  assert(encRaw.indexOf('{') === -1, 'fam01 ciphertext is not JSON text');
  ['goffstown_main_st_2014.jpg', 'saugus_town_hall.jpg', 'manchester_elm_st_c1907.jpg', 'wentworth_town_hall.jpg', 'manchester_elm_st_1930s.jpg', 'hugh_evans_tontoquonian_1930.jpg', 'wentworth_common.jpg', 'rumney_town_hall.jpg', 'amoskeag_mill_no2.jpg', 'plymouth_main_st_1908.jpg'].forEach(function (name) {
    assert(fs.existsSync(path.join(root, 'data', 'families', 'media', 'fam01', name)), 'missing photo ' + name);
  });

  const example = JSON.parse(fs.readFileSync(path.join(root, 'data', 'families', '_example.json'), 'utf8'));
  assert(example.example === true, 'example file is labeled example');
  assert(example.status === 'peek_ready', 'example status');
  assert(typeof example.completion_pct === 'number', 'completion_pct');
  assert(typeof example.est_credits_to_complete === 'number', 'est_credits_to_complete');
  const people = example.people || {};
  const list = Object.keys(people).map(function (id) { return people[id]; });
  assert(list.some(function (p) { return p.locked === false && p.bio && p.bio.trim(); }), 'an unlocked person with a bio');
  assert(list.some(function (p) { return p.locked === true && p.teaser && p.teaser.relation && p.teaser.blurb; }), 'a locked teaser');
  assert(list.some(function (p) { return p.is_living === true; }), 'a living person');
  assert(list.some(function (p) {
    return (p.photos || []).some(function (ph) { return ph && ph.locked; }) || (p.photos_locked_count > 0);
  }), 'a locked photo');
  assert(Array.isArray(example.qa) && example.qa.length > 0, 'qa array');
  assert(!/landroche/i.test(JSON.stringify(example)), 'example must not copy the Landroche family');

  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
  assert(html.includes('noindex'), 'noindex meta');
  assert(appJs.includes('sharing info about my family for a private trial; living people stay private'), 'consent copy');
  assert(!html.includes('../prototype') && !appJs.includes('../prototype'), 'pages stay inside /trial');
  const robots = fs.readFileSync(path.join(root, 'robots.txt'), 'utf8');
  assert(/Disallow:\s*\//.test(robots), 'robots disallow');
  const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  ['api/session.js', 'api/intake.js', 'api/action.js', 'api/family.js', 'api/media.js'].forEach(function (name) {
    assert(vercel.functions[name] && vercel.functions[name].runtime == null, name + ' has no runtime pin');
    assert(vercel.functions[name].maxDuration === 15, name + ' maxDuration');
  });
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert(pkg.engines && pkg.engines.node === '24.x', 'node 24 engine');
  assert(vercel.functions['api/family.js'].includeFiles === 'data/families/*', 'family function bundles ciphertext');
  assert(vercel.functions['api/media.js'].includeFiles === 'data/families/**', 'media function can read ciphertext');
  assert(vercel.routes.some(function (r) { return r.src === '/data/families/(.*)' && r.dest === '/api/hidden'; }), 'data families go to the 404 handler');
  assert(vercel.routes.some(function (r) { return r.src === '/trial/data/families/(.*)' && r.dest === '/api/hidden'; }), 'trial data families go to the 404 handler');
  assert(vercel.routes.some(function (r) { return r.src === '/invites.json' && r.dest === '/api/hidden'; }), 'invites.json goes to the 404 handler');
  assert(fs.existsSync(path.join(root, 'scripts', 'encrypt-family.js')), 'encrypt script exists');
  assert(html.includes('js/present.js'), 'present script is loaded');
  assert(appJs.includes('Unlock your whole tree'), 'tree unlock copy');
  assert(appJs.indexOf('Research this branch') === -1, 'research buttons are gone');
  assert(appJs.includes('still digging into'), 'open walls stay on the page');
  assert(appJs.includes('Trial: payment skipped'), 'trial payment copy');
  assert(appJs.includes('completion_note'), 'completion note sits under the percent');
  const serverJs = fs.readFileSync(path.join(root, 'api', 'lib', 'server.js'), 'utf8');
  assert(serverJs.includes('completion_high'), 'completion max is stored with the unlock record');
  assert(appJs.indexOf('unlock_card') === -1 && appJs.indexOf('unlock_photos') === -1, 'per-card unlocks are gone from the page');
  assert(vercel.routes.some(function (r) { return r.src === '/data/entry-state.json' && r.dest === '/api/hidden'; }), 'entry state file is not public');
  assert(pkg.dependencies && pkg.dependencies['@vercel/blob'], 'blob client is a dependency');
}

function checkPresent() {
  const view = present.factView({ t: 'born', v: 'A sample fact', c: 'likely', s: 'S1', n: 'note', sweep: true });
  assert(view && view.v === 'A sample fact' && view.c === 'LIKELY' && view.s === 'S1', 'fact object uses v and a confidence tag');
  assert(present.factView({ t: 'lead', v: 'A sample lead', c: 'LEAD' }).c === 'LEAD', 'LEAD tag');
  assert(present.factView({ t: 'ok', v: 'A sample fact', c: 'MAYBE' }).c === '', 'unknown confidence is not a tag');
  assert(present.factView('plain') === null && present.factView(null) === null, 'non-object facts are skipped');
  assert(present.list({ not: 'an array' }).length === 0 && present.list(null).length === 0, 'non-arrays do not crash');
  const meta = present.metaView({ meta: { title: 'Enc sample', subtitle: 'A local fixture', extra: 1 }, sweep: true });
  assert(meta.title === 'Enc sample' && meta.subtitle === 'A local fixture', 'meta title and subtitle');
  assert(present.wallsOpen({ walls: { open: [{ title: 'x' }], extra: true } }).length === 1, 'walls.open is a list');
  assert(present.wallsOpen({ walls: [{ title: 'y' }] }).length === 1, 'walls array is a list');
  assert(present.text({ nope: 1 }) === '', 'unknown values stay blank');
}

function checkWallet() {
  let ledger = wallet.emptyLedger('testfam', '2026-12-13T00:00:00.000Z');
  assert(ledger.balance === 30, 'wallet starts at 30');
  for (let i = 1; i <= 6; i++) {
    const spent = wallet.spend(ledger, { action: 'research_round', id: 'line-' + i, now: '2026-12-13T00:00:0' + i + '.000Z' });
    assert(spent.ok === true && spent.already === false, 'research round ' + i + ' spends');
    ledger = spent.ledger;
  }
  assert(ledger.balance === 0, 'six research rounds drain 30 credits');
  const over = wallet.spend(ledger, { action: 'research_round', id: 'extra-line' });
  assert(over.ok === false && over.error === 'insufficient_credits', 'overspend is refused');
  assert(over.shortfall === 5, 'shortfall is 5');
  assert(over.balance === 0 && over.ledger.balance === 0, 'balance stays 0');
  assert(over.ledger.entries.length === ledger.entries.length, 'refused spend does not add a ledger row');

  const fresh = wallet.emptyLedger('testfam');
  const dropped = wallet.spend(fresh, { action: 'unlock_card', id: 'mae' });
  assert(dropped.ok === false && dropped.error === 'unknown_action', 'card unlocks are not a credit action');
  const once = wallet.spend(fresh, { action: 'research_round', id: 'bookmark' });
  const twice = wallet.spend(once.ledger, { action: 'research_round', id: 'bookmark' });
  assert(twice.ok === true && twice.already === true, 'repeat research is not charged');
  assert(twice.balance === once.balance, 'repeat research leaves the balance');
  assert(wallet.creditsToFinish([{ id: 'a' }]) === 5, 'one open wall is 5 credits');
  assert(wallet.creditsToFinish([]) === 0, 'no open walls is 0 credits');
  assert(wallet.bookAvailable(79) === false, 'book stays locked at 79');
  assert(wallet.bookAvailable(80) === true, 'book opens at 80');
  assert(wallet.hasFullCard({ bio: 'A story' }) === true, 'bio counts as a full card');
  assert(wallet.hasFullCard({ teaser: { relation: 'Mother' } }) === false, 'a teaser alone is not a full card');
}

function checkModel() {
  const vm = require('vm');
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'model.js'), 'utf8'), context);
  const geo = JSON.parse(fs.readFileSync(path.join(root, 'data', 'geo.json'), 'utf8'));
  const family = {
    completion_pct: 10,
    completion_note: 'A sample note.',
    meta: { title: 'Sample', proband_id: 'a' },
    lines: [{ id: 'core', label: 'Family', color: '#c9a45c' }],
    people: {
      a: { id: 'a', name: 'Alex Sample', short: 'Alex', line: 'core', living: true, parents: ['b'] },
      b: {
        id: 'b', name: 'Blair Sample', short: 'Blair', line: 'core', living: false, parents: [],
        photos: [{ src: 'media/testfam/stone.jpg', caption: 'A sample stone.', s: 'S1', contributor: 'Sample Contributor', source: 'Sample archive', license: 'Family collection', headstone: true, portrait: false, doc: false }]
      }
    },
    places: { town: { id: 'town', name: 'Sample Town', lat: 43.2, lon: -71.5 } },
    events: [
      { id: 'e1', person: 'b', type: 'birth', when: '4 May 1840, Sample Town', text: 'born', place: 'town', c: 'CONFIRMED', s: 'S1', line: 'core' },
      { id: 'e2', person: 'b', type: 'death', when: 'about 1902', text: 'died', place: 'town', c: 'LIKELY', s: 'S1', line: 'core' },
      { id: 'e3', person: 'b', type: 'office', when: 'held office', text: 'no year', place: 'town', line: 'core' }
    ],
    sources: [{ id: 'S1', title: 'A sample source', type: 'record' }],
    walls: { open: [], fell: [] }
  };
  const model = context.window.adaptFamily(family, geo);
  const birth = model.events.filter(function (e) { return e.type === 'birth'; })[0];
  const death = model.events.filter(function (e) { return e.type === 'death'; })[0];
  assert(birth && birth.year === 1840, 'a year is read from the date text');
  assert(death && death.year === 1902, 'a year is read from a short date');
  assert(!model.events.some(function (e) { return e.type === 'office'; }), 'an event with no year stays off the timeline');
  assert(model.sources.S1 && model.sources.S1.title === 'A sample source', 'a source list becomes a lookup');
  assert(model.numbers.completion && model.numbers.completion.note === 'A sample note.', 'the completion note is kept');
  assert(model.numbers.life.length === 1 && model.numbers.life[0].b === 1840 && model.numbers.life[0].d === 1902, 'a life span uses both years');
  const stone = model.people.b.photos[0];
  assert(stone && stone.headstone === true && stone.caption === 'A sample stone.', 'a headstone photo stays on the card with its caption');
  assert(stone.contributor === 'Sample Contributor' && stone.source === 'Sample archive' && stone.license === 'Family collection', 'a photo keeps its contributor, source, and license');
  const siteJs = fs.readFileSync(path.join(root, 'js', 'site.js'), 'utf8');
  assert(siteJs.indexOf('caption.length>64') === -1 && siteJs.indexOf('gcred') !== -1, 'gallery captions keep the credit line');
  const proven = { src: 'media/testfam/face.jpg', caption: 'A sample portrait.', portrait: true };
  const unproven = { src: 'media/testfam/guess.jpg', caption: 'This image is not proven to be the person.', portrait: true };
  const street = { src: 'media/testfam/street.jpg', caption: 'A sample street.', portrait: false };
  assert(context.window.pickThumb([unproven, street]).src === street.src, 'an unproven photo is not the thumbnail');
  assert(context.window.pickThumb([proven, street]).src === proven.src, 'a proven portrait is the thumbnail');
  assert(context.window.pickThumb([unproven]) === null, 'only an unproven photo leaves initials');
  assert(model.people.b.photos.length === 1, 'an unproven caption does not drop the photo from the gallery');
}

async function main() {
  checkFiles();
  checkWallet();
  checkPresent();
  checkModel();

  const token = 'good-token-for-tests';
  const hash = crypto.createHash('sha256').update(token, 'utf8').digest('hex');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roots-trial-'));
  process.env.ENTRY_STATE_PATH = path.join(dir, 'entry-state.json');
  const invitesPath = path.join(dir, 'invites.json');
  const real = JSON.parse(fs.readFileSync(path.join(root, 'invites.json'), 'utf8'));
  fs.writeFileSync(invitesPath, JSON.stringify(real.concat([{
    id: 'testfam',
    hash: hash,
    label: 'Test'
  }])));

  process.env.TRIAL_TEST = '1';
  process.env.TRIAL_INVITES_PATH = invitesPath;
  process.env.SESSION_SECRET = 'test-session-secret';
  delete process.env.GROK_WEBHOOK_SECRET;
  process.env.GROK_WEBHOOK_SIGNING_SECRET = 'test-signing-secret';

  const hits = [];
  const hook = http.createServer(function (req, res) {
    const chunks = [];
    req.on('data', function (chunk) { chunks.push(chunk); });
    req.on('end', function () {
      const raw = Buffer.concat(chunks).toString('utf8');
      let body = {};
      try { body = JSON.parse(raw || '{}'); }
      catch (err) { body = { parse_error: true }; }
      hits.push({
        authorization: req.headers.authorization || '',
        signature: req.headers['x-roots-signature'] || '',
        contentType: req.headers['content-type'] || '',
        raw: raw,
        body: body
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end('{"ok":true}');
    });
  });
  const hookPort = await listen(hook);
  process.env.GROK_WEBHOOK_URL = 'http://127.0.0.1:' + hookPort + '/hook';

  const { createServer } = require(path.join(root, 'dev-server.js'));
  const serverApi = require(path.join(root, 'api', 'lib', 'server.js'));
  assert(serverApi.base64DecodedLength('YQ==') === 1, 'base64 length of YQ==');
  assert(serverApi.base64DecodedLength('YWJj') === 3, 'base64 length of YWJj');
  assert(serverApi.base64DecodedLength('not base64') === null, 'bad base64 length');
  assert(serverApi.ID_RE.test('_example') === false, '_example is not an invite id');

  delete process.env.FAMILY_DATA_KEY;
  delete process.env.BLOB_READ_WRITE_TOKEN;
  const app = createServer();
  const port = await listen(app);

  try {
    const bad = await request(port, 'POST', '/api/session', { body: { token: 'not-a-real-invite' } });
    assert(bad.status === 401, 'bad token is rejected, got ' + bad.status);
    assert(!cookieLine(bad.headers), 'bad token does not set a cookie');

    const bare = await request(port, 'GET', '/api/family');
    assert(bare.status === 401, '/api/family without a cookie returns 401, got ' + bare.status);

    const good = await request(port, 'POST', '/api/session', { body: { token: token } });
    assert(good.status === 200, 'good token is accepted, got ' + good.status);
    const setCookie = cookieLine(good.headers);
    assert(/trial_session=/.test(setCookie), 'good token sets trial_session');
    assert(/HttpOnly/i.test(setCookie), 'session cookie is HttpOnly');
    assert(setCookie.indexOf(token) === -1, 'cookie does not contain the raw token');
    const pair = setCookie.split(';')[0];

    const family = await request(port, 'GET', '/api/family', { headers: { Cookie: pair } });
    assert(family.status === 200, 'family with cookie is 200');
    assert(family.json && family.json.family === null && family.json.status === 'researching', 'missing family file is research in progress');

    const sneak = await request(port, 'POST', '/api/intake', {
      body: { payload: { name: 'Nope', side: 'maternal', consent: true, parents: [{ name: 'Parent' }] } }
    });
    assert(sneak.status === 401, 'intake without a cookie is 401');
    assert(hits.length === 0, 'intake without a cookie does not call the webhook');

    const nocon = await request(port, 'POST', '/api/intake', {
      headers: { Cookie: pair },
      body: { payload: { name: 'Parent Example', side: 'maternal', consent: false, parents: [{ role: 'parent_1', name: 'Parent Example' }] } }
    });
    assert(nocon.status === 422, 'intake without consent is 422, got ' + nocon.status);
    assert(hits.length === 0, 'invalid intake does not call the webhook');

    const payload = {
      name: 'Parent Example',
      email: '',
      side: 'maternal',
      parents: [{ role: 'parent_1', name: 'Parent Example', birth_year: '1950', birthplace: 'Faketown', maiden_name: '' }],
      grandparents: [],
      great_grandparents: '',
      heritage: '',
      stories: '',
      military_or_immigration: '',
      want_to_learn: '',
      consent: true
    };
    const intake = await request(port, 'POST', '/api/intake', {
      headers: { Cookie: pair },
      body: { payload: payload }
    });
    assert(intake.status === 200 && intake.json && intake.json.ok === true, 'intake returns ok, got ' + intake.status);
    assert(hits.length === 1, 'intake forwards once');
    function expectSignature(hit, label) {
      assert(/^application\/json/.test(hit.contentType), label + ' content type');
      const match = /^t=(\d+),v1=([a-f0-9]{64})$/.exec(hit.signature);
      assert(match, label + ' signature format, got ' + hit.signature);
      const expected = crypto.createHmac('sha256', 'test-signing-secret').update(match[1] + '.' + hit.raw).digest('hex');
      assert(match[2] === expected, label + ' signature matches the exact body');
      const skew = Math.abs(Number(match[1]) - Math.floor(Date.now() / 1000));
      assert(skew < 30, label + ' timestamp is current unix seconds');
    }
    if (hits[0]) {
      expectSignature(hits[0], 'intake');
      assert(hits[0].authorization === '', 'bearer is omitted when GROK_WEBHOOK_SECRET is unset');
      const keys = Object.keys(hits[0].body).sort();
      assert(deepEqual(keys, ['action', 'invite_id', 'payload', 'submitted_at']), 'webhook envelope keys');
      assert(hits[0].body.invite_id === 'testfam', 'invite id comes from the cookie');
      assert(hits[0].body.action === 'intake', 'action is intake');
      assert(!isNaN(Date.parse(hits[0].body.submitted_at)), 'submitted_at is a time');
      assert(deepEqual(hits[0].body.payload, payload), 'payload is forwarded unchanged');
    }

    process.env.GROK_WEBHOOK_SECRET = 'test-webhook-secret';
    const withBearer = await request(port, 'POST', '/api/action', {
      headers: { Cookie: pair },
      body: { action: 'question', payload: { text: 'A signed question' } }
    });
    assert(withBearer.status === 200, 'action with an optional bearer secret returns ok');
    assert(hits.length === 2, 'optional bearer still forwards');
    if (hits[1]) {
      expectSignature(hits[1], 'action');
      assert(hits[1].authorization === 'Bearer test-webhook-secret', 'bearer is sent when GROK_WEBHOOK_SECRET is set');
    }
    delete process.env.GROK_WEBHOOK_SECRET;

    delete process.env.GROK_WEBHOOK_SIGNING_SECRET;
    const unsigned = await request(port, 'POST', '/api/intake', {
      headers: { Cookie: pair },
      body: { payload: payload }
    });
    assert(unsigned.status === 500, 'missing signing secret returns 500, got ' + unsigned.status);
    assert(unsigned.json && unsigned.json.message === 'GROK_WEBHOOK_SIGNING_SECRET is not set.', 'missing signing secret names the variable');
    assert(hits.length === 2, 'missing signing secret does not call the webhook');
    process.env.GROK_WEBHOOK_SIGNING_SECRET = 'test-signing-secret';

    const tampered = pair.slice(0, -1) + (pair.slice(-1) === 'a' ? 'b' : 'a');
    const tamperRes = await request(port, 'GET', '/api/family', { headers: { Cookie: tampered } });
    assert(tamperRes.status === 401, 'tampered cookie is rejected');

    const mediaOff = await request(port, 'GET', '/api/media?f=' + encodeURIComponent('media/_example/june.svg'));
    assert(mediaOff.status === 401, 'media without a cookie is 401');
    const mediaOn = await request(port, 'GET', '/api/media?f=' + encodeURIComponent('media/_example/june.svg'), { headers: { Cookie: pair } });
    assert(mediaOn.status === 200, 'example portrait is served to a signed-in invite');
    assert(/image\/svg\+xml/.test(mediaOn.headers['content-type'] || ''), 'portrait content type');
    assert(mediaOn.raw.indexOf('<svg') !== -1, 'portrait body is svg');
    const lockedPhoto = await request(port, 'GET', '/api/media?f=' + encodeURIComponent('media/_example/june-2.svg'), { headers: { Cookie: pair } });
    assert(lockedPhoto.status === 403, 'locked example photo is 403, got ' + lockedPhoto.status);
    assert(lockedPhoto.raw.indexOf('<svg') === -1, 'locked example photo body is not the file');
    const traversal = await request(port, 'GET', '/api/media?f=' + encodeURIComponent('media/_example/../../invites.json'), { headers: { Cookie: pair } });
    assert(traversal.status === 404, 'media traversal is rejected');

    const hiddenInvites = await request(port, 'GET', '/invites.json');
    assert(hiddenInvites.status === 404, 'invites.json is not a public file');
    const hiddenFamily = await request(port, 'GET', '/data/families/_example.json');
    assert(hiddenFamily.status === 404, 'family json is not a public file');
    const hiddenEnc = await request(port, 'GET', '/data/families/fam01.json.enc');
    assert(hiddenEnc.status === 404 && hiddenEnc.raw.length < 80, 'ciphertext is not a public file');
    const hiddenTrialEnc = await request(port, 'GET', '/trial/data/families/fam01.json.enc');
    assert(hiddenTrialEnc.status === 404 && hiddenTrialEnc.raw.length < 80, 'trial ciphertext path is not public');

    const sampleKey = crypto.randomBytes(32).toString('hex');
    const sample = {
      status: 'peek_ready',
      completion_pct: 11,
      completion_note: 'A sample line under the percent.',
      est_credits_to_complete: 4,
      estimate_note: 'sample only',
      next_best_action: 'Look at the sample line.',
      meta: { title: 'Enc sample', subtitle: 'A local fixture', extra: true },
      lines: [{ id: 'sample', label: 'Sample line', color: '#c9a45c' }],
      sweep: { ignored: true },
      people: {
        pat: {
          id: 'pat',
          name: 'Pat Placeholder',
          relation: 'you',
          line: 'sample',
          locked: false,
          is_living: false,
          living: false,
          bio: 'A sample person used to test decryption.',
          military: 'Sample unit.',
          props: [['Born', 'Sample town']],
          facts: [{ t: 'born', v: 'A sample fact', c: 'CONFIRMED', s: 'S1', n: 'sample note' }],
          leads: [{ t: 'story', v: 'A sample lead', c: 'LEAD' }],
          fun: [{ t: 'note', v: 'A sample aside', c: 'LIKELY' }],
          parents: [],
          children: [],
          photos: [
            { src: 'media/testfam/open.svg', locked: false },
            { src: 'media/testfam/shut.svg', locked: true }
          ]
        },
        hid: {
          id: 'hid',
          name: 'Hidden Sample',
          relation: 'cousin',
          line: 'sample',
          locked: true,
          teaser: { relation: 'A cousin', blurb: 'Still in the peek.' },
          bio: 'Hidden sample bio',
          facts: [{ t: 'note', v: 'Hidden sample fact', c: 'CONFIRMED' }],
          photos: [{ src: 'media/testfam/hid.svg', locked: false }]
        }
      },
      places: {
        town: { id: 'town', name: 'Sample Town', lat: 43.2, lon: -71.5, people: ['pat'] }
      },
      journeys: [{ id: 'j1', title: 'A sample route', line: 'sample', who: ['pat'], stops: ['town'], text: 'A sample route across one town.' }],
      events: [{ id: 'e1', person: 'pat', type: 'birth', year: 1901, text: 'A sample birth', place: 'town', c: 'CONFIRMED', line: 'sample' }],
      walls: { open: [{ id: 'w-sample', line: 'sample', title: 'A sample wall', detail: 'Still open.' }], fell: [] },
      qa: []
    };
    const familiesDir = path.join(root, 'data', 'families');
    const plainPath = path.join(familiesDir, 'testfam.json');
    const encPath = path.join(familiesDir, 'testfam.json.enc');
    const scriptInput = path.join(dir, 'sample.json');
    const scriptOut = path.join(dir, 'sample.json.enc');
    fs.writeFileSync(scriptInput, JSON.stringify(sample));
    const { spawnSync } = require('child_process');
    const encrypted = spawnSync(process.execPath, [path.join(root, 'scripts', 'encrypt-family.js'), scriptInput, 'testfam', scriptOut], {
      env: Object.assign({}, process.env, { FAMILY_DATA_KEY: sampleKey }),
      encoding: 'utf8'
    });
    assert(encrypted.status === 0, 'encrypt script exits 0');
    assert((encrypted.stdout || '').indexOf('Enc sample') === -1 && (encrypted.stderr || '').indexOf('Enc sample') === -1, 'encrypt script does not print the sample');
    try {
      fs.writeFileSync(plainPath, JSON.stringify({ status: 'peek_ready', meta: { title: 'PLAINTEXT SHOULD NOT LOAD' }, people: {} }));
      fs.copyFileSync(scriptOut, encPath);
      process.env.FAMILY_DATA_KEY = sampleKey;
      const loaded = await request(port, 'GET', '/api/family', { headers: { Cookie: pair } });
      assert(loaded.status === 200 && loaded.json && loaded.json.family && loaded.json.family.meta.title === 'Enc sample', 'encrypted family loads');
      assert(loaded.json.family.meta.title !== 'PLAINTEXT SHOULD NOT LOAD', 'plaintext family file is ignored');
      assert(loaded.json.family.people.pat.facts[0].c === 'CONFIRMED' && loaded.json.family.people.pat.facts[0].v === 'A sample fact', 'fact objects round-trip');
      assert(loaded.json.status === 'peek_ready', 'status comes from the ciphertext');
      assert(loaded.json.entry_unlocked === false, 'a new invite is not entry-unlocked');
      assert(loaded.json.family.completion_pct === 11, 'completion starts at the file value');
      assert(loaded.json.family.completion_note === 'A sample line under the percent.', 'completion note is returned with the family');
      const entryState = function () { return JSON.parse(fs.readFileSync(process.env.ENTRY_STATE_PATH, 'utf8')).testfam || {}; };
      assert(entryState().completion_high === 11 && entryState().entry_unlocked !== true, 'the first shown percent is stored before unlock');
      const republish = function () {
        fs.writeFileSync(scriptInput, JSON.stringify(sample));
        const again = spawnSync(process.execPath, [path.join(root, 'scripts', 'encrypt-family.js'), scriptInput, 'testfam', scriptOut], {
          env: Object.assign({}, process.env, { FAMILY_DATA_KEY: sampleKey }),
          encoding: 'utf8'
        });
        assert(again.status === 0, 're-encrypt exits 0');
        fs.copyFileSync(scriptOut, encPath);
      };
      sample.completion_pct = 4;
      republish();
      const dropped = await request(port, 'GET', '/api/family', { headers: { Cookie: pair } });
      assert(dropped.json && dropped.json.family && dropped.json.family.completion_pct === 11, 'completion does not fall below the percent already shown');
      sample.completion_pct = 40;
      republish();
      const raised = await request(port, 'GET', '/api/family', { headers: { Cookie: pair } });
      assert(raised.json && raised.json.family && raised.json.family.completion_pct === 40, 'a higher completion replaces the stored max');
      assert(entryState().completion_high === 40, 'the stored max rises');
      assert(loaded.raw.indexOf('Hidden sample bio') === -1 && loaded.raw.indexOf('Hidden sample fact') === -1, 'locked card details are stripped before entry');
      assert(loaded.json.family.people.hid && loaded.json.family.people.hid.teaser && loaded.json.family.people.hid.teaser.relation === 'A cousin', 'locked card keeps its teaser');
      assert(wallet.creditsToFinish(loaded.json.family.walls.open) === 5, 'credits to finish ignore the JSON estimate');
      assert(loaded.json.family.est_credits_to_complete === 4, 'the JSON estimate can disagree');
      const mediaDir = path.join(familiesDir, 'media', 'testfam');
      fs.mkdirSync(mediaDir, { recursive: true });
      const svg = '<svg xmlns="http://www.w3.org/2000/svg"></svg>';
      fs.writeFileSync(path.join(mediaDir, 'open.svg'), svg);
      fs.writeFileSync(path.join(mediaDir, 'shut.svg'), svg);
      fs.writeFileSync(path.join(mediaDir, 'hid.svg'), svg);
      fs.writeFileSync(path.join(mediaDir, 'extra.svg'), svg);
      const openPhoto = await request(port, 'GET', '/api/media?f=' + encodeURIComponent('media/testfam/open.svg'), { headers: { Cookie: pair } });
      assert(openPhoto.status === 200 && openPhoto.raw.indexOf('<svg') !== -1, 'unlocked encrypted-family photo is served');
      const shutPhoto = await request(port, 'GET', '/api/media?f=' + encodeURIComponent('media/testfam/shut.svg'), { headers: { Cookie: pair } });
      assert(shutPhoto.status === 403 && shutPhoto.raw.indexOf('<svg') === -1, 'locked encrypted-family photo is 403');
      const hidPhoto = await request(port, 'GET', '/api/media?f=' + encodeURIComponent('media/testfam/hid.svg'), { headers: { Cookie: pair } });
      assert(hidPhoto.status === 403, 'a locked card photo is 403 before entry');
      const extraPhoto = await request(port, 'GET', '/api/media?f=' + encodeURIComponent('media/testfam/extra.svg'), { headers: { Cookie: pair } });
      assert(extraPhoto.status === 404, 'a file with no photo entry is not served');
      const hitsBeforeEntry = hits.length;
      const entered = await request(port, 'POST', '/api/action', {
        headers: { Cookie: pair },
        body: { action: 'entry_unlock', payload: {} }
      });
      assert(entered.status === 200 && entered.json && entered.json.entry_unlocked === true, 'entry unlock succeeds');
      assert(hits.length === hitsBeforeEntry + 1, 'entry unlock fires one research round');
      assert(hits[hits.length - 1].body.action === 'research_round' && hits[hits.length - 1].body.payload && hits[hits.length - 1].body.payload.line_id === 'all', 'research covers the whole tree');
      const againUnlock = await request(port, 'POST', '/api/action', {
        headers: { Cookie: pair },
        body: { action: 'entry_unlock', payload: {} }
      });
      assert(againUnlock.status === 200 && hits.length === hitsBeforeEntry + 1, 'a second unlock does not research again');
      const opened = await request(port, 'GET', '/api/family', { headers: { Cookie: pair } });
      assert(opened.json && opened.json.entry_unlocked === true, 'entry unlock sticks on the next read');
      assert(entryState().entry_unlocked === true && entryState().completion_high === 40, 'unlock keeps the stored completion max');
      assert(opened.raw.indexOf('Hidden sample bio') !== -1, 'entry unlock returns the full card');
      const again = await request(port, 'GET', '/api/family', { headers: { Cookie: pair } });
      assert(again.json && again.json.entry_unlocked === true, 'entry unlock persists for the invite');
      const shutAfter = await request(port, 'GET', '/api/media?f=' + encodeURIComponent('media/testfam/shut.svg'), { headers: { Cookie: pair } });
      assert(shutAfter.status === 200 && shutAfter.raw.indexOf('<svg') !== -1, 'entry unlock serves locked photos');
      const hidAfter = await request(port, 'GET', '/api/media?f=' + encodeURIComponent('media/testfam/hid.svg'), { headers: { Cookie: pair } });
      assert(hidAfter.status === 200, 'entry unlock serves a locked card photo');
      const oldAction = await request(port, 'POST', '/api/action', {
        headers: { Cookie: pair },
        body: { action: 'unlock_card', payload: { person_id: 'hid' } }
      });
      assert(oldAction.status === 422, 'per-card unlock is rejected');
      const wrongKey = crypto.randomBytes(32).toString('hex');
      process.env.FAMILY_DATA_KEY = wrongKey;
      const badKey = await request(port, 'GET', '/api/family', { headers: { Cookie: pair } });
      assert(badKey.status === 200 && badKey.json && badKey.json.status === 'researching' && badKey.json.family === null, 'wrong key returns researching');
      delete process.env.FAMILY_DATA_KEY;
      const missingKey = await request(port, 'GET', '/api/family', { headers: { Cookie: pair } });
      assert(missingKey.status === 200 && missingKey.json && missingKey.json.status === 'researching' && missingKey.json.family === null, 'missing key returns researching');
      fs.unlinkSync(encPath);
      process.env.FAMILY_DATA_KEY = sampleKey;
      const plainOnly = await request(port, 'GET', '/api/family', { headers: { Cookie: pair } });
      assert(plainOnly.status === 200 && plainOnly.json && plainOnly.json.status === 'researching' && plainOnly.json.family === null, 'plaintext-only family stays researching');
      const lib = require(path.join(root, 'api', 'lib', 'server.js'));
      const fam01 = lib.loadInviteFamily('fam01');
      assert(fam01 === null, 'the published file does not open with the test key');
    } finally {
      delete process.env.FAMILY_DATA_KEY;
      if (fs.existsSync(plainPath)) fs.unlinkSync(plainPath);
      if (fs.existsSync(encPath)) fs.unlinkSync(encPath);
      const mediaDir = path.join(familiesDir, 'media', 'testfam');
      ['open.svg', 'shut.svg', 'hid.svg', 'extra.svg'].forEach(function (name) {
        const file = path.join(mediaDir, name);
        if (fs.existsSync(file)) fs.unlinkSync(file);
      });
      if (fs.existsSync(mediaDir)) fs.rmdirSync(mediaDir);
    }
    const geo = await request(port, 'GET', '/data/geo.json');
    assert(geo.status === 200 && geo.raw[0] === '{', 'map geography is static');
    const home = await request(port, 'GET', '/');
    assert(home.status === 200 && /noindex/i.test(home.raw) && /This link is invite-only/.test(home.raw), 'home is the invite-only shell');

    delete process.env.SESSION_SECRET;
    const derived = await request(port, 'POST', '/api/session', { body: { token: token } });
    assert(derived.status === 200, 'login works when the session key falls back to the signing secret');
    const derivedPair = cookieLine(derived.headers).split(';')[0];
    const derivedFamily = await request(port, 'GET', '/api/family', { headers: { Cookie: derivedPair } });
    assert(derivedFamily.status === 200, 'derived-key cookie opens /api/family, got ' + derivedFamily.status);
  } finally {
    await close(app);
    await close(hook);
    fs.rmSync(dir, { recursive: true, force: true });
  }

  if (failed) {
    console.error(failed + ' check(s) failed');
    process.exit(1);
  }
  console.log('trial checks passed');
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
