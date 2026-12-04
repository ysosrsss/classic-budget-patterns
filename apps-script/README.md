# E-mail → issue (Google Apps Script)

Runs in the project's Gmail account, every 15 minutes, without a server.

1. Open https://script.google.com while signed in to the project account → **New project**, name it
   `profile-inbox`.
2. Paste [Code.gs](Code.gs) as `Code.gs`. Add a file **validate.gs** and paste [../tools/validate.js](../tools/validate.js)
   (the same file the GitHub check uses).
3. Create a token: GitHub → Settings → Developer settings → Fine-grained tokens → **Generate new token**.
   Repository access: *Only select repositories* → `classic-budget-patterns`. Permissions: *Issues: Read and write*.
   Expiration: 1 year (set a reminder).
4. In the script: **Project Settings → Script properties → Add**: `GITHUB_TOKEN` = the token.
5. Choose `setup` in the toolbar and **Run**. Allow access to Gmail and to external services.
6. Test: send a profile from another address to `classicbudgetplus+wzory@gmail.com`, then run `processInbox`
   (or wait 15 minutes). An issue and a reply should appear.

When `tools/validate.js` changes, paste it into `validate.gs` again.
