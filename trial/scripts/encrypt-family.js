'use strict';
/* Encrypt a family JSON file for the public trial repo.
   FAMILY_DATA_KEY must be a 64-character hex string. It is not printed. */
const fs = require('fs');
const path = require('path');
const { encryptFamilyJson, familyKeyBuffer, ID_RE } = require('../api/lib/server');

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

const input = process.argv[2];
const inviteId = process.argv[3];
const output = process.argv[4] || (input ? input.replace(/\.json$/i, '') + '.json.enc' : '');

if (!input || !inviteId) {
  fail('Usage: FAMILY_DATA_KEY=<64 hex chars> node trial/scripts/encrypt-family.js <input.json> <invite_id> [output.json.enc]');
}
if (!ID_RE.test(inviteId)) fail('Invite id must start with a letter and use only letters, numbers, and hyphens.');
const key = familyKeyBuffer();
if (!key) fail('FAMILY_DATA_KEY must be a 64-character hex string.');

let raw;
try {
  raw = fs.readFileSync(path.resolve(input));
} catch (err) {
  fail('Could not read the input file.');
}
try {
  const parsed = JSON.parse(raw.toString('utf8'));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) fail('Input JSON must be an object.');
} catch (err) {
  fail('Input is not JSON.');
}

const packed = encryptFamilyJson(raw, inviteId, key);
fs.writeFileSync(path.resolve(output), packed + '\n');
console.log('wrote ' + output);
