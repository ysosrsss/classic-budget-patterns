/**
 * Profiles sent by e-mail → GitHub issues in the public catalog repository.
 *
 * Install (once, in the project's Gmail account):
 *  1. script.google.com → New project. Paste this file as Code.gs and tools/validate.js as validate.gs.
 *  2. Project Settings → Script properties: GITHUB_TOKEN = fine-grained token limited to this one repository,
 *     permission "Issues: Read and write" only.
 *  3. Run setup() once and allow access to Gmail and external requests. It adds the Gmail labels and a trigger
 *     that runs processInbox() every 15 minutes.
 *
 * What it does with a message sent to ADDRESS:
 *  - finds the profile (text between the outer braces, or an attached .json/.txt file);
 *  - checks it with validate.gs (format and masked examples);
 *  - correct → issue with the profile and the result, reply with the link; the sender's address is never published;
 *  - unmasked digits or wrong format → no issue, reply with what to fix;
 *  - no profile at all → label only, no reply (spam gets no answer).
 */

var REPO = 'ysosrsss/classic-budget-patterns';
var ADDRESS = 'classicbudgetplus+wzory@gmail.com';
var DONE = 'wzory/przetworzone';
var REJECTED = 'wzory/odrzucone';
var BATCH = 10;

function setup() {
  [DONE, REJECTED].forEach(function (name) {
    if (!GmailApp.getUserLabelByName(name)) GmailApp.createLabel(name);
  });
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'processInbox') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('processInbox').timeBased().everyMinutes(15).create();
}

function processInbox() {
  var token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) throw new Error('Brak GITHUB_TOKEN we właściwościach skryptu.');
  var done = GmailApp.getUserLabelByName(DONE);
  var rejected = GmailApp.getUserLabelByName(REJECTED);
  var query = 'to:' + ADDRESS + ' -label:' + DONE.replace('/', '-') + ' -label:' + REJECTED.replace('/', '-') + ' newer_than:30d';
  GmailApp.search(query, 0, BATCH).forEach(function (thread) {
    var message = thread.getMessages()[0];
    var text = profileText(message);
    if (text === null) {
      thread.addLabel(rejected);
      return;
    }
    var result = validateProfile(text);
    if (!result.ok) {
      message.reply('Dziękujemy za profil. Nie możemy go dodać do katalogu:\n\n' + report(result)
        + '\n\nUdostępnij profil z aplikacji jeszcze raz (Profile powiadomień → profil → Udostępnij lub zapisz profil…).');
      thread.addLabel(rejected);
      return;
    }
    var issue = createIssue(token, result, message.getSubject());
    message.reply('Dziękujemy! Profil trafił do przejrzenia: ' + issue.html_url
      + '\n\nTwój adres e-mail nie jest publikowany.\n\n' + report(result));
    thread.addLabel(done);
  });
}

/** The pasted text, else the first attached .json or .txt file. */
function profileText(message) {
  var found = extractProfile(message.getPlainBody() || '');
  if (found) return found;
  var files = message.getAttachments();
  for (var i = 0; i < files.length; i++) {
    var name = files[i].getName().toLowerCase();
    if (!/\.(json|txt)$/.test(name) || files[i].getSize() > 65536) continue;
    found = extractProfile(files[i].getDataAsString('UTF-8'));
    if (found) return found;
  }
  return null;
}

function createIssue(token, result, subject) {
  var p = result.profile;
  // Only the checked profile goes public; nothing from the e-mail except a trimmed subject as a note.
  var note = String(subject || '').replace(/[\r\n]/g, ' ').substring(0, 120);
  var body = '### Profil (JSON)\n\n```json\n' + JSON.stringify(p, null, 2) + '\n```\n\n'
    + '### Źródło\n\nZgłoszenie e-mailem' + (note ? ' (temat: ' + note + ')' : '') + '. Adres nadawcy nie jest publikowany.\n\n'
    + '### Sprawdzenie\n\n' + report(result);
  var response = UrlFetchApp.fetch('https://api.github.com/repos/' + REPO + '/issues', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' },
    payload: JSON.stringify({ title: 'Wzór: ' + p.name + ' (' + p['package'] + ')', body: body, labels: ['notification-profile', 'e-mail'] }),
    muteHttpExceptions: true
  });
  if (response.getResponseCode() !== 201) throw new Error('GitHub ' + response.getResponseCode() + ': ' + response.getContentText().substring(0, 300));
  return JSON.parse(response.getContentText());
}
