// node tools/index.js — writes profiles/index.json, the list the app reads in "Browse the profile catalog…".
// node tools/index.js --check — fails when the index does not match the profile files (run by the tests).
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '../profiles');

function build() {
  const profiles = [];
  for (const country of fs.readdirSync(root).filter(d => /^[a-z]{2}$/.test(d)).sort()) {
    for (const file of fs.readdirSync(path.join(root, country)).filter(f => f.endsWith('.json')).sort()) {
      const p = JSON.parse(fs.readFileSync(path.join(root, country, file), 'utf8'));
      profiles.push({
        path: country + '/' + file,
        name: p.name,
        package: p.package,
        status: (p.about && p.about.status) || 'described',
        rules: p.rules.length,
      });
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
