# RPG Toolkit

A lightweight, mobile-first toolkit for tabletop and solo role-playing games. Built with vanilla TypeScript, HTML, CSS and Vite, without a backend or UI framework.

[Open RPG Toolkit on GitHub Pages](https://actii.github.io/rpg_toolkit/)

## Features

- **Dice:** pick an illustrated D4, D6, D8, D10, D12, D20 or D100, or enter a custom die with 2–1,000 faces. Roll multiple dice with a modifier and expand any of the last 200 rolls to view the face counts and individual results.
- **Playing cards:** illustrated 52-card deck with optional jokers; draw, discard, shuffle remaining cards, recycle discards and reset.
- **Tarot:** illustrated 78-card Rider–Waite–Smith deck, optional Major Arcana-only mode and visibly reversed cards, with independent deck state.
- **Appearance:** follows the system theme by default. Choose Light or Dark to save a preference on this browser.
- **Mobile:** bottom navigation and touch-friendly controls.
- **Persistence:** dice history and deck state are stored locally in the browser. No account or server-side storage is required.
- **PWA:** installation manifest and offline caching are implemented; installation and offline behavior still need verification on target devices.

## Local development

Use Node.js 22.12+ (or another version supported by Vite 7).

```sh
npm install
npm run dev
```

## Production build

```sh
npm run build
npm run preview
```

The build command checks TypeScript and generates the static site in `dist/`.

## Deployment

The [GitHub Pages workflow](.github/workflows/pages.yml) builds and publishes the app.

## Install on a phone

Open the GitHub Pages link above. On iPhone, use Safari's Share menu and Add to Home Screen. On Android, use the browser's Install app or Add to Home screen option when available. Offline use requires a successful initial online load and service worker installation.

## Privacy

Local data is specific to each browser and can be lost if site storage is cleared.

## Project structure

- `index.html` — application entry point
- `src/main.ts` — dice, decks, persistence and interface logic
- `src/style.css` — responsive styling
- `public/` — PWA manifest, icon and service worker

## Status

Initial implementation. Production build, device compatibility and offline behavior have not yet been verified.

## Artwork

- Dice illustrations from [Fantasy Dices Pack by Aeynit](https://opengameart.org/content/fantasy-dices-pack), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The images were resized, two D10 illustrations were combined for D100, and the D20 artwork was used for the app icon.

- Playing cards by Byron Knoll, released into the public domain and repackaged in [Vector Playing Cards](https://github.com/notpeter/Vector-Playing-Cards).
- Rider–Waite–Smith tarot illustrated by Pamela Colman Smith, first published in 1909. Public-domain deck artwork from the [TarotCards archive](https://github.com/mixvlad/TarotCards/tree/main/tarot/rider-waite), which credits [Steve P.’s Pam–A scans](https://steve-p.org/cards/RWSa.html).

The app ships optimized WebP copies of both decks and caches them for offline play.
