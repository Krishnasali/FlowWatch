# FlowWatch

**JavaScript · Canvas 2D · Python 3.12**

Count objects moving in both directions across a virtual line. Video frames stay in the browser. The detector operates on pixel differences and assigns temporary motion IDs without storing faces or inferring identities.

![Example of motion boxes, track trails and the counting line](preview.png)

## Run the demo

Use Python 3.12 and a recent desktop browser. No Python packages or API keys are needed. From this directory run

```sh
python app.py
```

Open [the traffic monitor](http://127.0.0.1:8711/). Press Ctrl+C in the terminal to stop the server. On Windows you can use `py -3.12` in place of `python`.

1. Watch the simulated road. The moving rectangles are drawn to a canvas. The tracker receives only the pixels.
2. Move the line to 65%. Counts restart whenever you move it. East means rightward motion.
3. Pause and export the event log. The panel shows the last 30 rows and CSV includes the full session.
4. Try a supported local video from a stationary camera or select **Webcam** and grant permission. Use footage you are allowed to process. Start with a clear background. Switch to **Demo** to release the camera. Pause suspends analysis and keeps the source open.

## How it works

- `web/ui.js` samples at a target of 24 frames per second and downsamples to 240 × 135. Detection runs before drawing overlays.
- `web/tracker.js` maintains a moving RGB background. It updates foreground pixels more slowly to reduce absorption of moving objects. A flood fill produces four-connected components. The detector discards small components and keeps at most 60 candidates.
- The tracker predicts each center using smoothed velocity. It sorts candidate links by distance and greedily assigns one detection per track. Tracks survive five missed frames. After three observations a track can produce a crossing when it reaches the opposite side beyond a two-pixel buffer.
- `app.py` serves the interface on loopback. Video, tracks and session logs remain in browser memory. Export before resetting or switching sources.

## Reproduce the checks

Node.js 22 or later is needed only for the command-line tests.

```sh
node --test tracker.test.js
node benchmark.js
```

The 480-frame synthetic benchmark produced **5 of 5 eastbound and 6 of 6 westbound crossings**. The benchmark uses separate lanes, high contrast, constant speeds and a fixed camera. It checks count totals and cannot establish tracking accuracy in real footage.

## Failure modes and next experiment

A moving camera, sudden brightness changes, overlapping objects or low contrast can create missed or duplicate counts. A stationary object eventually blends into the background. One object reversing direction can trigger two valid events. The system cannot distinguish vehicles from other kinds of motion.

For a stronger evaluation, hand-label crossing times in three permitted clips. Match predicted events to the nearest unused event in the same direction within half a second. Report precision, recall and absolute count error for each clip before and after changing the threshold.

## Development

Run these checks in the project directory after setup. They exercise the local web server, the browser assets and the core algorithms. The benchmark uses synthetic inputs.

```sh
python -m unittest -v
node --test tracker.test.js
node benchmark.js
```

[Automated tests](https://github.com/Krishnasali/FlowWatch/actions/workflows/tests.yml) · [Contribution guide](CONTRIBUTING.md) · [Report a bug](https://github.com/Krishnasali/FlowWatch/issues/new)

## Maintainer

[Krishna Sali](https://github.com/Krishnasali) · Developed with AI assistance. This prototype uses synthetic examples and runs on the local machine.
