# Kodama · The bell trail

A 30-second interactive forest film made with Three.js and TypeScript. Follow a doe and fawn through the cedars, climb the stone steps and look up at a ruined fortress in one continuous shot.

![Doe and fawn in the clearing](trail/Deer.jpg)

[Download the 1080p film](https://raw.githubusercontent.com/vedantreddy45/kodama/main/trail/Ancient-Forest-preview.mp4) · [Download the offline player](https://raw.githubusercontent.com/vedantreddy45/kodama/main/trail/Kodama.html)

Save the offline player as `Kodama.html`, open it in a browser with hardware-accelerated WebGL 2 and press **Play film**. Press **N** for moonlight.

## Story and camera

A watchman once lit the mountain path for lost travellers. After the rain his bell still rings. A doe looks uphill. Stone lanterns light the route from the clearing to the ruined keep.

The camera follows a single continuous route. Look back from the top to see the [cedar canopy](trail/Cedar-Canopy.jpg). The chapter names mark positions along it.

| Seconds | Camera |
| --- | --- |
| 0–3.6 | Open on the clearing with the doe, fawn and first steps. Ease closer as the bell sounds. |
| 3.6–6.8 | Follow the doe’s gaze past the lantern to the steps. |
| 6.8–12.1 | Follow the winding granite treads between the cedars. They widen into the approach to the outer gate. |
| 12.1–18.1 | Pass under the outer gate and reach the main flight. |
| 18.1–26.4 | Climb all 34 stone steps and cross the torii. |
| 26.4–30 | Look up from the courtyard at the cedar growing through the keep. |

## Controls

- Space plays or pauses. R restarts the film. The chapter button cycles through the clearing, stairs and upper courtyard. Press 1, 2 or 3 to jump directly to them.
- Walk with WASD. Look with the arrow keys or drag. Taking over the camera stops the film.
- On touchscreens, slide on the left to move and drag on the right to look.
- N switches between day and moonlight. M toggles sound, F toggles fullscreen and H hides the controls.
- Append `?shot=0`, `?shot=2.45`, `?shot=9`, `?shot=18.6` or `?shot=30` for a clean still. Add `&night` for moonlight.

## Build and capture

Use Node 22.12+ and npm. Run `npm ci`, then `npm run dev`. Run `npm run portable` to check TypeScript, build the static site in dist and embed code, credits and assets in Kodama.html. With Chrome installed, `npm run check` exercises the portable file offline, measures frame rate and captures desktop and portrait views in renders.

For film export, install Chrome, FFmpeg with libx264 and Python with NumPy. Set PYTHON if the interpreter is outside PATH. Run `npm run film` after building the portable file. This writes 720 JPEGs and a stereo mix to renders and replaces both MP4s. Allow roughly 1.5 GB of scratch space. The high-bitrate master is excluded from Git. Use `NIGHT=1 npm run film` to render a separate `Kodama-Night.mp4` with its own frame directory and the same camera path.

- `node tools/render.mjs 0 2.45 9 18.6 30` captures individual stills in renders.
- `YAW=3.14 PITCH=0.63 WIDTH=1154 node tools/render.mjs 26` checks the treetops looking back from the gate. Angles are in radians.
- `CAPTURE_ONLY=1 FRAME_START=0 FRAME_END=240 node tools/render.mjs` captures a range with an exclusive end frame. Use `RESUME=1` to skip existing frames from the same build.
- `ENCODE_ONLY=1 node tools/render.mjs` builds the soundtrack and both films from a complete frame set.

## Scene construction

- [Camera](src/camera.ts) interpolates one track through the entire forest and fortress. [Lighting](src/light.ts) handles surface shading, static shadow maps for the clearing and keep, and light scattering.
- [Deer](src/deer.ts) animates two copies of the same rig independently. [Roots](src/roots.ts) shapes the buttresses in the clearing and the long roots along the keep.
- [Fortress](src/fort.ts) places the keep and its surroundings. [Cedar](src/cedar.ts) sweeps fluted cross sections along individual limbs. Staggered branch joints, broad collars and a shared bark shader connect the crown to the roots.
- In the previous edition, [Sanctuary](src/sanctuary.ts) builds the shrine, layered cliff, wet bank and underwater gravel. [Bridge](src/bridge.ts) follows a curved deck with a collapsed span, torn joists, tilted piles and vegetation.
- [Water](src/water.ts) combines a mirrored camera view with a second view of the underwater scene. Surface ripples distort both views, and the depth of the bed and swimmers controls colour absorption. The cascade uses falling ribbons and spray particles. [Koi](src/koi.ts) builds seven fish with individual markings, translucent fins and separate swimming paths.
- The [original score](tools/soundtrack.py) uses synthesized plucked strings, bamboo flute, low drums and bells. The browser plays [the score](public/assets/bell-trail.mp3) on interaction. To regenerate it, run `python3 tools/soundtrack.py score.wav` then `ffmpeg -i score.wav -b:a 192k public/assets/bell-trail.mp3` before building.

See [asset credits](public/CREDITS.txt) and the [Three.js license](public/THREE-LICENSE.txt). The concept images serve as visual references only. The MP4 comment metadata includes the asset credits.
