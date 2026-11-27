# Gmail Hovercard Expander

A Chrome extension (Manifest V3) that expands the Gmail contact hovercard to show more of long names and email addresses.

## What it does

When you hover over a contact in Gmail, a small card appears with the contact's details. By default, long names and email addresses in that card are truncated. This extension:

- Widens the hovercard as needed, from 340px up to 600px.
- Shows more of long names and addresses, up to the available width.
- Keeps the card's width stable when the copy button appears over the email address.

The extension only runs on `mail.google.com` and on the Google Contacts hovercard widget, and it does not collect or send any data.

The `management` permission lets the extension resume on already-open Gmail tabs when it is re-enabled. Disabling or uninstalling it restores the original hovercard styling.

## Installation

1. Clone or download this repository.
2. Open `chrome://extensions` in Chrome (or any Chromium-based browser).
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the `src` folder.
5. Open Gmail and hover over a contact.

## Project structure

```text
src/
├── manifest.json        # Extension manifest (MV3) and content script config
├── content.js           # Logic that resizes the hovercard and expands its text
├── content.css          # Styles applied inside the hovercard frame
├── icons/               # Extension icons (16, 32, 48, 128 px)
└── _locales/
    ├── en/messages.json     # English strings
    └── pt_BR/messages.json  # Portuguese (Brazil) strings
```

## Localization

The extension name and description are available in English and Portuguese (Brazil), following Chrome's locale settings.

## Author

Armindo Gomes
