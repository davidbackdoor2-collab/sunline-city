# Side Door

An unofficial app store for the web apps and games we build. Open it in Safari on an iPhone, add it to the Home Screen, and every project in the catalog is one tap away.

**Store:** https://davidbackdoor2-collab.github.io/sunline-city/store/

## What it does

- Lists every app in `apps.json`, with a featured card, screenshots, What's New and version history.
- **Open** runs the app full screen inside the store. A floating button (drag it anywhere) brings back the menu: back to the store, restart, or add to Home Screen.
- **Add to Home Screen** walks you through giving any app its own icon.
- Shows an **Update** badge when an app has a newer version than the one you last opened.
- Works offline once it has been opened (the store itself; each app needs its own connection).

iPhones only install native apps through Apple, so these are web apps: no download, nothing to sign or renew every 7 days.

## Adding an app

Add an entry to the `apps` list in `apps.json`:

```json
{
  "id": "my-app",
  "name": "My App",
  "subtitle": "One line about it",
  "category": "Game",
  "url": "https://davidbackdoor2-collab.github.io/my-app/",
  "icon": "apps/my-app/icon.png",
  "color": "#3366ff",
  "hero": "apps/my-app/hero.jpg",
  "featured": false,
  "orientation": "landscape",
  "screenshots": ["apps/my-app/shot-1.jpg"],
  "facts": [{ "label": "Category", "value": "Game" }],
  "description": ["First paragraph.", "Second paragraph."],
  "source": "https://github.com/davidbackdoor2-collab/my-app",
  "versions": [
    { "version": "1.0", "date": "2026-12-06", "notes": ["First release."] }
  ]
}
```

- `id`, `name` and `url` are required. Paths are relative to `apps.json`.
- Put the newest version first in `versions`. Adding a version is what lights up the Update badge.
- Icons: a square PNG, at least 256×256, no rounded corners (the store rounds them).
- Screenshots: 16:9 JPEGs, about 1280×720.
- Set `"embed": false` for a site that refuses to run inside another page; Open then goes straight to it.
- Only one app should be `"featured": true`; it gets the big card at the top.

Apps on the same `github.io` address as the store work best: they open inside it, and their saved progress is shared between the store and the Home Screen icon.
