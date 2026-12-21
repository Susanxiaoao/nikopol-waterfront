# Parallel Nikopol · Everyday Water

A short architectural film and a walk through Nikopol, Ukraine, in the summer of 1912. Follow the waterfront ramp to the Dnipro, visit the bathhouses, or cross to Orlov Island. Eleven historical photographs let you compare the reconstructed views with the surviving images.

![The rescue station and floating bathhouse from the lower bank](docs/phase-d2/after/04.jpg)

## Run locally

Use Node.js 22 or newer and a browser with WebGL 2. Clone the repository and run the following commands.

```sh
git clone https://github.com/Susanxiaoao/nikopol-waterfront.git
cd nikopol-waterfront
npm ci
npm run dev -- --port 5182
```

Open the links below while the server is running. On macOS, after `npm ci`, you can also double-click [Start Nikopol.command](Start%20Nikopol.command). The launcher finds a free port and opens the film.

| Experience | How to begin |
| --- | --- |
| [Everyday Water](http://127.0.0.1:5182/story.html) | Click **Start**. Press **Space** to pause for narration. |
| [Summer 1912](http://127.0.0.1:5182/summer.html) | Double-click the aerial view to walk, or choose a destination under **Travel**. |
| [Photographic comparisons](http://127.0.0.1:5182/docs/camera-fit/index.html) | Compare all eleven scans and their reconstructed views. |
| [Rendering study](http://127.0.0.1:5182/docs/phase-d2/index.html) | Compare five views at matching camera positions. |

Move with **WASD**, look with the mouse, hold **Shift** to run and press **Esc** to release the pointer. Press **E** at a photograph marker, **F** at the boat landing or **B** at a bathing deck. **R** returns to the lower bank.

## Research and presentation

- [Game brief, evidence, controls and technical handoff](Nikopol_Game_Brief.md)
- [Full presentation script](docs/presentation-script.md) and [timed film narration](docs/part-c-script.md)

## Build and verify

`npm run build` type-checks the project and builds the game in `dist/`. The comparison studies under `docs/` are available through the development server. With Chrome installed and that server running, check the historical views from a second terminal.

```sh
node scripts/validate-summer-comparison.mjs http://127.0.0.1:5182
```

The browser uses paired JSON and binary exports under `public/assets/models/`. Keep the waterfront pair alongside the summer model because the moving rental boat uses both. The editable Rhino masters, original research folders and old review outputs are kept locally. All assets needed for playback are included.

The historical scans and map are supplied research materials. See the [photograph catalogue](src/data/photos.json) and [cape supplement](src/data/summer-photos.json) for credits and source notes. Check the source permissions before reusing these materials.
