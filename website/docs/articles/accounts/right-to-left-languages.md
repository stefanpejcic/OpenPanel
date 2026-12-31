---
sidebar_label: "Right-to-Left Languages"
description: "How OpenPanel shows Arabic and other right-to-left languages, how the direction is detected from each user's language, and what themes need for it."
---

# Right-to-Left (RTL) Languages

OpenPanel mirrors its interface for languages written from right to left, such as Arabic. There is nothing to turn on: the direction comes from the language each user works in.

:::info
This works from OpenPanel **2.1.4**. Older versions had a `dir` option in `openpanel.config` that changed the direction for the whole server. It is no longer used, and the update removes it.
:::

## Turn it on

Install Arabic from **OpenAdmin > Settings > Locales**, or from the terminal:

```bash
opencli locale ar-sa
```

Users then pick **العربية** on the login page or under **Account > Language**, and the page opens from right to left. Users who stay on another language see no change.

To make Arabic the language of everyone who hasn't picked one, set it as the [default locale](/docs/articles/accounts/default-user-locales/):

```bash
echo ar > /etc/openpanel/openpanel/default_locale
```

## How the direction is detected

OpenPanel first finds the language of the user, the first of these that is set:

1. the language picked on the login page or under **Account > Language**, kept for the session
2. the language saved for the account
3. the language of the browser, if it is installed on the server
4. the default locale of the server
5. English

It then looks only at the language part of the code, so `ar`, `ar-sa` and `ar-eg` are the same. These languages are shown from right to left:

| Code | Language |
|---|---|
| `ar` | Arabic |
| `fa` | Persian |
| `he` | Hebrew |
| `ur` | Urdu |
| `ps` | Pashto |
| `ckb` | Central Kurdish |
| `ug` | Uyghur |
| `yi` | Yiddish |
| `dv` | Dhivehi |

Every other language is shown from left to right. Only Arabic is translated for now. If you [add a translation](/docs/admin/settings/locales/#create-a-locale) for another language from the table, its direction already works.

## What changes on the page

- The menu is on the right, and text, tables and forms start from the right.
- Arrows for back and next point the other way.
- File paths, commands, code, logs, the terminal and the editors stay left to right.

To check which direction a page has, open the developer tools of your browser. The first element is `<html lang="ar" dir="rtl">` for Arabic and `dir="ltr"` for other languages.

## Custom themes

A [theme](/docs/articles/dev-experience/openpanel-themes/) with its own `base.html` gets the direction in `.PanelDir`. It has to pass it to the page and load the mirrored stylesheet:

```html
<html lang="{{.Lang}}" dir="{{.PanelDir}}">
<link rel="stylesheet" href="{{if eq .PanelDir "rtl"}}{{static "dist/output.rtl.css"}}{{else}}{{static "dist/output.css"}}{{end}}">
```

In the theme's own CSS use `margin-inline-start`, `padding-inline-end` and `text-align: start` in place of left and right, so the same file works in both directions.
