# Security Policy

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Report it privately through GitHub instead: go to the **Security** tab of this repository and click
**Report a vulnerability** ([direct link](https://github.com/jozeta/ext-yt-scroll-skip/security/advisories/new)).
Include what you found, how to reproduce it, and the impact you expect.

This is a personal project maintained in spare time. You can expect an acknowledgement within a
week. Fixes are released as soon as practical, and you'll be credited in the advisory unless you
prefer otherwise.

## Scope

Any issue that could compromise the security or privacy of people who use this project.

## Supported versions

Only the latest version on the `main` branch receives security fixes.

## Threat model

### Assets

- The user's settings in `chrome.storage.sync` (skip lengths, toggles). Low sensitivity, but their
  integrity decides how the extension behaves.
- The user's YouTube session and playback state: the extension runs inside YouTube pages and could
  misuse that access if compromised. It holds no credentials, tokens or personal data.

### Untrusted input

- The YouTube page DOM and its player API, read by `content.js` and `page-bridge.js` (element
  lookups, `video.seekable`, `currentSrc`, player state).
- Wheel events and their deltas, which come from the page and the user's hardware.
- Values in `chrome.storage.sync` (synced from other devices, editable by the user), read by
  `content.js`, `options.js` and `background.js`.
- Page-world scripts can dispatch their own `yss-command` events or write `data-yss-result`.

### Trust boundaries

- Page (MAIN world) to extension (isolated world): `page-bridge.js` runs in the page's world and
  talks to `content.js` only through a cancelable `yss-command` CustomEvent (JSON string) and a
  `data-yss-result` attribute. Anything in the page can forge or read these, so `content.js` must
  treat the result as untrusted.
- Extension pages (`options.html`, background) are separate from page content and have no access to
  it. Their CSP is `script-src 'self'; object-src 'self'; require-trusted-types-for 'script'`.
- There is no network access and no message passing from web pages to the background.

### Top risks

- Page scripts forging bridge events or results: only strings cross the boundary and the actions
  are limited to seek, volume and speed on the player. The result is not strictly schema-validated
  today; `content.js` falls back to setting the `<video>` directly.
- XSS in extension pages: `options.html` and `options.js` use no HTML sinks, the manifest CSP forbids
  inline script and requires Trusted Types, and ESLint (`no-unsanitized`) fails CI on unsafe sinks.
  The content script builds the toast with `createElement` and `textContent` only.
- Overbroad permissions: the only API permission is `storage`; host access is limited to four
  YouTube origins through content-script matches, listed in `.claude-standards`.
- Tampered or out-of-range stored settings: `options.js` rejects out-of-range values when saving;
  `content.js` clamps seeks to `video.seekable`. Values arriving from sync are not separately
  validated on read, which is a known gap.
- Supply chain: no runtime dependencies; dev tooling is checked by `npm audit`, gitleaks and
  Semgrep in `.github/workflows/security.yml`.
