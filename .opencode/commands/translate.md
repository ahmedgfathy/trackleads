---
description: Extract all user-facing text and translate the whole project to English (en) and Egyptian Arabic (ar)
---

Internationalize this project into exactly 2 languages:

- `en` — English (default language)
- `ar` — Arabic, Egyptian dialect (اللهجة العامية المصرية) — second language

Steps:

1. **Set up i18n if it doesn't exist yet** (it usually won't on first run):
   - Create `messages/en.json` and `messages/ar.json` as the translation dictionaries, with nested keys organized by page/feature (e.g. `home.title`, `nav.dashboard`).
   - Create a lightweight translation helper under `lib/i18n/` (React context + `useTranslation()` hook + language provider). No extra npm dependencies unless one is already installed.
   - Wrap the root layout with the language provider.
   - Add a small language switcher (EN / ع) in the header, default to `en`, persist the choice in `localStorage`.
2. **Scan the project** (`app/`, `components/`, and any other source folders) for hardcoded user-facing strings in `.tsx`/`.ts` files: headings, buttons, labels, placeholders, alt texts, meta titles/descriptions, empty states, toasts. Ignore code identifiers, class names, URLs, API paths, and other technical strings.
3. **Replace** each hardcoded string with a translation key accessed through the helper (e.g. `t("home.title")`).
4. **Fill both dictionaries**: `messages/en.json` with the English source strings, `messages/ar.json` with natural Egyptian Arabic translations. Keep technical/brand terms in English where that sounds natural to an Egyptian user. Use proper Arabic script with correct right-to-left text.
5. **Verify** with `npm run build` — it must compile with no errors.
6. **Report**: how many strings were extracted, which files changed, and how to switch languages.

If translation files already exist, only find NEW untranslated strings, add their keys to both dictionaries, and translate them.

Note: the shell may not have `node`/`npm` on PATH. If a command is not recognized, refresh PATH first:

```powershell
$env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")
```
