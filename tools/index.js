// node tools/index.js — writes profiles/index.json, the list the app reads in "Browse the profile catalog…".
// node tools/index.js --check — fails when the index does not match the profile files (run by the tests).
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '../profiles');

// A file named <name>-f<N>.json is format N of <name>.json (N >= 2): it may use fields older apps reject. The index
// lists only <name>.json, with "variants": [{"format": N, "path": …}]; an app takes the highest format it reads,
// apps without variants (1.0.5) download "path". A variant must be for the same app as its base file.
const VARIANT = /^(.+)-f([2-9]|[1-9][0-9])\.json$/;
const { FORMAT2_BANK_FIELDS } = require('./validate.js');

function build() {
  const profiles = [];
  for (const country of fs.readdirSync(root).filter(d => /^[a-z]{2}$/.test(d)).sort()) {
    const files = fs.readdirSync(path.join(root, country)).filter(f => f.endsWith('.json')).sort();
    const read = file => JSON.parse(fs.readFileSync(path.join(root, country, file), 'utf8'));
    for (const file of files.filter(f => !VARIANT.test(f))) {
      const p = read(file);
      const late = FORMAT2_BANK_FIELDS.filter(k => p.bankMatch && k in p.bankMatch);
      if (late.length) throw new Error(country + '/' + file + ': ' + late.join(', ') + ' only in a -f2 variant');
      const entry = {
        path: country + '/' + file,
        name: p.name,
        package: p.package,
        status: (p.about && p.about.status) || 'described',
        rules: p.rules.length,
      };
      const variants = files.map(f => VARIANT.exec(f)).filter(m => m && m[1] + '.json' === file)
        .map(m => ({ format: Number(m[2]), path: country + '/' + m[0] })).sort((a, b) => a.format - b.format);
      for (const v of variants) {
        if (read(v.path.slice(3)).package !== p.package) throw new Error(v.path + ': package differs from ' + entry.path);
      }
      if (variants.length) entry.variants = variants;
      profiles.push(entry);
    }
    for (const f of files.filter(f => VARIANT.test(f))) {
      if (!files.includes(VARIANT.exec(f)[1] + '.json')) throw new Error(country + '/' + f + ': no base file');
    }
  }
  return JSON.stringify({ version: 1, profiles }, null, 2) + '\n';
}

module.exports = { build };

if (require.main === module) {
  const target = path.join(root, 'index.json');
  const text = build();
  if (process.argv.includes('--check')) {
    const same = fs.existsSync(target) && fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n') === text;
    console.log(same ? 'index up to date' : 'index out of date: run node tools/index.js');
    process.exit(same ? 0 : 1);
  }
  fs.writeFileSync(target, text);
  console.log('written ' + target);
}
