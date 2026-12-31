# Globe line

Shows what a line on the globe looks like on a flat map.

**[Try the live demo](https://beomseoklee.github.io/globe-to-flat-map/)**

![London to Vancouver: the line curves up over Greenland on the flat map](docs/london-vancouver.png)

Click two places on the globe, then **Show in the flat map**. The direct
(great-circle) line between them usually looks curved there. Drag the flat map
sideways if the line is split at its edge.

Los Angeles to Tokyo, after dragging the flat map to centre the Pacific:

![Los Angeles to Tokyo: one unbroken line across the Pacific](docs/los-angeles-tokyo.png)

## Run it

```bash
npm install
npm run dev
```

## Test and build

```bash
npm test
npm run build
```

`npm run build` checks the types and writes a static site to `dist/`. Every push
to `main` tests, builds and deploys it to GitHub Pages.

## Map data

Country shapes come from [Natural Earth](https://www.naturalearthdata.com/)
through the [world-atlas](https://github.com/topojson/world-atlas) package, and
[d3-geo](https://d3js.org/d3-geo) draws them. The data is bundled, so the app
uses no online map service.
