# Nikopol · Summer 1912

[Open the five comparisons](index.html) and drag the divider. The Before and After buttons show the full frame. The viewer works offline when kept with both image folders.

## How the views were matched

These are full browser captures of the v11 exploration at 1440 × 810, with navigation hidden and the animation clock held at the same time. The images have no separate retouching. The capture script checks the recorded camera data against [the original poses](before/cameras.json).

| View | Camera and visual check |
| --- | --- |
| [Photo 2](after/01.jpg) | Rhino view 328401. The rescue station stairs, roof trim and cathedral domes should remain distinct against the sky. |
| [Khersonska Street](after/02.jpg) | Eye height above the street. Check the glazing, shaded soil and the two terrace edges beside the descent. |
| [Waterfront ramp](after/03.jpg) | Eye height on the slope. The paving should soften towards the landing, with a cooler, less distinct far bank. |
| [Shoreline](after/04.jpg) | Eye height facing the station and bathhouse. Look for separate boards, posts, braces and a shaded pool. |
| [Shipmill](after/05.jpg) | Low over the river. Check the wheel silhouette, vertical siding and contact between each hull and the river. |

The last four views are inspection cameras. They do not create historical viewpoints in the game.

## Tuning and re-export

The summer palette is interpretive. Adjust the sRGB swatches, light direction, exposure, atmosphere, shadow coverage and resolution limits in [summerLook.ts](../../src/scene/summerLook.ts). A later season can supply its own `SummerLook` to the same lighting and materials at scene creation. The shore setting controls weathering relative to the river. Actual water height, access rules and historical changes remain separate.

[summerFinishes.ts](../../src/scene/summerFinishes.ts) maps v11 layer numbers and authored object labels. After exporting a revised v11 master, run `python scripts/summer_finishes.py` in the Rhino export environment to regenerate the label ranges. Check the anonymous bathing-house parts by height and orientation. The two small Khersonska seam fills depend on matched terrain and curb vertices and skip themselves if those edges change. They have no collision surface.

Run the following from the project directory with the local game server running. Substitute its port if needed. The capture command updates the after images and keeps the original baseline.

```sh
node scripts/capture-summer-d2.mjs http://127.0.0.1:5182 after 1440
node scripts/validate-summer-access.mjs http://127.0.0.1:5182
node scripts/validate-summer-journeys.mjs http://127.0.0.1:5182
node scripts/validate-summer-water.mjs http://127.0.0.1:5182
```
