# Classic Budget Plus: notification profiles

A catalog of bank notification profiles for Classic Budget Plus. Each profile teaches the app how to read the
transaction notifications of one bank or payment app: amount, payee and account. The app is an independent set of
patches for the YNAB Classic Android companion and is not affiliated with YNAB.

Katalog profili powiadomień banków dla Classic Budget Plus. Profil uczy aplikację odczytywać powiadomienia o
transakcjach jednego banku lub aplikacji płatniczej: kwotę, płatnika i konto.

## Catalog / Katalog

| Profile | App package | Status |
|---|---|---|
| [Erste Bank Polska · aplikacja Erste](profiles/pl/erste.json) | `pl.bzwbk.bzwbk24` | from description / z opisu |
| [PKO Bank Polski · IKO](profiles/pl/iko.json) | `pl.pkobp.iko` | from description / z opisu |
| [Revolut · płatności po polsku](profiles/pl/revolut-pl.json) | `com.revolut.revolut` | from description / z opisu |

In the app (Classic Budget Plus 1.0.5 and later): **Notification profiles → Browse the profile catalog…** lists these
profiles, installed bank apps first, and imports the one you pick. The list comes from
[profiles/index.json](profiles/index.json), written by `node tools/index.js`; `node tools/test/run.js` checks it.

A file named `<name>-f2.json` is a newer version of `<name>.json` that uses fields only Classic Budget Plus 1.0.6 and
later read (for example `remittancePayeeStrip`, which removes the country code the bank glues to a shop name). The
index lists it under `variants` of `<name>.json`: 1.0.6 imports the `-f2` file, 1.0.5 keeps importing `<name>.json`.
`<name>-f3.json` needs 1.0.8-dev.1 or later (an account masked with a single `*`, as in Erste: `z konta *1234`).

PL: w aplikacji (od 1.0.5) **Profile powiadomień → Przeglądaj katalog profili…** pokazuje te profile, najpierw
zainstalowane aplikacje banków, i importuje wybrany.

- **checked / sprawdzony**: confirmed with real notifications on a phone.
- **described / z opisu**: written from a description of the notification layout and not confirmed yet.

Every imported profile starts switched off. After you switch it on, the first recognized transaction in
**Do przejrzenia** asks you to confirm the amount, payee and account.

Każdy zaimportowany profil zaczyna wyłączony. Po włączeniu pierwsza rozpoznana operacja w **Do przejrzenia** pyta,
czy kwota, płatnik i konto się zgadzają.

## Add your bank / Dodaj swój bank

1. In the app: **Notification profiles → Learn from a notification…**, then mark the amount and the payee.
2. **Your profile → Share or save the profile…** shows exactly what leaves the phone. Examples keep only the layout:
   amounts become 12,34, shops become SKLEP, accounts and other numbers become zeros, other text becomes ▒▒▒.
3. Send it in one of two ways:
   - [open an issue with the form](../../issues/new?template=notification-profile.yml) and paste the text, or
   - e-mail it to **classicbudgetplus+wzory@gmail.com** (text in the message or an attached file). A script checks
     it and opens the issue for you; your address is never published.

PL: w aplikacji **Profile powiadomień → Naucz z powiadomienia…**, potem **Udostępnij lub zapisz profil…** i wyślij
formularzem albo e-mailem na **classicbudgetplus+wzory@gmail.com**.

Every issue is checked automatically ([tools/validate.js](tools/validate.js)): format and masking. A person reviews
it before it joins the catalog.

## Privacy / Prywatność

Do not paste notifications themselves, only the profile shared by the app. If an issue contains real amounts or
account numbers, the check closes it and the maintainer deletes it.

## License / Licencja

Profiles and tools: [CC0 1.0](LICENSE) (public domain). Profiles are written for this catalog; do not copy rules from
other projects without a compatible license.
