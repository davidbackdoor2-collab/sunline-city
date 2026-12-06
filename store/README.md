# Side Door

An unofficial app store for the web apps and games we build. Open it in Safari on an iPhone, add it to the Home Screen, and every project in the catalog is one tap away.

**Store:** https://davidbackdoor2-collab.github.io/sunline-city/store/

## What it does

- Lists every app in `apps.json`, with a featured card, screenshots, What's New and version history.
- **Get** downloads the app onto the phone: its page plus every script, style, font and image it uses, with a progress ring (tap it to stop). Downloaded apps work offline.
- **Open** runs the app full screen inside the store. A floating button (drag it anywhere) brings back the menu: back to the store, restart, or add to Home Screen.
- **Update** appears when the catalog has a newer version than the one downloaded; it downloads the new copy and drops the old one.
- **Delete App** on an app's page frees the space. Saved progress stays.
- **Add to Home Screen** walks you through giving any app its own icon.
- The store itself opens offline too.

iPhones only install native apps through Apple, so these are web apps: nothing to sign or renew every 7 days.

### How downloads work

`store.js` fetches the app's page, reads it for the files it loads (scripts, stylesheets, the fonts inside them, icons, images) and saves everything in Cache Storage under `sidedoor-app:<id>:<stamp>`. `sw.js` then serves the app from `store/app/<id>/`, answering every request from that cache, including scripts and fonts from CDNs. Anything the app loads later that wasn't found up front is saved the first time it's used online. If an app loads files from code (for example `fetch('levels.json')`), list them in `files` so they're downloaded with it.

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
- `files` (optional): extra files the app loads from code, relative to its `url`.
- Set `"embed": false` for a site that refuses to run inside another page; it isn't downloaded and Open goes straight to it.
- Only one app should be `"featured": true`; it gets the big card at the top.

Apps on the same `github.io` address as the store work best. Apps from other sites download too, as long as those sites allow it.

On iPhone, each Home Screen app keeps its own saved data: progress made inside Side Door, in Safari, and from an app's own Home Screen icon are three separate saves.
