# Flash Panic

A fast-paced HTML5 arcade memory-match card game built with Canvas and the Comfort44s color palette.

## Overview

Flash Panic challenges you to match all 8 pairs of unique colored shapes on a 4×4 grid of flash cards before the 5-minute countdown expires. Every round opens with a 3-second memorize preview before cards smoothly flip face down and the timer begins.

Built with pure HTML5 Canvas and vanilla JavaScript, Flash Panic scales dynamically across desktop, tablet, and mobile viewports in both portrait and landscape orientations. All sound effects are generated procedurally using the Web Audio API with zero external libraries, fonts, or audio assets.

### Key Features

- **4×4 memory grid**: 16 cards forming 8 unique shape and color pairs styled with the Comfort44s palette (circle, square, triangle, star, heart, diamond, pentagon, and hexagon).
- **Preview & scoring**: A 3-second reveal lets you study the board before the 300-second timer starts. Final win score is `max(1, remainingSeconds × 5 − misses × 50)`.
- **Deterministic flip & mismatch feedback**: Smooth frame-driven card flips with a brief viewing hold on mismatched pairs and input locking during flip-back so moves stay clear and fair.
- **Full mouse, touch, and keyboard support**: Navigate seamlessly with arrow keys or tap/click directly, with guards against accidental double-taps, self-matches, and end-screen skips.
- **Self-contained Web Audio SFX**: Synthesized boot arpeggio, preview countdown ticks, card-riffle flip-down, cursor movement tick, card flips, streak-escalating match chimes, mismatch buzz and flip-back, low-time warning ticks, and win/loss fanfares, with a persisted mute toggle.
- **Zero external dependencies**: Pure HTML5, CSS, and vanilla JavaScript with an inline SVG favicon.

## File Structure

```text
flash-panic/
├── index.html   # Full-viewport HTML5 shell, inline SVG favicon, and safe-area styles
├── game.js      # Responsive layout, state machine, card rendering, input, and Web Audio SFX
├── .gitignore   # Git ignore rules for local tooling and test artifacts
└── README.md    # Project documentation
```

## How to Play

1. Open `index.html` in any modern web browser (or serve the directory locally via HTTP).
2. Press any non-modifier action key, click, or tap on the title screen to start.
3. Memorize the 16 revealed cards during the 3-second preview countdown; when they flip face down, the 5-minute clock starts.
4. Flip two cards at a time to find matching shape-and-color pairs. Mismatches stay visible briefly before flipping back down and add a miss penalty.
5. Match all 8 pairs before the timer hits zero to win and maximize your score.
6. Toggle audio at any time with **M** or the on-canvas mute button.

### Controls

| Action | Keyboard | Mouse / Touch |
| --- | --- | --- |
| Start / Play again | Any non-modifier action key | Click / Tap |
| Move selection cursor | `Arrow Keys` | — |
| Flip card | `Enter` or `Space` | Click / Tap card |
| Mute / Unmute SFX | `M` | On-canvas Mute button |

## Color Palette

This game strictly uses the **Comfort44s** palette (44 colors) from [Lospec](https://lospec.com/palette-list/comfort44s):

`#ededed`, `#f7e5b2`, `#fcc48d`, `#e64e4b`, `#984071`, `#58307b`, `#432776`, `#3b265e`, `#4f2e6b`, `#943ca6`, `#df529e`, `#f49cae`, `#f7d2bb`, `#f4ce9f`, `#ecaf83`, `#dd8a5b`, `#904a5d`, `#5d375a`, `#402b55`, `#332d58`, `#3b337a`, `#3d3c93`, `#5c55b7`, `#a39bd6`, `#c9c7ec`, `#c0edef`, `#8ed3dc`, `#619cc3`, `#397cbe`, `#365a9b`, `#2c4172`, `#2f3f60`, `#3f5d92`, `#4e7a80`, `#60b37e`, `#b3daa3`, `#cfe8b7`, `#d2d2ba`, `#bab59e`, `#8b7c99`, `#6a5c9d`, `#4c428d`, `#3a3487`, `#31222c`
