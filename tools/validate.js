/*
 * Checks a shared notification profile before it becomes a public issue or joins the catalog.
 * One file for both places: GitHub Actions (Node) and Google Apps Script (paste it as validate.gs).
 *
 * Format rules mirror AlertProfile.java in the app (version 1, literal templates, limits).
 * Privacy rules mirror AlertLearn.mask: in an example only the rule's constant text and field labels stay;
 * the amount is 12,34 in its own format (digits 1234567890…), accounts and other numbers are zeros,
 * the payee is SKLEP and any other text ▒▒▒.
 *
 * errors   = the profile cannot be accepted (wrong format, or digits that were not masked);
 * warnings = a person has to look (text left in an example, long labels, digits in a template).
 */

var PROFILE_KEYS = ['version', 'name', 'package', 'rules', 'bankMatch', 'about'];
var RULE_FIELDS = ['title', 'body', 'direction', 'currency', 'amount', 'sign', 'payee',
  'stripPayee', 'account', 'memo', 'date', 'exclude', 'symbol', 'digits', 'decimal'];
var REQUIRED = ['title', 'amount', 'payee', 'currency', 'direction'];
var BANK_FIELDS = ['bank', 'purchaseCodes', 'genericPayees', 'blockedTransferCodes', 'typeLabels', 'remittancePayeeCodes',
  'remittancePayeeStrip'];
/** Fields that apps before format 2 (Classic Budget Plus 1.0.5) reject: in the catalog only in a <name>-f2.json variant. */
var FORMAT2_BANK_FIELDS = ['remittancePayeeStrip'];
var ABOUT_FIELDS = ['app', 'patch', 'status'];
var STATUSES = ['checked', 'described'];
var HIDDEN = '▒▒▒';
var SLOT = '{value}';
var REST = '{rest}';
var CONTROL = /[\u0000-\u001f\u007f]/;
var LINE_LABEL = /^[\p{L}][\p{L}\p{M} -]{0,60}[:：]/u;
var WORD_LABEL = /^[\p{L}][\p{L}\p{M}.]*[:：]$/u;
var LETTER = /\p{L}/u;

/** A profile pasted in an e-mail or an issue: everything between the outer braces (as "Wklej udostępniony profil"). */
function extractProfile(text) {
  var from = text.indexOf('{');
  var to = text.lastIndexOf('}');
  return from < 0 || to < from ? null : unwrap(text.substring(from, to + 1));
}

/**
 * Mail programs wrap long lines, also inside a JSON string ("Test Bank" arrives as "Test\r\nBank"). A line break is
 * never valid inside a JSON string, so one there is undone: it becomes a space unless a space is already next to it.
 */
function unwrap(json) {
  var out = '';
  var inString = false;
  for (var i = 0; i < json.length; i++) {
    var c = json.charAt(i);
    if (inString && (c === '\r' || c === '\n')) {
      while (i + 1 < json.length && (json.charAt(i + 1) === '\r' || json.charAt(i + 1) === '\n')) i++;
      var next = json.charAt(i + 1);
      if (out.charAt(out.length - 1) !== ' ' && next !== ' ') out += ' ';
      continue;
    }
    out += c;
    if (c === '\\' && inString) { out += json.charAt(++i); continue; }
    if (c === '"') inString = !inString;
  }
  return out;
}

function validateProfile(text) {
  var errors = [];
  var warnings = [];
  var profile = null;
  if (text == null) return { ok: false, errors: ['Brak profilu: nie znaleziono tekstu między { a }.'], warnings: warnings, profile: null };
  if (text.length > 65536) errors.push('Profil ma więcej niż 64 KiB.');
  try { profile = JSON.parse(text); } catch (e) { errors.push('To nie jest poprawny JSON: ' + e.message); }
  if (profile === null || typeof profile !== 'object' || Array.isArray(profile)) {
    if (!errors.length) errors.push('Profil musi być obiektem JSON.');
    return { ok: false, errors: errors, warnings: warnings, profile: null };
  }
  onlyKeys(profile, PROFILE_KEYS, 'profil', errors);
  if (profile.version !== 1) errors.push('version musi być 1.');
  str(profile, 'name', true, 240, 'name', errors);
  str(profile, 'package', true, 240, 'package', errors);
  if (typeof profile.package === 'string' && !/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/.test(profile.package)) {
    errors.push('package nie wygląda jak nazwa pakietu Androida.');
  }
  if ('bankMatch' in profile) {
    var bank = profile.bankMatch;
    if (!isObject(bank)) errors.push('bankMatch musi być obiektem.');
    else {
      onlyKeys(bank, BANK_FIELDS, 'bankMatch', errors);
      BANK_FIELDS.forEach(function (k) { str(bank, k, false, k === 'typeLabels' ? 2000 : 1000, 'bankMatch.' + k, errors); });
      if (typeof bank.remittancePayeeStrip === 'string') {
        try { new RegExp(bank.remittancePayeeStrip); } catch (e) { errors.push('bankMatch.remittancePayeeStrip: niepoprawne wyrażenie regularne.'); }
        warnings.push('bankMatch.remittancePayeeStrip czytają aplikacje od 1.0.6 (format 2): w katalogu ten profil będzie wariantem …-f2.json, a starsze aplikacje dostaną plik bez tego pola.');
      }
    }
  }
  if ('about' in profile) {
    var about = profile.about;
    if (!isObject(about)) errors.push('about musi być obiektem.');
    else {
      onlyKeys(about, ABOUT_FIELDS, 'about', errors);
      ABOUT_FIELDS.forEach(function (k) { str(about, k, false, 80, 'about.' + k, errors); });
      if (about.status && STATUSES.indexOf(about.status) < 0) errors.push('about.status: ' + about.status + ' (dozwolone: ' + STATUSES.join(', ') + ').');
    }
  }
  var rules = profile.rules;
  if (!Array.isArray(rules) || rules.length < 1 || rules.length > 32) {
    errors.push('rules: od 1 do 32 reguł.');
    rules = Array.isArray(rules) ? rules : [];
  }
  rules.forEach(function (rule, i) { checkRule(rule, i + 1, errors, warnings); });
  return { ok: errors.length === 0, errors: errors, warnings: warnings, profile: profile };
}

function checkRule(rule, n, errors, warnings) {
  var at = 'reguła ' + n;
  if (!isObject(rule)) { errors.push(at + ': musi być obiektem.'); return; }
  onlyKeys(rule, RULE_FIELDS.concat(['example']), at, errors);
  RULE_FIELDS.forEach(function (k) { str(rule, k, REQUIRED.indexOf(k) >= 0, 240, at + '.' + k, errors); });
  choice(rule, 'body', 'any', ['any', 'text', 'bigText', 'textLines', 'subText'], at, errors);
  choice(rule, 'direction', '', ['out', 'in'], at, errors);
  choice(rule, 'sign', 'unsigned', ['unsigned', 'positive', 'negative', 'any'], at, errors);
  choice(rule, 'digits', 'auto', ['auto', '0', '1', '2', '3', '4'], at, errors);
  choice(rule, 'decimal', 'auto', ['auto', '.', ','], at, errors);
  if (typeof rule.currency === 'string' && !/^[A-Z]{3}$/.test(rule.currency)) errors.push(at + '.currency: kod ISO, np. PLN.');
  if (rule.title === '*' && typeof rule.amount === 'string' && rule.amount.trim().indexOf(SLOT) === 0) {
    errors.push(at + ': przy tytule „*” kwota nie może zaczynać się od {value}.');
  }
  ['amount', 'payee', 'account', 'memo', 'date'].forEach(function (k) {
    var t = rule[k];
    if (typeof t !== 'string' || t === '' || (k === 'payee' && t === '@title')) return;
    if (t.indexOf(SLOT) < 0 || t.indexOf(SLOT) !== t.lastIndexOf(SLOT)) errors.push(at + '.' + k + ': dokładnie jedno {value}.');
  });
  // Constant text written by hand can still hold an account or a phone number.
  RULE_FIELDS.forEach(function (k) {
    if (typeof rule[k] === 'string' && /[1-9][0-9]{3,}/.test(rule[k].replace(/[0-9]+/g, function (d) { return /^0+$/.test(d) ? '' : d; }))) {
      warnings.push(at + '.' + k + ': stały tekst zawiera liczbę — sprawdź, czy to nie dane osobowe: ' + rule[k]);
    }
  });
  if ('example' in rule) checkExample(rule, at, errors, warnings);
}

function checkExample(rule, at, errors, warnings) {
  var lines = rule.example;
  if (!Array.isArray(lines) || lines.length > 20) { errors.push(at + '.example: lista do 20 wierszy.'); return; }
  var constant = [];
  ['amount', 'payee', 'account'].forEach(function (k) {
    var t = rule[k];
    if (typeof t !== 'string' || t === '' || t === '@title') return;
    t.split(REST).join(SLOT).split(SLOT).forEach(function (piece) {
      var c = piece.trim();
      if (c) constant.push(c.toLowerCase());
    });
  });
  lines.forEach(function (line, i) {
    var where = at + '.example[' + (i + 1) + ']';
    if (typeof line !== 'string' || line.length > 240 || CONTROL.test(line)) { errors.push(where + ': tekst do 240 znaków bez znaków sterujących.'); return; }
    var rest = line;
    var label = LINE_LABEL.exec(rest);
    if (label) {
      if (label[0].trim().split(/\s+/).length > 3) warnings.push(where + ': długa etykieta zostaje jawna — sprawdź: „' + label[0] + '”');
      rest = rest.substring(label[0].length);
    }
    constant.forEach(function (c) { rest = removeAll(rest, c); });
    rest = rest.split(HIDDEN).join(' ').split('SKLEP').join(' ');
    var bad = unmaskedDigits(rest);
    if (bad.length) errors.push(where + ': niezamaskowane cyfry (' + bad.join(', ') + '). Udostępnij profil z aplikacji jeszcze raz.');
    var words = rest.split(/\s+/).filter(function (w) {
      return LETTER.test(w) && !WORD_LABEL.test(w) && !isCurrency(w);
    });
    if (words.length) warnings.push(where + ': jawny tekst do przejrzenia: ' + words.join(' '));
  });
}

/** Digit groups of a masked example: zeros, or the fake amount whose digits run 1234567890… */
function unmaskedDigits(text) {
  var bad = [];
  var groups = text.match(/[0-9](?:[0-9 .,'  ]*[0-9])?/g) || [];
  groups.forEach(function (g) {
    var digits = g.replace(/[^0-9]/g, '');
    if (/^0+$/.test(digits)) return;
    var fake = '';
    for (var i = 1; fake.length < digits.length; i++) fake += String(i % 10);
    if (digits !== fake) bad.push(g);
  });
  return bad;
}

function isCurrency(word) {
  var w = word.replace(/[.,;:!?()]+$/g, '').replace(/^[(]+/, '');
  return /^[A-Z]{3}$/.test(w) || /^(zł|zl|kr|Kč|Ft|lei|лв|€|\$|£|US\$|C\$|A\$)$/i.test(w);
}

function removeAll(text, piece) {
  var lower = text.toLowerCase();
  var out = '';
  var from = 0;
  for (var at = lower.indexOf(piece); at >= 0; at = lower.indexOf(piece, from)) {
    out += text.substring(from, at) + ' ';
    from = at + piece.length;
  }
  return out + text.substring(from);
}

function onlyKeys(obj, allowed, where, errors) {
  Object.keys(obj).forEach(function (k) { if (allowed.indexOf(k) < 0) errors.push(where + ': nieznane pole „' + k + '”.'); });
}

function str(obj, key, required, limit, where, errors) {
  if (!(key in obj)) { if (required) errors.push(where + ': pole wymagane.'); return; }
  var v = obj[key];
  if (typeof v !== 'string') { errors.push(where + ': musi być tekstem.'); return; }
  if ((required && !v.trim()) || v.length > limit || CONTROL.test(v)) errors.push(where + ': puste, za długie (> ' + limit + ') albo ze znakami sterującymi.');
}

function choice(rule, key, fallback, options, at, errors) {
  var v = key in rule ? rule[key] : fallback;
  if (options.indexOf(v) < 0) errors.push(at + '.' + key + ': „' + v + '” (dozwolone: ' + options.join(', ') + ').');
}

function isObject(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

/** Markdown for an issue comment or an e-mail reply. */
function report(result) {
  var out = [];
  if (result.ok && !result.warnings.length) out.push('✅ Profil poprawny, przykłady zamaskowane.');
  else if (result.ok) out.push('🟡 Format poprawny; do przejrzenia przez osobę:');
  else out.push('❌ Profil nie może trafić do katalogu:');
  result.errors.forEach(function (e) { out.push('- ' + e); });
  result.warnings.forEach(function (w) { out.push('- ' + w); });
  return out.join('\n');
}

if (typeof module !== 'undefined') {
  module.exports = { extractProfile: extractProfile, validateProfile: validateProfile, report: report, unmaskedDigits: unmaskedDigits,
    FORMAT2_BANK_FIELDS: FORMAT2_BANK_FIELDS };
}
