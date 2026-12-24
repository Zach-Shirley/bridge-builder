# Bridge Builder

Draw a bridge from road, timber, steel and cable. Then send traffic over it and see what gives.

**Play: https://zach-shirley.github.io/bridge-builder/**

![A bus crossing a steel arch at golden hour](docs/arch.jpg)

- 14 bridges, each adding one idea: footings, triangles, short pieces, a climb, steel, an arch, cables, a tall ship passing under, your own towers, two spans, a night train, a gale, snow, and a long train to finish.
- When a bridge falls, the game marks the joint that folded and says what would have held it, not just which piece snapped last.
- Three stars for building cheaply. Free build has no budget: choose the gap, traffic, weather and time of day.
- Works with a mouse, by touch (a magnifier shows what your finger covers) or with the keyboard alone.
- Progress stays in your browser. Nothing is sent anywhere.

## How honest is the physics?

Every joint is a point with weight. Every piece pulls or pushes on its two joints depending on how much it is stretched or squeezed, worked out 1,920 times a second. A piece breaks when its pull or push passes its limit. Long pieces give way to a push sooner, as real ones do, and cable cannot push at all. The same bridge always gives the same result.

The reason given for a collapse comes from the shape of the bridge: a joint is "free" if it can start to move without any piece getting longer or shorter. If a free joint had moved well out of place when the first piece broke, it gets the blame. Otherwise the piece that broke does. This is a good guide, not a full engineering analysis.

What is simplified: joints turn freely, pieces do not bend sideways under a load between joints, there is no wear, and falling pieces do not hit each other. The stretch is larger than in real life so you can see it, and the strengths and prices are chosen for play. **Do not use it to design anything real.**

## Checked

- Rules tests (`npm test`) run a stored solution for every level, plus three clumsier copies of each, compare a simple frame with a calculation done by hand, and check that common beginner mistakes are blamed on the right joint.
- `tests/play.mjs` plays the page in Chromium at desktop, phone and sideways-phone sizes with simulated mouse, touch and keyboard.
- An AI tester that could not see the code or the solutions played ten of the levels and solved all ten.
- Speed: about 30 pictures a second at 1920x1080 on Intel UHD Graphics, measured while other programs were using most of the graphics chip. The game lowers its own sharpness when it runs slowly.
- Not tried on a real phone, in Safari or in Firefox. Nobody has listened to the sound yet.

## Run it

```
node tools/serve.mjs
```

Then open http://localhost:4180. There is nothing to install or build. It needs a browser with WebGL 2.

Every scene and sound is made by the code in this repository; the level cards are pictures taken from the game (`tools/cards.mjs`). Built by Zach Shirley with AI coding agents (Claude).

All rights reserved. The source is public to read.
