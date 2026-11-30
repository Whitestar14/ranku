![Ranku banner](./public/banner.png)

# Ranku - modern anime ranking app

Ranku is a local-first board for ranking anime supporting three layouts (grid, ordered list and a tier list) and a shared library of images for storing posters across projects. It's built to be an easy alternative to building 3x3 grids or creating seasonal anime listings without having to reach for an image editor.

Everything is stored in your browser.

[Website](https://tryranku.vercel.app) | [Contributing](#contributions)

## Capabilities

![Ranku demo](./public/demo.gif)

- Three board layouts of a grid up to 50 x 20, an ordered list, and a tier list
- A shared image library with collections, multi-select, bulk move/delete, and drag-and-drop in both directions between the library and any board
- Poster and cover search across anime, manga and characters on MyAnimeList (through Tenrai) and AniList, with automatic fallback when one is down or slow
- Per-tile crop and adjust
- Export to PNG or JPG at 1x, 2x or 3x, padded or trimmed to the artwork, or copy the board to the clipboard
- A blend of iOS-inspired design with some 8-bit aesthetics (I don't own an iOS device and so this is mostly guided by Medium articles and very loosely on Apple's HIG, therefore expect some roughness around the edges)
- Designed with mobile in mind

## Development

```bash
pnpm install
pnpm dev      # http://localhost:3000
pnpm build
pnpm test
```

The Flask app in `backend/` holds the old image and metadata proxy that you can wire yourself if you want to integrate a provider that needs to bypass CORS. The Jikan API was why it exists in the first place but since migratng to Tenrai, both poviders serve with the CORS headers.

## FAQs

> My exported images have no padding/margins at the sides

The `frame` is currently set to `trim` in the export modal. Set it to `padded` to keep the board's margin around the work.

> Scrolling is laggy and often unresponsive

If you're on a low-end device, disabling the SVG grain effect and glass effects might help improve performance

> The images in the exported file are replaced with blanks/green tints

This is definitely not intended behavior and if this occurs, please open an [issue](https://github.com/Whitestar14/ranku/issues). In the meanwhile, try sourcing your images from another provider and see if it still exhibits the same behavior.

## Requirements

React 19, TypeScript, Zustand, TailwindCSS 4, Motion, dnd-kit, and html-to-image.

## Contributions

If you have a bug you want to fix or a feature you want to add, feel free to create a PR. All contributions are welcome.

## License

MIT

Built with &#x2764; and maintained by [Whitestar14](https://github.com/Whitestar14).
