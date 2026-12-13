'use strict';
/* Tiny checks for the private trial. Run: node trial/test/check.js */
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const root = path.resolve(__dirname, '..');
const wallet = require(path.join(root, 'js', 'wallet.js'));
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
  assert(!fs.existsSync(path.join(root, 'data', 'families', 'fam01.json')), 'do not create fam01.json');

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
  const over = wallet.spend(ledger, { action: 'unlock_card', id: 'someone' });
  assert(over.ok === false && over.error === 'insufficient_credits', 'overspend is refused');
  assert(over.shortfall === 2, 'shortfall is 2');
  assert(over.balance === 0 && over.ledger.balance === 0, 'balance stays 0');
  assert(over.ledger.entries.length === ledger.entries.length, 'refused spend does not add a ledger row');

  const fresh = wallet.emptyLedger('testfam');
  const once = wallet.spend(fresh, { action: 'unlock_card', id: 'mae' });
  const twice = wallet.spend(once.ledger, { action: 'unlock_card', id: 'mae' });
  assert(twice.ok === true && twice.already === true, 'repeat unlock is not charged');
  assert(twice.balance === once.balance, 'repeat unlock leaves the balance');
  assert(wallet.bookAvailable(79) === false, 'book stays locked at 79');
  assert(wallet.bookAvailable(80) === true, 'book opens at 80');
  assert(wallet.hasFullCard({ bio: 'A story' }) === true, 'bio counts as a full card');
  assert(wallet.hasFullCard({ teaser: { relation: 'Mother' } }) === false, 'a teaser alone is not a full card');
}

async function main() {
  checkFiles();
  checkWallet();

  const token = 'good-token-for-tests';
  const hash = crypto.createHash('sha256').update(token, 'utf8').digest('hex');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'roots-trial-'));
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
    const traversal = await request(port, 'GET', '/api/media?f=' + encodeURIComponent('media/_example/../../invites.json'), { headers: { Cookie: pair } });
    assert(traversal.status === 404, 'media traversal is rejected');

    const hiddenInvites = await request(port, 'GET', '/invites.json');
    assert(hiddenInvites.status === 404, 'invites.json is not a public file');
    const hiddenFamily = await request(port, 'GET', '/data/families/_example.json');
    assert(hiddenFamily.status === 404, 'family json is not a public file');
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
