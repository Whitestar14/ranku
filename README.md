![Ranku banner](./public/banner.png)

# Ranku - modern anime ranking app

Ranku is a local-first board for ranking anime, supporting three configurable layouts (grid, ordered list and a tier list) and a shared library for storing poster images reusable across projects. It's built to be a streamlined yet functional alternative to building 3x3 grids or creating seasonal anime listings without having to reach for an image editor.

Everything is stored in your browser.

[Website](https://tryranku.vercel.app) | [Contributing](#contributions)

## Features

![Ranku demo](./public/demo.gif)

- Three board layouts of a grid up to 50 x 20, an ordered list, and a tier list
- A shared image library with collections, multi-select, bulk move/delete, and drag-and-drop in both directions between the library and any board
- Poster and cover search across anime, manga and characters on MyAnimeList and AniList, with automatic fallback when one is down or slow
- Per-tile crop and adjust
- Export to PNG / JPG at 1x, 2x or 3x, padded or trimmed to the board, or copy the board to the clipboard
- A blend of iOS-inspired design with some 8-bit aesthetics (I don't own an iOS device and so this is mostly guided by Medium articles and very loosely on Apple's HIG, therefore expect some roughness around the edges)
- Works as an installable PWA (Search does not work offline).
- Designed with mobile in mind

## Development

### Installation

```bash
pnpm install
```

### Starting the dev server

```bash
pnpm dev # http://localhost:3000
```

### Building

```bash
pnpm build
```

### Linting + Testing

```bash
pnpm lint # oxlint for quick iteration
pnpm typecheck # typecheck
pnpm format # prettier
pnpm test # testing
```

The Flask app in `backend/` holds the old image and metadata proxy that you can wire yourself if you want to integrate a provider that needs to bypass CORS.

## Requirements

React 19, TypeScript, Zundo, Zustand, idb-kevyal, TailwindCSS 4, Motion, dnd-kit, and html-to-image.

## FAQs

> My exported images have no padding/margins at the sides

The `frame` is currently set to `trim` in the export modal. Set it to `padded` to keep the board's margin around the work.

> Scrolling/modal opening/app interaction can feel laggy and unresponsive

If you're on a low-end device, disabling the Surface grain and glass effects found at `Projects > Settings > Surface Grain Effect` and `Projects > Settings > Blur & Transparency` might help improve performance.

> I set board corners to rounded in my grid view project, but the board doesn't reflect the change.

Board corners will only work in grid view if you have the image `gap` and `image radius` set to `0`.

> There are one or more blank tiles in the board of the exported image

This is definitely not intended behavior and is likely caused by caching issues (posters sourced from anilist may not appear in the exported image if you're offline) or an unresponsive provider and can be solved by a page reload. If it remains a persistent issue, please do open an [issue](https://github.com/Whitestar14/ranku/issues).

> Why is it called "Ranku"?

I didn't like the original candidate "anigrid" -- which is just the token magic identifier ("ani") + the product ("rank") -- because it sounded generic and also a bit misleading for what was increasingly becoming more than just a basic app for ranking with grids. A quick google search for "rankr" -- the first candidate I considered after -- informed me that the name, and every other name related to "ranks" or "grids" was likely already used by a database search service or a CRM. I wanted a name that made it immediately recognizable what the project was and what demographic it was tailored for, so I wanted to at least keep "rank" in the final name.

Then I reached out and realized that if you add a "u", "ota-" or "-senpai" to any word, it turns it Japanese. So that's what I did.

## Contributions

If you have a bug you want to fix or a feature you want to add, feel free to create a PR. All contributions are welcome.

## License

MIT

Built with &#x2764; and maintained by [Whitestar14](https://github.com/Whitestar14).
