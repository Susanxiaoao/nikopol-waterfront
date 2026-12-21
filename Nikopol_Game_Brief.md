# A Waterfront That Could Have Been

**Nikopol · Everyday Water**  
Studio 5 · Architectural research · Nikopol, Ukraine · Updated 18 December 2026

> What might people do along the Dnipro today if the Kakhovka Dam had never been built and war had spared the waterfront?

The story follows a hospital patient down a ramp shared with water carts. The Dnipro floods the lower bank in spring and recedes in autumn. Decades later, the reservoir covers the old bank. After the film, visitors can retrace the bank in summer 1912, cross to Orlov Island and compare the reconstruction with historical photographs.

**Current state.** The story now runs 2 minutes 37 seconds with 17 short lines for live narration. The v11 summer walk includes the D2 rendering upgrade, separate lenses for all 11 photographs, a smoother bank, the photo return fix and the extended oblique ryazh. The proposed present-day design remains in the printed drawings.

[Play the story](http://127.0.0.1:5182/story.html) · [Explore Summer 1912](http://127.0.0.1:5182/summer.html) · [Compare five D2 views](docs/phase-d2/index.html) · [Compare the 11 historical views](docs/camera-fit/index.html)

## Start the game

From the project folder, run `npm ci` once after cloning. On macOS, double-click [Start Nikopol.command](Start%20Nikopol.command). Keep its Terminal window open. The launcher checks ports 5173 through 5182, opening an existing final-project session or starting one on a free port. The links above use the tested port, 5182. If the launcher chooses another port, use the address it prints.

| To do this | Use |
| --- | --- |
| Present the project | Open `/story.html` or `/` and click **Start**. The story plays automatically with sound. Press **Space** to pause or resume, including during the closing questions. Move the mouse to reveal the playback controls. |
| Enter the historical waterfront | At the end, choose **Explore Summer 1912**. **Replay Story** returns to Room A. The menu waits for a choice. |
| Go straight to the walk | Open `/summer.html`. It starts above the rescue station. Double-click the scene for the lower-bank start, choose a travel destination or open a numbered photograph. |
| Recover from a story loading error | Try **Retry**. If that fails, open `/summer.html` directly. The failure panel's Explore link currently points to `/`, which opens the story again. |
| Inspect the earlier submission | `/midterm.html` opens the v09 study. The current exploration uses the v11 masterplan. |

![Summer 1912 game view from the bank, with the rescue station on stilts and a timber walkway leading to the open bathhouse pool](docs/phase-d2/after/04.jpg)

*The rescue station and bathhouse from the lower bank. This is a browser capture of the reconstructed waterfront.*

## Part I · Witness

[Read the rehearsal sheet](docs/part-c-script.md) · [Edit the timed script](src/story/script.ts)

Read only the large lines. The small dates give the audience historical context. Each sentence fits a pace of 90 words per minute with at least one second to spare before it fades. Leave the freeze, the first view of the mill, the return to the promenade and the final sigh quiet.

The first-person film runs in real time. Its clock drives the camera, eyelids, seasonal activity, water, mill, captions and sound. The patient and the activities are staged interpretations. The audience can watch the entire sequence without steering.

| Story time | What happens |
| --- | --- |
| 0–10 s | Room A starts in darkness. Two blinks reveal the river through the window. |
| 10–29.85 s | The patient rises, leaves the room and follows the hospital frontage along Khersonska Street. |
| 29.85–43.5 s | The camera descends the ramp and settles near the landing. Laundry, swimmers, a bather and a departing boat establish the everyday use of the shore. |
| 43.5–60 s | The default waterfront view is **Photo 3**. Autumn begins at 45 s, with a closer shoreline view from 52 to 60 s. |
| 60–85 s | Snow and ice give way to thaw at 75 s. The second shoreline view runs from 67 to 75 s. Spring water rises from 76 to 88 s. |
| 85–97 s | The historical shipmill floats with the river. At 89 s the camera moves close as the wall, floor and casing fade to reveal the wheel, gears, runner stone and grain flow. |
| 97–109 s | The film returns to **Photo 2**. An automatic fast-forward compresses the seasonal cycle. At 104 s the film cuts to the cathedral. The 1934 date refers to the order to dismantle the Holy Protection Cathedral. |
| 109–125.5 s | The film dates the downstream dam works and shows the rebuilt embankment. The reservoir rises from 120.35 to 125 s. |
| 125.5–139 s | The older patient climbs to the promenade. The camera stays with him and the children from 128.65 to 136.45 s. His close-up fades to black. |
| 139–147 s | “What if the Kakhovka Dam had never been built?” |
| 147–154 s | “What if there had been no war?” |
| 154–157 s | Three seconds of pure black, without text, controls or cursor. The menu appears at 157 s. |

The **Waterfront camera** selector offers Story, Photo 2 and Photo 3 from 43.5 to 85 s. Story follows the authored cuts. These camera names belong to the film. Summer photographs use six-digit archive IDs in a separate model.

The wheel makes one turn in eight seconds, an interpretive speed of 7.5 rpm. Its axis comes from the modeled hubs. The 36-tooth crown gear drives an eight-stave pinion. To inspect the motion, compare the paddle at 89, 91, 93 and 95 s. At 97 s the film cuts away.

[Camera path](src/story/timeline.ts) · [Seasonal staging](src/story/seasons.ts) · [Mill mechanics](src/story/mill.ts) · [Water levels and timing](src/story/reservoir.ts) · [Story controls and captions](src/story/main.ts)

### Water levels and historical interpretation

The film uses **+5.0 m** for spring and **+9.6 m** for the reservoir relative to its modeled low water on Rhino layer 78. Both changes are illustrative. The spoken script omits the measurements. The project’s gauge notes use a separate reference period and baseline.

| Study condition | Elevation above sea level | Difference from the study low |
| --- | ---: | ---: |
| Mean annual low, 1951–1954 | 3.69 m | 0.00 m |
| Mean annual high, 1951–1954 | 8.63 m | +4.94 m |
| Mean reservoir surface, 1966–2020 | 15.67 m | +11.98 m |

The project notes estimate a rise of about 9.7 m from the **mean river** to the **mean reservoir** level. That comparison uses a different starting level. The 1912 waterline remains uncertain. The sequence illustrates how access to the lower route changed. The dam itself was downstream.

[Gauge study, pp. 152–154](https://doi.org/10.2478/jlecol-2024-0014) · [Seasonal account and photographs](https://bizslovo.org/content/index.php/uk/plavni/71-dnipr-plavni/35-charivn-svit-dnipr-plavniv.html)

## Part II · Inhabit Summer 1912

Double-clicking the aerial map starts the walk on the lower bank near the rescue station, at approximately `(−727, 2.06, −848)` in game metres. The exact camera for **328401** is offshore. The guided boat takes visitors through it.

### Controls

| Context | Action |
| --- | --- |
| Aerial map | Drag to orbit, scroll to zoom, right-drag to pan. **Full waterfront** frames the larger site. Double-click to begin walking. |
| Walking | **WASD** or arrow keys move. Move the mouse to look, or drag if the pointer is free. Hold **Shift** to run. **Space** jumps on dry ground. **Speed ×1 / ×6** changes the walking pace. |
| Navigation | **Esc** releases the pointer. **Resume walk** captures it again. **R** returns to the lower-bank start. **Inspect model** and **Aerial map** return to an overhead view. |
| Photographs | Walk to a marker or use **Photo stops → Go to selected stop**. **E** reopens a nearby photograph. In a photo, **Esc** closes the viewer. |
| Bathhouses | Walk through the doorway. **G** assists with a nearby threshold within 3.5 m, favoring the opening in front of you. **B** handles changing and bathing. |
| Boat | **F** boards or disembarks at the landing. Drag to look around. **Esc** pauses the crossing, **Continue journey** resumes it and **Q** returns to the station. **Space** also steps ashore on arrival at Orlov. |
| Orlov beach | **T** sits down or stands up at the beach marker. **Esc** also ends the rest. |

**Travel** offers six destinations. Choose the rescue station for boat rental, the north changing deck, the south bathhouse entrance, Orlov Island beach, the shipmill machinery floor or the Mykytyn Sich promenade.

### Three routes to try

1. **Bank and baths.** Follow the lower path past the rescue station. Cross a timber approach and enter a changing room. Press **B** to store belongings. Use the pool-side door where present, then press **B** at the changing deck or pool edge. After three seconds in the bathing view, press **B** to return and **B** at the changing area to collect belongings. Six pools support this visit. The five southern changing rooms have doors on both sides, so visitors can continue straight to the pool.
2. **Station and island.** Take the guided boat past 328401. The crossing takes 24 seconds each way, excluding pauses. Step ashore, sit on the beach and walk to 335723 for the view back toward town. Return to the landing to board again. Direct travel to Orlov also leaves the boat available for the return.
3. **Promenade and breakwaters.** Climb either bank staircase near 328416 or 328409. Follow the upper pavement, descend the bank and walk out along the oblique ryazh. Farther along the promenade, the long staircase leads to the straight ryazh. At the cape, wade from the sand spit to 331039.

## Historical photographs

The map cards, camera signs, distance prompts, selector and viewer use the same **11 numbered records**. The numbered Rhino locations and the saved directions used for walking stay fixed. The comparison camera has a separate angle and field of view for each print. A player can reach a photograph from the path below its camera.

| Archive ID | Subject or route | Date in project records |
| --- | --- | --- |
| [328870](public/assets/photos/328870.jpg) | Rescue station and bathing houses | 1907–1914 |
| [328401](public/assets/photos/328401.jpg) | Rescue station and Holy Protection Cathedral, seen from the river | 1910–1914 |
| [335723](public/assets/photos/335723.jpg) | Looking back toward Nikopol from Orlov Island | 1910–1914 |
| [328416](public/assets/photos/328416.jpg) | Boat station and freight pier | 1907–1914 |
| [328409](public/assets/photos/328409.jpg) | Paid bathing houses | 1907 |
| [268875](public/assets/photos/268875.jpg) | Town panorama and the oblique ryazh | 1914 |
| [328903](public/assets/photos/328903.jpg) | Straight ryazh and Island of Love | 1914 |
| [268876](public/assets/photos/268876.jpg) | View from the breakwater | Unverified |
| [328898](public/assets/photos/328898.jpg) | Breakwater panorama, identified in the filename as opposite Hotel Voronko | Unverified |
| [331039](public/assets/photos/331039.jpg) | Cape and village of Nikitin Rog, reached through the shallows | Unverified |
| [331043](public/assets/photos/331043.jpg) | View of the cape and village | Unverified |

**Opening a photo.** A photograph opens automatically within **3 m horizontally**, at any elevation. Leaving the 4.5 m radius and allowing a two-second cooldown rearms it. To view it again immediately, press **E** nearby. **Compare with the modeled view** opens the reconstruction at the photograph’s aspect ratio. Drag **Photo overlay** from zero to 100% to bring the scan over the model. **Show historical photograph** brings back the record and selector. The ordinary walking view uses 58° again when you leave.

**How the cameras were fitted.** The Rhino named views supplied a starting lens and a fixed eye. We adjusted heading, pitch and vertical field of view against the scans. In 268875 the bend in the promenade and the diagonal breakwater guide the 21.9° framing. The crest houses remain higher than in the print. In 328416 the station still hides part of the freight pier. Treat the [camera settings](src/summerComparison.ts) as visual estimates. The [comparison sheets](docs/camera-fit/index.html) show each scan alongside the previous 58° view and the refitted image.

**Leaving a photo.** The location depends on the action the visitor takes.

| Action | Where the visitor resumes |
| --- | --- |
| Continue walking after browsing to a different photograph | On supported ground at the displayed stop, facing its saved direction. The walking menu follows that selection. This also works from the aerial gallery. |
| Continue walking without switching during a walk or crossing | At the point where the photo opened, preserving the walker's gaze or the ongoing boat trip. |
| Close photograph or press Esc after browsing | Back at the opening position and view, including the aerial map when applicable. |
| Select 328401 from land and continue | At the rescue station landing. Board to reach the offshore camera. Previewing it at the dock still allows it to open on the crossing. |
| Switch from the boat to a land photograph and continue | The crossing ends at the selected walking destination. Choosing 335723 keeps the return boat on Orlov. |
| Select 331039 and continue | In the shallow water by the sand spit. |

For a quick check, open **328870**, change the viewer to **328409** and press **Continue walking**. You should be beside the paid baths. Repeat the switch and choose **Close photograph** to stay at 328870.

The [main catalogue](src/data/photos.json) and [cape supplement](src/data/summer-photos.json) retain filenames, credits, dates, source links and verification notes. Original scans and thumbnails are local. Opening an external source record requires a connection. Some breakwater names and the hotel association remain disputed. A camera records a viewing position, which can be far from the structure it depicts. Keep the supplied photographs within the recorded project permissions and review credits before publication.

## Geometry and access

The game applies these corrections when it loads the summer model. The original Rhino files remain unchanged.

| Area | Current behavior and implementation |
| --- | --- |
| Bluff and shoreline | The land and road share a smoothed surface near the bank. The slope meets the outer pavement edge, returns to the beach and leaves the stair landings clear. Rendering and walking use the same corrected terrain. [Terrain](src/summerTerrain.ts) |
| Town and cape | Roofs, openings, plinths and chimneys follow the existing massing. The distant skyline beyond the Rhino boundary, extra skiffs, bathhouse trim, shoreline stones, planting and water carrier are interpretations of the prints. [Town](src/summerTown.ts) · [Cape](src/summerCape.ts) |
| Lower bank and upper promenade | Two groups of scrub were cleared from the stair approaches. Both staircases follow the treads and intermediate landings. The upper sidewalk uses the same placement as the visible paving blocks. [Bank walkways](src/summerWalkways.ts) |
| Bathhouses | Six approaches follow the grade of the bank. The north approach is shortened at the shore. Decking and flotation timbers are cut away from the pool openings. Open thresholds connect the changing rooms and pools. [Approaches and pool cuts](src/summerAccess.ts) · [Doors](src/summerDoors.ts) |
| Oblique ryazh | The last section of the stone breakwater continues along its original direction. The bank meets the two edges of the crown about 41 and 52.5 m beyond the old end. The angled termination extends just inside the slope. The sides reach below the water and the full crown is walkable. This join is an interpretive repair to layers 203 and 171. [Geometry](src/summerRyazh.ts) |
| Straight ryazh and cape | The long stair and stone crown form a separate route. A shallow bed at Y = −0.38 m supports wading to 331039 while the summer river remains at Y = −0.10 m. |
| Boats | Hull-shaped masks keep water out of the moored boats and the moving boat. The moving mask follows the hull through turns. [Waterline masks](src/summerWater.ts) |
| Khersonska Street | Two small fills close visible seams between the terrace, curb and retaining wall. They leave the walking surface unchanged. [Street edges](src/scene/summerVerge.ts) |

| Before the ryazh extension | After the extension |
| --- | --- |
| ![The stone breakwater stops short of the bank](docs/ryazh/before.jpg) | ![The stonework continues into the sloping bank](docs/ryazh/after.jpg) |

[See the corrected join from the promenade](docs/ryazh/promenade.jpg)

## Phase D2 · Summer art direction

The aim is a playable historical illustration. Warm morning light catches the railings, roof edges and landing boards. Cooler shade keeps the spaces beneath the structures legible. Contrast falls toward the opposite bank so people, steps and changes in ground level remain readable at walking height.

**SEASON: A Letter to the Future** is the primary visual reference. **Lonely Mountains: Downhill**, **Dordogne** and **Eastshade** inform landscape abstraction, color and atmosphere. The reconstruction uses the imported architecture and an interpretive palette of warm ivory, weathered wood, muted terracotta, sage, olive, pale blue and desaturated turquoise.

| System | What to adjust |
| --- | --- |
| [Summer preset](src/scene/summerLook.ts) | Sun and sky, paint colors, exposure, haze, shadow coverage, weathering, highlight bloom and resolution limits. Future seasons can supply another preset. |
| [Lighting](src/scene/presentation.ts) and [sky](src/scene/summerSky.ts) | Warm directional sunlight, cool ambient light, cloud shading and reflections. A local 2,048 × 2,048 shadow map follows the view. |
| [Finishes](src/scene/summerFinishes.ts) and [materials](src/scene/summerMaterials.ts) | Rhino layers and object labels distinguish bare and painted wood, boardwalks, lime plaster, stone, tile and sheet roofs, glass, soil, sand and grass. Procedural variation follows the model. |
| [Surface normals](src/scene/summerNormals.ts) and [geometry tiles](src/scene/summerTiles.ts) | Smooth curved seams while retaining crisp architectural edges. Split extensive terrain and repeated structures into smaller groups so the renderer can skip hidden areas. |
| [Contact shading](src/scene/summerContact.ts) and [final image](src/scene/summerPrint.ts) | Ground contact, nearby ambient occlusion, atmospheric depth, tone mapping, light grain and selective bloom. Resolution adapts under load. The 30 fps setting is a target. |

[Open the D2 comparison viewer](docs/phase-d2/index.html) for five matched 1440 × 810 captures. The views cover **Photo 2 / 328401**, **Khersonska Street**, **the ramp at eye level**, **the rescue station and baths**, and **the shipmill from the river**. The last four are inspection cameras. The [capture notes](docs/phase-d2/README.md) describe how to reproduce them. The ryazh pair above records a later geometry change.

## Project files and handoff

Paths below are relative to the project root. The editable Rhino files are stored separately from the GitHub repository. Re-exporting the historical scene requires the earlier story master.

The browser runs TypeScript and Three.js through Vite. It reads matching `.json` and `.bin` files under `public/assets/models/`. The supplied exports are sufficient for playback. Rhino and the Python conversion tools are needed only when refreshing the geometry.

| Scene | Rhino source or dependency | Export under `public/assets/models/` |
| --- | --- | --- |
| Historical waterfront and hospital | Use the earlier `story.3dm` whose hash matches the story manifest. Pass its path explicitly to [export_story.py](scripts/export_story.py). | `story/story` |
| Later embankment | [export_embankment.py](scripts/export_embankment.py) reads the Modern layers from `./story.3dm` by default. The embankment manifest has no source hash. | `story/embankment` |
| Working historical mill | `./OLD_SHIPMILL_new.3dm` matches the mill manifest. [export_mill.py](scripts/export_mill.py) separates the moving assembly. | `story/mill` |
| Summer waterfront | `./Nikopol_Waterfront_v11_Masterplan.3dm` feeds [export_summer.py](scripts/export_summer.py). The current export has 211 groups. | `summer1912/world` |
| Moving rental boat | [Summer visits](src/summerVisits.ts) loads the `Boat_04` parts from the earlier waterfront export. Keep this pair with the v11 world. | `waterfront` |

**Before re-exporting**, distinguish the two `story.3dm` files. Their contents differ. The historical scene manifest records 239 uncached mesh or face omissions. Inspect those omissions before claiming full source coverage. The v11 world manifest stores groups, views and pins but no source hash. Preserve the working exports while evaluating a new model.

- Use metre units. Rhino `(x, y, z)` becomes Three.js `(x, z, −y)`. The story and summer scenes have separate origins and cameras.
- For a new summer model, install the [conversion dependencies](requirements-conversion.txt) in a separate Python environment. Run `python scripts/export_summer.py` and then `python scripts/summer_finishes.py` to rebuild the object label ranges. Check geometry and material assignments together.
- Preserve all numbered views. [Summer loading](src/summer.ts) prefers the named view `ID-1` and falls back to `ID`. For example, 328409 uses `328409-1`. The photo camera, activation point and safe walking position serve different purposes.
- Recheck layer numbers, stone grouping, thresholds, stair widths, boat masks and the shoreline after a geometry change. Keep the [walker](src/player/walk.ts), [collision checks](src/player/collision.ts), [travel controls](src/summerAtlas.ts) and [photo viewer](src/interactions/photo.ts) aligned.

### Running and testing

Use Node 22 or newer. The Mac project includes a local Node executable. If dependencies are missing, install them from the lockfile with `npm ci`. The launcher is the simplest way to run the existing copy. For a terminal launch with port 5182 free, use the following commands.

```sh
export PATH="$PWD/node_modules/.bin:$PATH"
npm run dev -- --port 5182
```

Run the checks from a second terminal in the same directory with Chrome installed. Set `base` to the address of the running final project.

```sh
export PATH="$PWD/node_modules/.bin:$PATH"
base=http://127.0.0.1:5182
npm run build
node --experimental-strip-types scripts/validate-c3.mjs "$base"
node scripts/validate-summer-access.mjs "$base"
node scripts/validate-summer-journeys.mjs "$base"
node scripts/validate-summer-photo-return.mjs "$base"
node scripts/validate-summer-comparison.mjs "$base"
node scripts/validate-summer-water.mjs "$base"
```

For story inspection, use [the timeline](http://127.0.0.1:5182/story.html?review) or [the final sequence](http://127.0.0.1:5182/story.html?preview=c3&at=97). The [Part C check](scripts/validate-c3.mjs) tests the main lines against cut times and excludes fades from the reading budget.

### Camera and terrain checks · 18 December 2026

The [comparison test](scripts/validate-summer-comparison.mjs) checks the original eye, scan aspect ratio, overlay alignment, portrait and wide layouts, and return to the normal lens. Each fit is compared with the old view by projecting the same hand-marked sight lines into the new frame. Those marks also informed the fit, so the check only measures framing. It cannot establish the historic camera specification or verify the reconstructed geometry.

In Chrome, all 11 frames passed. The visible pavement and walk surface agreed at all 1,005 sampled cross sections along the promenade centreline. The route, bathhouse, photo return and boat waterline checks passed. To capture the plates again, append a destination folder to the comparison test command.

### Verification record · 15 December 2026

| Check | Observed result |
| --- | --- |
| TypeScript and production build | Passed. Vite warns about the size of the shared Three.js bundle. |
| Presentation playback | Chrome showed all 17 lines, then the menu at 157 seconds. No page errors occurred. Replay and Space worked, including pause and resume during the questions. All lines also fit a 390-pixel screen. |
| Entry to summer | In the earlier end-to-end test, Explore loaded the aerial map with 11 stops. Double-click entered the lower bank. |
| Final story sequence | Water levels, seeking, both full questions, black frames at 154, 155.5 and 156.99 s, menu and replay passed. |
| Walking and travel | Both bank stairs, the upper sidewalk, the round trip along the extended oblique ryazh, the straight ryazh, the cape, six travel destinations and both boat legs passed. |
| Bathhouse access | All six approaches, pool openings and bathing cycles passed. All five southern changing-room routes passed. |
| Photo selection | All 11 destinations passed, including aerial selection, switching photos, Close, Esc, wading and continuing from a crossing. All 11 local images matched their catalogue hashes and had thumbnails. |
| Water exclusion | River pixels were absent inside the tested moored boats and moving boat. The control checks still detected water around the hulls. |
| Visual comparisons | The five D2 camera records match between the before and after sets. The ryazh repair was also checked from the promenade, above the bank and near the water. |

## Remaining work

**Presentation rehearsal.** Correct the failure panel’s Explore destination in both story entry pages. Test a deliberate loading failure and Retry. Rehearse on the presentation computer with Wi-Fi disabled, check Safari pointer capture and sound, measure frame rate at the intended display size, and confirm the backup recording. The Chrome checks above cover the listed routes.

**Later visual and sound passes.** Detailed vegetation, advanced water shading, character animation and spatial audio remain separate tasks. The current scenes already contain basic figures, river ripples and synthesized sound. The summer river sound fades with distance from the rescue station. Preserve the existing historical cameras, hull masks and walking routes during further work.

**Scope.** The playable environment is summer circa 1912. Autumn, winter, flooding and historical transformation belong to the scripted film. The boat follows a guided route and bathing uses a fixed pool view. Free steering, swimming simulation and other playable seasons remain outside this build.
