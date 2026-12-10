// node tools/test/run.js — the validator on the catalog and on invented examples (good and leaking).
const fs = require('fs');
const path = require('path');
const v = require('../validate.js');
let failed = 0;
function expect(label, ok) { console.log((ok ? 'PASS ' : 'FAIL ') + label); if (!ok) failed++; }
for (const f of fs.readdirSync(path.join(__dirname, '../../profiles/pl'))) {
  const r = v.validateProfile(fs.readFileSync(path.join(__dirname, '../../profiles/pl', f), 'utf8'));
  expect('catalog ' + f + ' valid', r.ok);
}
const rule = { title: 'Blokada kwoty pod transakcję', direction: 'out', currency: 'PLN', amount: 'Kwota: {value}', payee: 'Lokalizacja: {value}', account: 'Konto: {value}' };
const make = ex => JSON.stringify({ version: 1, name: 'Test', package: 'pl.example.bank', rules: [Object.assign({}, rule, { example: ex })] });
const good = v.validateProfile(make(['Kwota: 12,34 PLN', 'Konto: 00..0000', 'Lokalizacja: SKLEP', 'Data: 00.00.0000 ▒▒▒']));
expect('masked example accepted without warnings', good.ok && good.warnings.length === 0);
const big = v.validateProfile(make(['Kwota: 1 234,56 PLN']));
expect('masked amount with thousands accepted', big.ok);
const leak = v.validateProfile(make(['Kwota: 37,15 PLN', 'Konto: 00..1234']));
expect('real amount and account rejected', !leak.ok && leak.errors.length === 2);
const text = v.validateProfile(make(['Lokalizacja: SKLEP', 'Jan Kowalski ▒▒▒']));
expect('plain words flagged for review', text.ok && text.warnings.some(w => w.includes('Jan Kowalski')));
expect('extract from e-mail', v.extractProfile('Cześć,\n' + make(['Kwota: 12,34 PLN']) + '\npozdrawiam') !== null);
expect('no profile in text', !v.validateProfile(v.extractProfile('spam')).ok);
expect('unknown key rejected', !v.validateProfile(JSON.stringify({ version: 1, name: 'x', package: 'a.b', rules: [rule], extra: 1 })).ok);
const CRLF = String.fromCharCode(13, 10);
const wrapped = v.extractProfile('Hi' + CRLF + make(['Kwota: 12,34 PLN']).replace('"Test"', '"Test' + CRLF + 'Bank"')
  .replace('Kwota: 12,34', 'Kwota:' + CRLF + '12,34') + CRLF);
const parsed = v.validateProfile(wrapped);
expect('mail line wrap inside strings undone', parsed.ok && parsed.profile.name === 'Test Bank' && parsed.profile.rules[0].example[0] === 'Kwota: 12,34 PLN');
expect('pretty-printed JSON untouched', v.validateProfile(v.extractProfile(JSON.stringify(JSON.parse(make(['Kwota: 12,34 PLN'])), null, 2))).ok);
const idx = require('../index.js');
const onDisk = fs.readFileSync(path.join(__dirname, '../../profiles/index.json'), 'utf8').split(String.fromCharCode(13)).join('');
expect('profiles/index.json matches the profile files', onDisk === idx.build());
expect('index paths are country/file.json', JSON.parse(onDisk).profiles.every(e => /^[a-z]{2}\/[a-z0-9][a-z0-9-]{0,60}\.json$/.test(e.path)));
const index = JSON.parse(onDisk);
expect('variant paths are country/file-fN.json of the same country', index.profiles.every(e => (e.variants || []).every(x =>
  Number.isInteger(x.format) && x.format >= 2 && /^[a-z]{2}\/[a-z0-9][a-z0-9-]{0,60}-f[0-9]+\.json$/.test(x.path) && x.path.slice(0, 3) === e.path.slice(0, 3))));
const strip = JSON.stringify({ version: 1, name: 'x', package: 'a.b', rules: [Object.assign({}, rule, { example: ['Kwota: 12,34 PLN'] })],
  bankMatch: { remittancePayeeStrip: '(?<=[A-Z0-9])[A-Z]{2}$' } });
const stripped = v.validateProfile(strip);
expect('shop-name strip accepted with a format 2 note', stripped.ok && stripped.warnings.some(w => w.includes('-f2')));
expect('broken shop-name strip rejected', !v.validateProfile(strip.replace('[A-Z]{2}$', '[A-Z{2}$')).ok);
console.log(failed ? failed + ' failed' : 'all passed');
process.exit(failed ? 1 : 0);
