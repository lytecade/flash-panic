// ============================================================
// Flash Panic — Cyberpunk Memory Match Game
// Vanilla HTML5 Canvas, no external libraries
// ============================================================

(() => {
  "use strict";

  // ── Comfort44s Palette (strict) ─────────────────────────
  const PAL = {
    BG:           "#31222c",
    GRID:         "#402b55",
    CARD_FACE:    "#332d58",
    CARD_MATCHED: "#3b265e",
    CARD_BACK:    "#2f3f60",
    CARD_BACK_IN: "#3f5d92",
    PANEL:        "#332d58",
    WELL:         "#31222c",
    BEZEL:        "#4c428d",
    WHITE:        "#ededed",
    GRAY:         "#bab59e",
    LAVENDER:     "#c9c7ec",
    MUTED:        "#8b7c99",
    CYAN:         "#8ed3dc",
    ICE:          "#c0edef",
    BLUE:         "#619cc3",
    ROYAL:        "#397cbe",
    BLUE_DK:      "#2c4172",
    GREEN:        "#60b37e",
    TEAL:         "#4e7a80",
    MINT:         "#b3daa3",
    LIME:         "#cfe8b7",
    GOLD:         "#f7e5b2",
    TAN:          "#ecaf83",
    ORANGE:       "#dd8a5b",
    PEACH:        "#fcc48d",
    RED:          "#e64e4b",
    ROSE_DK:      "#904a5d",
    PINK:         "#f49cae",
    BLUSH:        "#f7d2bb",
    MAGENTA:      "#df529e",
    PURPLE:       "#943ca6",
    PLUM:         "#58307b",
  };

  function rgba(hex, alpha) {
    const h = hex.replace("#", "");
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  // ── Shapes (8 unique) ───────────────────────────────────
  const SHAPES = [
    "circle",
    "square",
    "triangle",
    "star",
    "heart",
    "diamond",
    "pentagon",
    "hexagon",
  ];

  // 8 perceptually distinct card pair colors (Comfort44s, min ΔE ≥ 33.2)
  const PAIR_COLORS = [
    PAL.RED,     // circle   — Coral Red
    PAL.ROYAL,   // square   — Cerulean Blue
    PAL.GREEN,   // triangle — Mint Emerald
    PAL.GOLD,    // star     — Butter Gold
    PAL.PINK,    // heart    — Blossom Pink
    PAL.ICE,     // diamond  — Glacial Cyan
    PAL.PURPLE,  // pentagon — Royal Orchid
    PAL.ORANGE,  // hexagon  — Terracotta Orange
  ];

  const PAIR_RAMPS = {
    [PAL.RED]:    { dark: PAL.ROSE_DK, light: PAL.PINK },
    [PAL.ROYAL]:  { dark: PAL.BLUE_DK, light: PAL.CYAN },
    [PAL.GREEN]:  { dark: PAL.TEAL,    light: PAL.MINT },
    [PAL.GOLD]:   { dark: PAL.TAN,     light: PAL.WHITE },
    [PAL.PINK]:   { dark: PAL.MAGENTA, light: PAL.BLUSH },
    [PAL.ICE]:    { dark: PAL.BLUE,    light: PAL.WHITE },
    [PAL.PURPLE]: { dark: PAL.PLUM,    light: PAL.MAGENTA },
    [PAL.ORANGE]: { dark: PAL.ROSE_DK, light: PAL.PEACH },
  };

  // ── Game States ─────────────────────────────────────────
  const STATE = {
    TITLE: "title",
    DIFFICULTY: "difficulty",
    PREVIEW: "preview",
    PLAYING: "playing",
    WIN: "win",
    LOSE: "lose",
  };

  // ── Constants ───────────────────────────────────────────
  const GRID_COLS = 4;
  const GRID_ROWS = 4;
  const TOTAL_PAIRS = 8;
  const TIME_LIMIT = 300; // 5 minutes in seconds (Beginner)
  const PRO_TIME_LIMIT = 45; // 45 seconds sprint (Pro)
  const PREVIEW_TIME = 3000; // 3 seconds preview
  const FLIP_DURATION = 260; // flip animation ms
  const MISMATCH_HOLD = 550; // ms to view mismatched pair before flipping back
  const END_GRACE_MS = 400; // end-screen accidental restart guard ms
  const SCREEN_GRACE_MS = 200; // screen-transition accidental tap guard ms
  const TOUCH_GHOST_MS = 450; // ignore synthetic click after touchstart ms
  const MISS_PENALTY = 50;
  const POINTS_PER_SECOND = 5;
  const PRO_POINTS_PER_SECOND = 25;
  const BEST_TIME_NUMERATOR = 30000;
  const BEST_TIME_OFFSET = 10;
  const MUTE_STORAGE_KEY = "flash-panic-muted";
  const BEST_STORAGE_KEY = "flash-panic-best-v1";

  const DIFFICULTY_ORDER = ["beginner", "pro", "best-time"];
  const DIFFICULTIES = {
    beginner: {
      id: "beginner",
      label: "BEGINNER",
      badge: "5:00 TIMER",
      desc: "Classic 5-min countdown",
      timeLimit: TIME_LIMIT,
      warnAt: 30,
      accent: PAL.MINT,
      accentDark: PAL.GREEN,
    },
    pro: {
      id: "pro",
      label: "PRO",
      badge: "45s SPRINT",
      desc: "Fast 45-sec countdown",
      timeLimit: PRO_TIME_LIMIT,
      warnAt: 15,
      accent: PAL.ORANGE,
      accentDark: PAL.RED,
    },
    "best-time": {
      id: "best-time",
      label: "BEST TIME",
      badge: "NO LIMIT",
      desc: "Solve fast & beat your score",
      timeLimit: null,
      warnAt: null,
      accent: PAL.GOLD,
      accentDark: PAL.CYAN,
    },
  };
  const IGNORED_START_KEYS = new Set([
    "Shift",
    "Control",
    "Alt",
    "Meta",
    "Tab",
    "Escape",
    "CapsLock",
    "NumLock",
    "ScrollLock",
    "Pause",
    "PrintScreen",
    "Insert",
    "ContextMenu",
    "OS",
    "Dead",
    "Unidentified",
    "F1",
    "F2",
    "F3",
    "F4",
    "F5",
    "F6",
    "F7",
    "F8",
    "F9",
    "F10",
    "F11",
    "F12",
  ]);

  // ── Web Audio SFX Engine (self-contained, no external assets) ──
  const SFX = (() => {
    let audioCtx = null;
    let masterGain = null;
    let compressor = null;
    let noiseBuffer = null;
    let muted = false;
    let initialized = false;
    let eventCount = 0;
    let lastEvent = null;
    const recentEvents = [];
    const MAX_RECENT = 24;

    try {
      muted = localStorage.getItem(MUTE_STORAGE_KEY) === "1";
    } catch (_) {
      muted = false;
    }

    function persistMute() {
      try {
        localStorage.setItem(MUTE_STORAGE_KEY, muted ? "1" : "0");
      } catch (_) {
        // Ignore storage errors (private mode / sandboxed iframe)
      }
    }

    function record(name) {
      eventCount++;
      lastEvent = name;
      recentEvents.push(name);
      if (recentEvents.length > MAX_RECENT) {
        recentEvents.shift();
      }
    }

    function ensureNoiseBuffer() {
      if (!audioCtx || noiseBuffer) return;
      const length = Math.max(1, Math.floor(audioCtx.sampleRate * 0.25));
      const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      noiseBuffer = buffer;
    }

    function unlock() {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtx) {
        try {
          audioCtx = new AudioCtor();
          compressor = audioCtx.createDynamicsCompressor();
          compressor.threshold.value = -16;
          compressor.knee.value = 18;
          compressor.ratio.value = 6;
          compressor.attack.value = 0.004;
          compressor.release.value = 0.12;

          masterGain = audioCtx.createGain();
          masterGain.gain.value = muted ? 0 : 0.72;

          masterGain.connect(compressor);
          compressor.connect(audioCtx.destination);
          ensureNoiseBuffer();
          initialized = true;
        } catch (_) {
          audioCtx = null;
          return;
        }
      }
      if (audioCtx.state === "suspended") {
        try {
          audioCtx.resume().catch(() => {});
        } catch (_) {
          // Ignore resume failures
        }
      }
    }

    function canPlay() {
      if (!audioCtx || !masterGain || muted) return false;
      if (audioCtx.state === "suspended") {
        try {
          audioCtx.resume().catch(() => {});
        } catch (_) {
          return false;
        }
      }
      return audioCtx.state === "running";
    }

    function playTone(opts) {
      const {
        freq,
        freqEnd = null,
        type = "triangle",
        start = 0,
        dur = 0.1,
        gain = 0.2,
        attack = 0.005,
        filterType = null,
        filterFreq = 2000,
      } = opts;
      const t0 = audioCtx.currentTime + start;
      const tEnd = t0 + Math.max(0.015, dur);
      const osc = audioCtx.createOscillator();
      const env = audioCtx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (freqEnd !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), tEnd);
      }

      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t0 + Math.min(attack, dur * 0.4));
      env.gain.exponentialRampToValueAtTime(0.0001, tEnd);

      if (filterType) {
        const filter = audioCtx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.setValueAtTime(filterFreq, t0);
        osc.connect(filter);
        filter.connect(env);
      } else {
        osc.connect(env);
      }
      env.connect(masterGain);

      osc.start(t0);
      osc.stop(tEnd + 0.02);
    }

    function playNoise(opts) {
      if (!noiseBuffer) return;
      const {
        start = 0,
        dur = 0.08,
        gain = 0.12,
        filterType = "bandpass",
        filterFreq = 1800,
        filterEnd = null,
        Q = 1.6,
      } = opts;
      const t0 = audioCtx.currentTime + start;
      const tEnd = t0 + Math.max(0.015, dur);
      const src = audioCtx.createBufferSource();
      src.buffer = noiseBuffer;

      const filter = audioCtx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.setValueAtTime(Q, t0);
      filter.frequency.setValueAtTime(Math.max(60, filterFreq), t0);
      if (filterEnd !== null) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(60, filterEnd), tEnd);
      }

      const env = audioCtx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, tEnd);

      src.connect(filter);
      filter.connect(env);
      env.connect(masterGain);

      src.start(t0);
      src.stop(tEnd + 0.02);
    }

    function toggleMute() {
      muted = !muted;
      persistMute();
      if (audioCtx && masterGain) {
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, audioCtx.currentTime, 0.015);
      }
      record("toggleMute");
      return muted;
    }

    function gameStart() {
      record("gameStart");
      if (!canPlay()) return;
      const notes = [392.0, 523.25, 659.25, 783.99];
      notes.forEach((n, i) => {
        playTone({
          freq: n,
          type: "triangle",
          start: i * 0.055,
          dur: 0.14,
          gain: 0.18,
          filterType: "lowpass",
          filterFreq: 3200,
        });
      });
    }

    function previewTick(count) {
      record(`previewTick:${count}`);
      if (!canPlay()) return;
      const base = count === 1 ? 880 : count === 2 ? 659.25 : 523.25;
      playTone({
        freq: base,
        freqEnd: base * 1.04,
        type: "sine",
        dur: 0.09,
        gain: 0.16,
      });
    }

    function previewFlipDown() {
      record("previewFlipDown");
      if (!canPlay()) return;
      playNoise({
        start: 0,
        dur: 0.18,
        gain: 0.16,
        filterType: "bandpass",
        filterFreq: 2600,
        filterEnd: 650,
        Q: 2.0,
      });
      playTone({
        freq: 360,
        freqEnd: 150,
        type: "triangle",
        dur: 0.16,
        gain: 0.12,
      });
    }

    function cursorMove() {
      record("cursorMove");
      if (!canPlay()) return;
      playTone({
        freq: 740,
        freqEnd: 920,
        type: "square",
        dur: 0.028,
        gain: 0.05,
        filterType: "lowpass",
        filterFreq: 2200,
      });
    }

    function cardFlip(isSecond) {
      record(isSecond ? "cardFlip:2" : "cardFlip:1");
      if (!canPlay()) return;
      playNoise({
        dur: 0.055,
        gain: 0.13,
        filterType: "bandpass",
        filterFreq: isSecond ? 2400 : 1800,
        filterEnd: isSecond ? 3400 : 2400,
        Q: 1.8,
      });
      playTone({
        freq: isSecond ? 520 : 410,
        freqEnd: isSecond ? 840 : 620,
        type: "triangle",
        dur: 0.075,
        gain: 0.14,
      });
    }

    function match(streak) {
      record(`match:${streak}`);
      if (!canPlay()) return;
      const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      const idx = Math.min(Math.max(0, streak - 1), pentatonic.length - 3);
      const triad = [pentatonic[idx], pentatonic[idx + 1], pentatonic[idx + 2]];
      triad.forEach((n, i) => {
        playTone({
          freq: n,
          type: "triangle",
          start: i * 0.05,
          dur: 0.24,
          gain: 0.2,
          filterType: "lowpass",
          filterFreq: 4200,
        });
      });
    }

    function mismatch() {
      record("mismatch");
      if (!canPlay()) return;
      playTone({
        freq: 210,
        freqEnd: 165,
        type: "sawtooth",
        dur: 0.22,
        gain: 0.14,
        filterType: "lowpass",
        filterFreq: 760,
      });
      playTone({
        freq: 155,
        freqEnd: 120,
        type: "square",
        start: 0.03,
        dur: 0.2,
        gain: 0.11,
        filterType: "lowpass",
        filterFreq: 620,
      });
    }

    function flipBack() {
      record("flipBack");
      if (!canPlay()) return;
      playNoise({
        dur: 0.06,
        gain: 0.09,
        filterType: "bandpass",
        filterFreq: 1400,
        filterEnd: 650,
        Q: 1.5,
      });
      playTone({
        freq: 310,
        freqEnd: 190,
        type: "triangle",
        dur: 0.08,
        gain: 0.1,
      });
    }

    function lowTimeTick(t, isWarn = false) {
      record(`lowTimeTick:${t}`);
      if (!canPlay()) return;
      if (isWarn || t === 30) {
        playTone({
          freq: 660,
          type: "triangle",
          dur: 0.12,
          gain: 0.12,
        });
        playTone({
          freq: 880,
          type: "triangle",
          start: 0.09,
          dur: 0.14,
          gain: 0.12,
        });
      } else {
        const urgent = t <= 3;
        playTone({
          freq: urgent ? 1046.5 : 880,
          type: "square",
          dur: 0.06,
          gain: urgent ? 0.14 : 0.09,
          filterType: "lowpass",
          filterFreq: 2600,
        });
      }
    }

    function win(isNewBest = false) {
      record("win");
      if (!canPlay()) return;
      const arp = [523.25, 659.25, 783.99, 1046.5];
      arp.forEach((n, i) => {
        playTone({
          freq: n,
          type: "triangle",
          start: i * 0.085,
          dur: 0.3,
          gain: 0.2,
          filterType: "lowpass",
          filterFreq: 4800,
        });
      });
      const chordStart = arp.length * 0.085;
      [523.25, 659.25, 783.99, 1046.5].forEach((n) => {
        playTone({
          freq: n,
          type: "sine",
          start: chordStart,
          dur: 0.65,
          gain: 0.11,
        });
      });
      if (isNewBest) {
        playTone({
          freq: 1318.51,
          type: "triangle",
          start: chordStart + 0.14,
          dur: 0.45,
          gain: 0.16,
          filterType: "lowpass",
          filterFreq: 5200,
        });
      }
    }

    function lose() {
      record("lose");
      if (!canPlay()) return;
      const down = [440, 349.23, 261.63, 174.61];
      down.forEach((n, i) => {
        playTone({
          freq: n,
          freqEnd: n * 0.86,
          type: "sawtooth",
          start: i * 0.11,
          dur: 0.26,
          gain: 0.13,
          filterType: "lowpass",
          filterFreq: 1100,
        });
      });
    }

    function getState() {
      return {
        initialized,
        state: audioCtx ? audioCtx.state : "uninitialized",
        muted,
        eventCount,
        lastEvent,
        recentEvents: recentEvents.slice(),
      };
    }

    return {
      unlock,
      toggleMute,
      gameStart,
      previewTick,
      previewFlipDown,
      cursorMove,
      cardFlip,
      match,
      mismatch,
      flipBack,
      lowTimeTick,
      win,
      lose,
      isMuted: () => muted,
      getState,
    };
  })();

  // ── Personal Best Storage (localStorage, guarded) ───────
  const BEST_STORE = (() => {
    const records = {
      beginner: { bestScore: 0 },
      pro: { bestScore: 0 },
      "best-time": { bestScore: 0, bestTimeMs: null },
    };

    try {
      const raw = localStorage.getItem(BEST_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          for (const id of DIFFICULTY_ORDER) {
            const entry = parsed[id];
            if (entry && typeof entry === "object") {
              const s = Number(entry.bestScore);
              if (Number.isFinite(s) && s > 0) {
                records[id].bestScore = Math.floor(s);
              }
              if (id === "best-time") {
                const t = Number(entry.bestTimeMs);
                if (Number.isFinite(t) && t > 0) {
                  records[id].bestTimeMs = Math.round(t);
                }
              }
            }
          }
        }
      }
    } catch (_) {
      // Ignore storage / parse errors (private mode / sandboxed iframe)
    }

    function persist() {
      try {
        localStorage.setItem(BEST_STORAGE_KEY, JSON.stringify(records));
      } catch (_) {
        // Ignore storage errors
      }
    }

    function get(modeId) {
      const r = records[modeId] || records.beginner;
      return { ...r };
    }

    function getAll() {
      return {
        beginner: { ...records.beginner },
        pro: { ...records.pro },
        "best-time": { ...records["best-time"] },
      };
    }

    function recordWin(modeId, newScore, newElapsedMs) {
      const id = records[modeId] ? modeId : "beginner";
      const rec = records[id];
      const prevBestScore = rec.bestScore;
      const prevBestTimeMs = id === "best-time" ? rec.bestTimeMs : null;

      const isNewBestScore = newScore > prevBestScore;
      if (isNewBestScore) {
        rec.bestScore = newScore;
      }

      let isNewBestTime = false;
      if (id === "best-time") {
        const roundedMs = Math.max(0, Math.round(newElapsedMs));
        isNewBestTime = prevBestTimeMs === null || roundedMs < prevBestTimeMs;
        if (isNewBestTime) {
          rec.bestTimeMs = roundedMs;
        }
      }

      if (isNewBestScore || isNewBestTime) {
        persist();
      }

      return {
        isNewBestScore,
        isNewBestTime,
        prevBestScore,
        prevBestTimeMs,
        bestScore: rec.bestScore,
        bestTimeMs: id === "best-time" ? rec.bestTimeMs : null,
      };
    }

    return { get, getAll, recordWin };
  })();

  // ── Math Helpers ────────────────────────────────────────
  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  // ── Canvas & Responsive Viewport Setup ──────────────────
  const canvas = document.getElementById("game");
  let ctx = canvas.getContext("2d");

  let layout = null;
  let frameTextBoxes = [];
  let lastFrameTextBoxes = [];
  let lastOverlayRect = null;
  let lastModalRect = null;
  let muteBtnRect = null;
  let difficultyBtnRects = [];
  let endBtnRects = { playAgain: null, changeMode: null };
  let menuBtnRect = null;

  const MAX_DPR = 2;
  function getRenderDpr() {
    return Math.min(window.devicePixelRatio || 1, MAX_DPR);
  }

  function getViewportSize() {
    const vv = window.visualViewport;
    const vw = Math.max(1, Math.round(vv ? vv.width : window.innerWidth));
    const vh = Math.max(1, Math.round(vv ? vv.height : window.innerHeight));
    return { vw, vh };
  }

  function getSafeInsets() {
    const style = getComputedStyle(document.documentElement);
    return {
      top: parseFloat(style.getPropertyValue("--sat")) || 0,
      right: parseFloat(style.getPropertyValue("--sar")) || 0,
      bottom: parseFloat(style.getPropertyValue("--sab")) || 0,
      left: parseFloat(style.getPropertyValue("--sal")) || 0,
    };
  }

  /**
   * Pure layout engine computing HUD, board, and card geometry
   * for any viewport dimensions, orientation, and safe-area insets.
   */
  function computeLayout(vw, vh, insets) {
    const safeX = insets.left;
    const safeY = insets.top;
    const safeW = Math.max(200, vw - insets.left - insets.right);
    const safeH = Math.max(200, vh - insets.top - insets.bottom);

    const marginX = clamp(Math.round(safeW * 0.03), 10, 36);
    const marginY = clamp(Math.round(safeH * 0.03), 10, 36);
    const innerX = safeX + marginX;
    const innerY = safeY + marginY;
    const innerW = Math.max(120, safeW - 2 * marginX);
    const innerH = Math.max(120, safeH - 2 * marginY);

    // Candidate 1: Top HUD + Board below (portrait, square, narrow screens)
    const topCandidate = (() => {
      const hudH = clamp(Math.round(safeH * 0.112), 56, 88);
      const hudGap = clamp(Math.round(safeH * 0.018), 8, 20);
      const availW = innerW;
      const availH = Math.max(120, innerH - hudH - hudGap);
      const cardGap = clamp(Math.round(Math.min(availW, availH) * 0.022), 6, 16);
      const maxCardW = (availW - cardGap * (GRID_COLS - 1)) / GRID_COLS;
      const maxCardH = (availH - cardGap * (GRID_ROWS - 1)) / GRID_ROWS;

      let cardW;
      let cardH;
      if (maxCardH >= maxCardW) {
        cardW = maxCardW;
        cardH = Math.min(maxCardH, maxCardW * 1.28);
      } else {
        cardH = maxCardH;
        cardW = Math.min(maxCardW, maxCardH * 1.12);
      }

      const boardW = cardW * GRID_COLS + cardGap * (GRID_COLS - 1);
      const boardH = cardH * GRID_ROWS + cardGap * (GRID_ROWS - 1);
      const hudW = Math.max(boardW, Math.min(innerW, 280));
      const totalH = hudH + hudGap + boardH;
      const groupTop = innerY + Math.max(0, (innerH - totalH) / 2);

      return {
        hudMode: "top",
        cardW,
        cardH,
        cardGap,
        hudRect: {
          x: innerX + (innerW - hudW) / 2,
          y: groupTop,
          w: hudW,
          h: hudH,
        },
        boardRect: {
          x: innerX + (innerW - boardW) / 2,
          y: groupTop + hudH + hudGap,
          w: boardW,
          h: boardH,
        },
      };
    })();

    // Candidate 2: Side HUD + Board beside (landscape screens)
    let chosen = topCandidate;
    if (safeW > safeH * 1.15 && innerW >= 440) {
      const hudW = clamp(Math.round(innerW * 0.22), 148, 340);
      const hudGap = clamp(Math.round(innerW * 0.025), 12, 32);
      const availW = innerW - hudW - hudGap;
      const availH = innerH;
      const cardGap = clamp(Math.round(Math.min(availW, availH) * 0.022), 6, 16);
      const maxCardW = (availW - cardGap * (GRID_COLS - 1)) / GRID_COLS;
      const maxCardH = (availH - cardGap * (GRID_ROWS - 1)) / GRID_ROWS;

      let cardW;
      let cardH;
      if (maxCardW >= maxCardH) {
        cardH = maxCardH;
        cardW = Math.min(maxCardW, maxCardH * 1.18);
      } else {
        cardW = maxCardW;
        cardH = Math.min(maxCardH, maxCardW * 1.18);
      }

      const boardW = cardW * GRID_COLS + cardGap * (GRID_COLS - 1);
      const boardH = cardH * GRID_ROWS + cardGap * (GRID_ROWS - 1);
      const hudH = boardH;
      const totalW = hudW + hudGap + boardW;
      const groupLeft = innerX + Math.max(0, (innerW - totalW) / 2);
      const groupTop = innerY + Math.max(0, (innerH - boardH) / 2);

      const sideCandidate = {
        hudMode: "side",
        cardW,
        cardH,
        cardGap,
        hudRect: {
          x: groupLeft,
          y: groupTop,
          w: hudW,
          h: hudH,
        },
        boardRect: {
          x: groupLeft + hudW + hudGap,
          y: groupTop,
          w: boardW,
          h: boardH,
        },
      };

      if (
        sideCandidate.cardW * sideCandidate.cardH >=
        topCandidate.cardW * topCandidate.cardH
      ) {
        chosen = sideCandidate;
      }
    }

    const cardRadius = clamp(
      Math.round(Math.min(chosen.cardW, chosen.cardH) * 0.1),
      6,
      16,
    );

    return {
      vw,
      vh,
      dpr: window.devicePixelRatio || 1,
      orientation: vw >= vh ? "landscape" : "portrait",
      hudMode: chosen.hudMode,
      cardW: chosen.cardW,
      cardH: chosen.cardH,
      cardGap: chosen.cardGap,
      cardRadius,
      safeRect: { x: safeX, y: safeY, w: safeW, h: safeH },
      innerRect: { x: innerX, y: innerY, w: innerW, h: innerH },
      hudRect: chosen.hudRect,
      boardRect: chosen.boardRect,
      cardX(col) {
        return chosen.boardRect.x + col * (chosen.cardW + chosen.cardGap);
      },
      cardY(row) {
        return chosen.boardRect.y + row * (chosen.cardH + chosen.cardGap);
      },
    };
  }

  function resize() {
    const { vw, vh } = getViewportSize();
    const dpr = getRenderDpr();
    const insets = getSafeInsets();

    canvas.style.width = vw + "px";
    canvas.style.height = vh + "px";
    canvas.width = Math.max(1, Math.round(vw * dpr));
    canvas.height = Math.max(1, Math.round(vh * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    layout = computeLayout(vw, vh, insets);
    layout.dpr = dpr;
  }

  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", () => {
    resize();
    requestAnimationFrame(resize);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", resize);
  }
  resize();

  // ── Game State ──────────────────────────────────────────
  let gState = STATE.TITLE;
  let cards = []; // {shape, color, matched, flipped, row, col, flipProgress}
  let timer = TIME_LIMIT;
  let timerAccum = 0;
  let misses = 0;
  let flippedCards = []; // currently face-up (non-matched)
  let locked = false; // input lock during animations
  let previewRemaining = 0;
  let lastPreviewCount = 0;
  let animating = false;
  let pendingAction = null; // { remaining, fn }
  let selectRow = 0;
  let selectCol = 0;
  let score = 0;
  let matchStreak = 0;
  let endScreenAt = 0;
  let lastTouchTime = 0;
  let particles = [];
  let roundId = 0;
  let difficulty = "beginner";
  let difficultyCursor = 0;
  let elapsedMs = 0;
  let lastWinMeta = null;
  let endFocus = 0; // 0 = Play Again / Try Again, 1 = Change Mode
  let screenEnteredAt = 0;

  // ── Card Initialization ─────────────────────────────────
  function initCards() {
    cards = [];
    const pairs = [];
    for (let i = 0; i < TOTAL_PAIRS; i++) {
      pairs.push({ shape: SHAPES[i], color: PAIR_COLORS[i] });
      pairs.push({ shape: SHAPES[i], color: PAIR_COLORS[i] });
    }
    // Fisher-Yates shuffle
    for (let i = pairs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
    }
    let idx = 0;
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        cards.push({
          shape: pairs[idx].shape,
          color: pairs[idx].color,
          matched: false,
          flipped: false,
          row: r,
          col: c,
          flipProgress: 0, // 0 = face down, 1 = face up
        });
        idx++;
      }
    }
  }

  // ── Scoring & Mode Transitions ──────────────────────────
  function calculateScore(modeId, timerVal, elapsedMsVal, missCount) {
    if (modeId === "pro") {
      return Math.max(
        1,
        Math.floor(timerVal) * PRO_POINTS_PER_SECOND - missCount * MISS_PENALTY,
      );
    }
    if (modeId === "best-time") {
      const elapsedSec = Math.max(0, elapsedMsVal) / 1000;
      return Math.max(
        1,
        Math.round(BEST_TIME_NUMERATOR / (elapsedSec + BEST_TIME_OFFSET)) -
          missCount * MISS_PENALTY,
      );
    }
    return Math.max(
      1,
      Math.floor(timerVal) * POINTS_PER_SECOND - missCount * MISS_PENALTY,
    );
  }

  function enterDifficultySelect() {
    roundId++;
    pendingAction = null;
    locked = false;
    animating = false;
    flippedCards = [];
    gState = STATE.DIFFICULTY;
    difficultyCursor = Math.max(0, DIFFICULTY_ORDER.indexOf(difficulty));
    screenEnteredAt = performance.now();
    SFX.cursorMove();
  }

  // ── Start Game ──────────────────────────────────────────
  function startGame(modeId) {
    if (modeId && DIFFICULTIES[modeId]) {
      difficulty = modeId;
      difficultyCursor = DIFFICULTY_ORDER.indexOf(modeId);
    }
    const mode = DIFFICULTIES[difficulty];
    roundId++;
    gState = STATE.PREVIEW;
    initCards();
    timer = mode.timeLimit !== null ? mode.timeLimit : 0;
    timerAccum = 0;
    elapsedMs = 0;
    misses = 0;
    score = 0;
    matchStreak = 0;
    lastWinMeta = null;
    endFocus = 0;
    endScreenAt = 0;
    screenEnteredAt = performance.now();
    flippedCards = [];
    locked = false;
    animating = false;
    pendingAction = null;
    selectRow = 0;
    selectCol = 0;
    particles = [];
    lastTime = performance.now();
    // All cards face up during preview
    for (const card of cards) {
      card.flipped = true;
      card.flipProgress = 1;
      card._flipTarget = undefined;
    }
    previewRemaining = PREVIEW_TIME;
    lastPreviewCount = 0;
    SFX.gameStart();
  }

  // ── Handle Card Selection ───────────────────────────────
  function selectCard(row, col) {
    if (gState !== STATE.PLAYING) return;
    if (locked || animating) return;
    const card = cards.find((c) => c.row === row && c.col === col);
    if (!card) return;
    if (
      card.matched ||
      card.flipped ||
      card._flipTarget === 1 ||
      flippedCards.includes(card)
    ) {
      return;
    }

    const myRound = roundId;

    // Flip this card face up
    card._flipTarget = 1;
    animating = true;

    if (flippedCards.length === 0) {
      // First card flipped — allow next pick after animation
      flippedCards.push(card);
      SFX.cardFlip(false);
      pendingAction = {
        remaining: FLIP_DURATION,
        fn: () => {
          if (myRound !== roundId || gState !== STATE.PLAYING) return;
          card.flipProgress = 1;
          card.flipped = true;
          card._flipTarget = undefined;
          animating = false;
        },
      };
    } else if (flippedCards.length === 1) {
      // Second card flipped — check match after animation
      const first = flippedCards[0];
      flippedCards.push(card);
      locked = true;
      animating = true;
      SFX.cardFlip(true);

      pendingAction = {
        remaining: FLIP_DURATION,
        fn: () => {
          if (myRound !== roundId || gState !== STATE.PLAYING) return;
          card.flipProgress = 1;
          card.flipped = true;
          card._flipTarget = undefined;

          if (first.shape === card.shape && first.color === card.color) {
            // Match!
            matchStreak++;
            first.matched = true;
            card.matched = true;
            first.flipProgress = 1;
            first.flipped = true;
            card.flipProgress = 1;
            card.flipped = true;
            first._flipTarget = undefined;
            card._flipTarget = undefined;
            animating = false;
            flippedCards = [];
            locked = false;
            spawnMatchParticles(card);
            spawnMatchParticles(first);
            // Check win
            if (cards.every((c) => c.matched)) {
              score = calculateScore(difficulty, timer, elapsedMs, misses);
              lastWinMeta = BEST_STORE.recordWin(difficulty, score, elapsedMs);
              gState = STATE.WIN;
              endScreenAt = performance.now();
              endFocus = 0;
              SFX.win(lastWinMeta.isNewBestScore);
            } else {
              SFX.match(matchStreak);
            }
          } else {
            // Mismatch — hold face up so player can see the second card
            misses++;
            matchStreak = 0;
            SFX.mismatch();
            pendingAction = {
              remaining: MISMATCH_HOLD,
              fn: () => {
                if (myRound !== roundId || gState !== STATE.PLAYING) return;
                first._flipTarget = 0;
                card._flipTarget = 0;
                SFX.flipBack();
                pendingAction = {
                  remaining: FLIP_DURATION,
                  fn: () => {
                    if (myRound !== roundId || gState !== STATE.PLAYING) return;
                    first.flipProgress = 0;
                    first.flipped = false;
                    first._flipTarget = undefined;
                    card.flipProgress = 0;
                    card.flipped = false;
                    card._flipTarget = undefined;
                    animating = false;
                    flippedCards = [];
                    locked = false;
                  },
                };
              },
            };
          }
        },
      };
    } else {
      animating = false;
    }
  }

  // ── Particles (Rotation-Safe Card-Relative Coords) ──────
  function spawnMatchParticles(card) {
    for (let i = 0; i < 12; i++) {
      const angle = ((Math.PI * 2) / 12) * i + Math.random() * 0.5;
      const speed = 0.025 + Math.random() * 0.04;
      particles.push({
        col: card.col,
        row: card.row,
        ox: 0.5,
        oy: 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.015 + Math.random() * 0.015,
        color: card.color,
        sizeRatio: 0.04 + Math.random() * 0.04,
      });
    }
  }

  function updateParticles(dt) {
    const step = Math.min(dt, 50) / 16.67;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.ox += p.vx * step;
      p.oy += p.vy * step;
      p.life -= p.decay * step;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function drawParticles() {
    const minSide = Math.min(layout.cardW, layout.cardH);
    for (const p of particles) {
      const px = layout.cardX(p.col) + p.ox * layout.cardW;
      const py = layout.cardY(p.row) + p.oy * layout.cardH;
      const sz = Math.max(2, p.sizeRatio * minSide);
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;
  }

  // ── Typography Helpers & Bounding Box Recorder ──────────
  function fitFontSize(text, maxWidth, idealSize, minSize = 8, weight = "normal") {
    const safeMax = Math.max(1, maxWidth);
    const prefix = weight === "bold" ? "bold " : "";
    let size = Math.max(minSize, Math.round(idealSize));
    ctx.save();
    ctx.font = `${prefix}${size}px monospace`;
    const w = ctx.measureText(text).width;
    if (w > safeMax && size > minSize) {
      size = Math.max(minSize, Math.floor((size * safeMax) / Math.max(1, w)));
      ctx.font = `${prefix}${size}px monospace`;
      while (size > minSize && ctx.measureText(text).width > safeMax) {
        size -= 1;
        ctx.font = `${prefix}${size}px monospace`;
      }
    }
    ctx.restore();
    return size;
  }

  function drawFittedText(text, x, y, maxWidth, idealSize, opts = {}) {
    const {
      weight = "normal",
      color = PAL.WHITE,
      align = "center",
      baseline = "middle",
      minSize = 8,
      shadowColor = null,
      shadowBlur = 0,
      alpha = 1,
      layer = "general",
      id = "",
    } = opts;

    const str = String(text);
    const fontSize = fitFontSize(str, maxWidth, idealSize, minSize, weight);
    const prefix = weight === "bold" ? "bold " : "";

    ctx.save();
    ctx.font = `${prefix}${fontSize}px monospace`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.globalAlpha = ctx.globalAlpha * alpha;
    if (shadowColor && shadowBlur > 0) {
      ctx.shadowColor = shadowColor;
      ctx.shadowBlur = shadowBlur;
    }

    const m = ctx.measureText(str);
    ctx.fillText(str, x, y);
    ctx.restore();

    const w = m.width;
    let left;
    if (align === "center") left = x - w / 2;
    else if (align === "right" || align === "end") left = x - w;
    else left = x;
    const right = left + w;

    let top;
    let bottom;
    if (
      typeof m.actualBoundingBoxAscent === "number" &&
      typeof m.actualBoundingBoxDescent === "number" &&
      (m.actualBoundingBoxAscent > 0 || m.actualBoundingBoxDescent > 0)
    ) {
      top = y - m.actualBoundingBoxAscent;
      bottom = y + m.actualBoundingBoxDescent;
    } else if (baseline === "top") {
      top = y;
      bottom = y + fontSize;
    } else if (baseline === "bottom") {
      top = y - fontSize;
      bottom = y;
    } else {
      top = y - fontSize / 2;
      bottom = y + fontSize / 2;
    }

    frameTextBoxes.push({
      id: id || `${layer}:${str}`,
      layer,
      text: str,
      left,
      top,
      right,
      bottom,
      fontSize,
    });

    return {
      left,
      top,
      right,
      bottom,
      width: w,
      height: bottom - top,
      fontSize,
    };
  }

  // ── Drawing Helpers ─────────────────────────────────────
  function drawBackground() {
    const vw = layout.vw;
    const vh = layout.vh;
    const sig = `${vw}|${vh}|${layout.dpr}`;
    if (!bgCache || sig !== bgSig) {
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(vw * layout.dpr));
      c.height = Math.max(1, Math.round(vh * layout.dpr));
      const bctx = c.getContext("2d");
      bctx.setTransform(layout.dpr, 0, 0, layout.dpr, 0, 0);
      bctx.fillStyle = PAL.BG;
      bctx.fillRect(0, 0, vw, vh);
      const gridStep = clamp(Math.round(Math.min(vw, vh) / 16), 28, 56);
      const cx = vw / 2;
      const cy = vh / 2;
      const startX = cx - Math.ceil(cx / gridStep) * gridStep;
      const startY = cy - Math.ceil(cy / gridStep) * gridStep;
      bctx.strokeStyle = PAL.GRID;
      bctx.lineWidth = 0.75;
      bctx.beginPath();
      for (let x = startX; x <= vw; x += gridStep) {
        bctx.moveTo(x, 0);
        bctx.lineTo(x, vh);
      }
      for (let y = startY; y <= vh; y += gridStep) {
        bctx.moveTo(0, y);
        bctx.lineTo(vw, y);
      }
      bctx.stroke();
      bgCache = c;
      bgSig = sig;
    }
    ctx.drawImage(bgCache, 0, 0, vw, vh);
  }

  function drawRoundedRect(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function drawShape(shape, cx, cy, size, color) {
    const ramp = PAIR_RAMPS[color] || { dark: PAL.BG, light: PAL.WHITE };
    const trace = (ox, oy, sz) => {
      switch (shape) {
        case "circle":
          ctx.beginPath();
          ctx.arc(ox, oy, sz, 0, Math.PI * 2);
          break;
        case "square":
          ctx.beginPath();
          ctx.rect(ox - sz, oy - sz, sz * 2, sz * 2);
          break;
        case "triangle":
          ctx.beginPath();
          ctx.moveTo(ox, oy - sz * 1.1);
          ctx.lineTo(ox + sz * 1.1, oy + sz * 0.85);
          ctx.lineTo(ox - sz * 1.1, oy + sz * 0.85);
          ctx.closePath();
          break;
        case "star":
          drawStarPath(ox, oy, 5, sz * 1.2, sz * 0.5);
          break;
        case "heart":
          drawHeartPath(ox, oy, sz);
          break;
        case "diamond":
          ctx.beginPath();
          ctx.moveTo(ox, oy - sz * 1.2);
          ctx.lineTo(ox + sz * 0.8, oy);
          ctx.lineTo(ox, oy + sz * 1.2);
          ctx.lineTo(ox - sz * 0.8, oy);
          ctx.closePath();
          break;
        case "pentagon":
          drawPolygon(ox, oy, 5, sz * 1.2, false);
          break;
        case "hexagon":
          drawPolygon(ox, oy, 6, sz * 1.2, false);
          break;
      }
    };

    ctx.save();
    ctx.lineJoin = "round";
    trace(cx, cy, size);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = ramp.dark;
    ctx.lineWidth = Math.max(1.5, size * 0.14);
    ctx.stroke();

    // Inner top-left jewel gleam strictly from Comfort44s ramp
    trace(cx - size * 0.12, cy - size * 0.14, size * 0.52);
    ctx.fillStyle = ramp.light;
    ctx.globalAlpha = 0.52;
    ctx.fill();
    ctx.restore();
  }

  function drawStarPath(cx, cy, points, outerR, innerR) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (Math.PI / points) * i - Math.PI / 2;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  const HEART_SCALE = 1.0;
  function drawHeartPath(cx, cy, size) {
    ctx.beginPath();
    const s = size * HEART_SCALE;
    cy += s * 0.2; // raw curve spans -1.2s..+0.8s; re-centre vertically
    ctx.moveTo(cx, cy + s * 0.8);
    ctx.bezierCurveTo(
      cx - s * 2,
      cy - s * 0.5,
      cx - s,
      cy - s * 2,
      cx,
      cy - s * 0.7,
    );
    ctx.bezierCurveTo(
      cx + s,
      cy - s * 2,
      cx + s * 2,
      cy - s * 0.5,
      cx,
      cy + s * 0.8,
    );
    ctx.closePath();
  }

  function drawStar(cx, cy, points, outerR, innerR) {
    drawStarPath(cx, cy, points, outerR, innerR);
    ctx.fill();
  }

  function drawHeart(cx, cy, size) {
    drawHeartPath(cx, cy, size);
    ctx.fill();
  }

  function drawPolygon(cx, cy, sides, radius, fill = true) {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const angle = ((Math.PI * 2) / sides) * i - Math.PI / 2;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    if (fill) ctx.fill();
  }

  // ── Card Sprite Cache & Draw Card ───────────────────────
  function paintCard(kind, shape, color, x, y, w, h, r) {
    const minSide = Math.min(w, h);

    if (kind !== "back") {
      drawRoundedRect(x, y, w, h, r);
      if (kind === "matched") {
        ctx.fillStyle = PAL.CARD_MATCHED;
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = clamp(minSide * 0.032, 2, 3.5);
        ctx.stroke();

        const cx = x + w / 2;
        const cy = y + h / 2;
        const shapeSize = (minSide * 0.52) / 2.4;
        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = clamp(minSide * 0.1, 6, 16);
        drawShape(shape, cx, cy, shapeSize, color);
        ctx.restore();
      } else {
        ctx.fillStyle = PAL.CARD_FACE;
        ctx.fill();
        ctx.strokeStyle = PAL.CYAN;
        ctx.lineWidth = clamp(minSide * 0.022, 1.5, 2.5);
        ctx.stroke();

        // Subtle inner bezel
        const bz = clamp(Math.round(minSide * 0.045), 3, 6);
        drawRoundedRect(x + bz, y + bz, w - bz * 2, h - bz * 2, Math.max(2, r - bz));
        ctx.strokeStyle = PAL.BEZEL;
        ctx.lineWidth = 1;
        ctx.stroke();

        const labelBandH = clamp(Math.round(h * 0.21), 13, 24);
        const cardPad = clamp(Math.round(minSide * 0.08), 4, 10);
        const upperH = h - labelBandH - cardPad * 0.6;
        const cx = x + w / 2;
        const cy = y + cardPad * 0.5 + upperH / 2;
        const shapeSize = Math.max(
          4,
          Math.min((w - cardPad * 2) / 2, upperH / 2) / 1.32,
        );
        drawShape(shape, cx, cy, shapeSize, color);

        const labelY = y + h - labelBandH * 0.48;
        const labelMaxW = Math.max(12, w - cardPad * 2);
        const labelIdeal = clamp(minSide * 0.115, 8, 14);
        drawFittedText(shape.toUpperCase(), cx, labelY, labelMaxW, labelIdeal, {
          color: PAL.LAVENDER,
          align: "center",
          baseline: "middle",
          minSize: 7,
          layer: "card",
          id: "card:sprite",
        });
      }
    } else {
      // Face down — Comfort44s layered pattern
      drawRoundedRect(x, y, w, h, r);
      ctx.fillStyle = PAL.CARD_BACK;
      ctx.fill();
      ctx.strokeStyle = PAL.CYAN;
      ctx.lineWidth = clamp(minSide * 0.022, 1.5, 2.5);
      ctx.stroke();

      const bz = clamp(Math.round(minSide * 0.075), 4, 9);
      drawRoundedRect(x + bz, y + bz, w - bz * 2, h - bz * 2, Math.max(2, r - bz));
      ctx.strokeStyle = PAL.CARD_BACK_IN;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const cx = x + w / 2;
      const cy = y + h / 2;

      ctx.save();
      ctx.strokeStyle = PAL.BLUE;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = clamp(minSide * 0.015, 1, 2);
      drawPolygon(cx, cy, 6, minSide * 0.28, false);
      ctx.stroke();

      ctx.strokeStyle = PAL.CYAN;
      const dH = minSide * 0.14;
      const dW = minSide * 0.1;
      ctx.beginPath();
      ctx.moveTo(cx, cy - dH);
      ctx.lineTo(cx + dW, cy);
      ctx.lineTo(cx, cy + dH);
      ctx.lineTo(cx - dW, cy);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      const inset = clamp(Math.round(minSide * 0.045), 3, 7);
      const accent = clamp(Math.round(minSide * 0.12), 7, 16);
      ctx.save();
      ctx.strokeStyle = PAL.MINT;
      ctx.lineWidth = clamp(minSide * 0.02, 1.5, 2.5);
      ctx.globalAlpha = 0.8;

      // Top-left
      ctx.beginPath();
      ctx.moveTo(x + inset, y + accent);
      ctx.lineTo(x + inset, y + inset);
      ctx.lineTo(x + accent, y + inset);
      ctx.stroke();
      // Top-right
      ctx.beginPath();
      ctx.moveTo(x + w - accent, y + inset);
      ctx.lineTo(x + w - inset, y + inset);
      ctx.lineTo(x + w - inset, y + accent);
      ctx.stroke();
      // Bottom-left
      ctx.beginPath();
      ctx.moveTo(x + inset, y + h - accent);
      ctx.lineTo(x + inset, y + h - inset);
      ctx.lineTo(x + accent, y + h - inset);
      ctx.stroke();
      // Bottom-right
      ctx.beginPath();
      ctx.moveTo(x + w - accent, y + h - inset);
      ctx.lineTo(x + w - inset, y + h - inset);
      ctx.lineTo(x + w - inset, y + h - accent);
      ctx.stroke();
      ctx.restore();
    }

  }


  const SPRITE_PAD = 24;
  let spriteCache = new Map();
  let spriteSig = "";
  let bgCache = null;
  let bgSig = "";

  function buildSprite(kind, shape, color) {
    const dpr = layout.dpr;
    const P = SPRITE_PAD;
    const w = layout.cardW;
    const h = layout.cardH;
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil((w + 2 * P) * dpr));
    c.height = Math.max(1, Math.ceil((h + 2 * P) * dpr));
    const sctx = c.getContext("2d");
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const prevCtx = ctx;
    const prevBoxes = frameTextBoxes;
    frameTextBoxes = [];
    ctx = sctx;
    try {
      paintCard(kind, shape, color, P, P, w, h, layout.cardRadius);
    } finally {
      ctx = prevCtx;
    }
    const box = frameTextBoxes[0] || null;
    frameTextBoxes = prevBoxes;
    return {
      canvas: c,
      box: box
        ? {
            text: box.text,
            dl: box.left - P,
            dt: box.top - P,
            dr: box.right - P,
            db: box.bottom - P,
            fontSize: box.fontSize,
          }
        : null,
    };
  }

  function getSprite(kind, shape, color) {
    const sig = `${layout.cardW}|${layout.cardH}|${layout.cardRadius}|${layout.dpr}`;
    if (sig !== spriteSig) {
      spriteCache = new Map();
      spriteSig = sig;
    }
    const key = `${kind}|${shape}|${color}`;
    let sp = spriteCache.get(key);
    if (!sp) {
      sp = buildSprite(kind, shape, color);
      spriteCache.set(key, sp);
    }
    return sp;
  }

  function drawCard(card) {
    const x = layout.cardX(card.col);
    const y = layout.cardY(card.row);
    const w = layout.cardW;
    const h = layout.cardH;
    const progress = card.flipProgress;
    const faceUp = progress >= 0.5;
    const scaleX = Math.max(0.02, Math.abs(progress * 2 - 1));
    const isSquished = scaleX < 0.999;
    const kind = !faceUp ? "back" : card.matched ? "matched" : "face";
    const sp = kind === "back" ? getSprite("back", "", "") : getSprite(kind, card.shape, card.color);
    const P = SPRITE_PAD;

    if (isSquished) {
      ctx.save();
      ctx.translate(x + w / 2, 0);
      ctx.scale(scaleX, 1);
      ctx.translate(-(x + w / 2), 0);
    }
    ctx.drawImage(sp.canvas, x - P, y - P, w + 2 * P, h + 2 * P);
    if (isSquished) ctx.restore();

    if (kind === "face" && sp.box) {
      frameTextBoxes.push({
        id: `card:${card.row},${card.col}`,
        layer: "card",
        text: sp.box.text,
        left: x + sp.box.dl,
        top: y + sp.box.dt,
        right: x + sp.box.dr,
        bottom: y + sp.box.db,
        fontSize: sp.box.fontSize,
      });
    }
  }

  // ── Draw HUD ────────────────────────────────────────────
  function getTimerBarColor(pct) {
    if (pct < 0.25) return PAL.RED;
    if (pct < 0.5) return PAL.ORANGE;
    if (pct < 0.75) return PAL.GOLD;
    return PAL.CYAN;
  }

  function formatTime(t) {
    const mins = Math.floor(t / 60);
    const secs = Math.floor(t % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

  function formatStopwatch(ms) {
    const totalTenths = Math.floor(Math.max(0, ms) / 100);
    const tenths = totalTenths % 10;
    const totalSecs = Math.floor(totalTenths / 10);
    const secs = totalSecs % 60;
    const mins = Math.floor(totalSecs / 60);
    return `${mins}:${secs.toString().padStart(2, "0")}.${tenths}`;
  }

  function getPaceBarState(mode, bestRec, found) {
    if (mode.timeLimit !== null) {
      const pct = clamp(timer / mode.timeLimit, 0, 1);
      return { pct, color: getTimerBarColor(pct) };
    }
    if (bestRec.bestTimeMs && bestRec.bestTimeMs > 0) {
      const pct = clamp(elapsedMs / bestRec.bestTimeMs, 0, 1);
      let color = PAL.MINT;
      if (pct >= 1) color = PAL.ORANGE;
      else if (pct >= 0.75) color = PAL.GOLD;
      return { pct, color };
    }
    return { pct: clamp(found / TOTAL_PAIRS, 0, 1), color: PAL.CYAN };
  }

  function drawMenuButton(rect, label, accent) {
    menuBtnRect = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
    const r = clamp(Math.round(Math.min(rect.w, rect.h) * 0.24), 5, 9);
    ctx.save();
    drawRoundedRect(rect.x, rect.y, rect.w, rect.h, r);
    ctx.fillStyle = rgba(PAL.PANEL, 0.9);
    ctx.fill();
    ctx.strokeStyle = rgba(accent || PAL.CYAN, 0.65);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    drawFittedText(
      label,
      rect.x + rect.w / 2,
      rect.y + rect.h / 2,
      Math.max(12, rect.w - 8),
      clamp(rect.h * 0.44, 9, 13),
      {
        weight: "bold",
        color: accent || PAL.CYAN,
        align: "center",
        baseline: "middle",
        minSize: 7,
        layer: "hud",
        id: "hud:mode-btn",
      },
    );
  }

  function drawMuteButton(rect) {
    muteBtnRect = { x: rect.x, y: rect.y, w: rect.w, h: rect.h };
    const muted = SFX.isMuted();
    const r = clamp(Math.round(Math.min(rect.w, rect.h) * 0.22), 5, 9);

    ctx.save();
    drawRoundedRect(rect.x, rect.y, rect.w, rect.h, r);
    ctx.fillStyle = muted ? rgba(PAL.RED, 0.24) : rgba(PAL.PANEL, 0.88);
    ctx.fill();
    ctx.strokeStyle = muted ? PAL.RED : rgba(PAL.CYAN, 0.6);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    const s = Math.min(rect.w, rect.h) * 0.26;
    const col = muted ? PAL.RED : PAL.ICE;

    // Speaker cone
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.85, cy - s * 0.38);
    ctx.lineTo(cx - s * 0.32, cy - s * 0.38);
    ctx.lineTo(cx + s * 0.25, cy - s * 0.82);
    ctx.lineTo(cx + s * 0.25, cy + s * 0.82);
    ctx.lineTo(cx - s * 0.32, cy + s * 0.38);
    ctx.lineTo(cx - s * 0.85, cy + s * 0.38);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1.5, s * 0.2);
    ctx.lineCap = "round";

    if (muted) {
      // X slash
      ctx.beginPath();
      ctx.moveTo(cx + s * 0.48, cy - s * 0.42);
      ctx.lineTo(cx + s * 1.05, cy + s * 0.42);
      ctx.moveTo(cx + s * 1.05, cy - s * 0.42);
      ctx.lineTo(cx + s * 0.48, cy + s * 0.42);
      ctx.stroke();
    } else {
      // Sound waves
      ctx.beginPath();
      ctx.arc(cx + s * 0.28, cy, s * 0.42, -0.7, 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + s * 0.28, cy, s * 0.76, -0.72, 0.72);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCornerMuteButton() {
    const inner = layout.innerRect;
    const sz = clamp(Math.round(Math.min(inner.w, inner.h) * 0.065), 30, 38);
    drawMuteButton({
      x: inner.x + inner.w - sz,
      y: inner.y,
      w: sz,
      h: sz,
    });
  }

  function drawTopHUD() {
    const { x, y, w, h } = layout.hudRect;
    const radius = clamp(Math.round(h * 0.16), 6, 12);
    const mode = DIFFICULTIES[difficulty];
    const best = BEST_STORE.get(difficulty);
    const found = cards.filter((c) => c.matched).length / 2;

    drawRoundedRect(x, y, w, h, radius);
    ctx.fillStyle = rgba(PAL.PANEL, 0.78);
    ctx.fill();
    ctx.strokeStyle = rgba(mode.accent, 0.45);
    ctx.lineWidth = 1;
    ctx.stroke();

    const padX = clamp(Math.round(w * 0.03), 8, 16);
    const padY = clamp(Math.round(h * 0.11), 5, 10);
    const muteSz = clamp(Math.round(h * 0.48), 24, 34);
    const modeBtnW = clamp(Math.round(w * 0.17), 44, 68);
    const btnGap = clamp(Math.round(w * 0.016), 5, 10);
    const rightButtonsW = modeBtnW + btnGap + muteSz + btnGap;
    const barX = x + padX;
    const barW = Math.max(80, w - padX * 2 - rightButtonsW);

    // Band 1: Mode label (left) + Best score (right)
    const metaH = clamp(Math.round(h * 0.24), 11, 18);
    const metaY = y + padY + metaH / 2;
    drawFittedText(
      mode.label,
      barX,
      metaY,
      barW * 0.46,
      clamp(metaH * 0.85, 8, 13),
      {
        weight: "bold",
        color: mode.accent,
        align: "left",
        baseline: "middle",
        minSize: 7,
        layer: "hud",
        id: "hud:mode-label",
      },
    );

    const bestLabel =
      best.bestScore > 0
        ? `BEST: ${best.bestScore}`
        : mode.timeLimit === null
          ? "NO LIMIT"
          : `${mode.badge}`;
    drawFittedText(
      bestLabel,
      barX + barW,
      metaY,
      barW * 0.5,
      clamp(metaH * 0.82, 8, 12),
      {
        color: best.bestScore > 0 ? PAL.GOLD : PAL.GRAY,
        align: "right",
        baseline: "middle",
        minSize: 7,
        layer: "hud",
        id: "hud:best",
      },
    );

    // Band 2: Timer / Pace bar
    const barH = clamp(Math.round(h * 0.12), 5, 8);
    const barY = y + padY + metaH + Math.max(3, Math.round(h * 0.05));
    drawRoundedRect(barX, barY, barW, barH, barH / 2);
    ctx.fillStyle = PAL.WELL;
    ctx.fill();

    const pace = getPaceBarState(mode, best, found);
    if (pace.pct > 0) {
      drawRoundedRect(barX, barY, Math.max(barH, barW * pace.pct), barH, barH / 2);
      ctx.fillStyle = pace.color;
      ctx.fill();
    }

    // Band 3: Stats row
    const rowTop = barY + barH + Math.max(3, Math.round(h * 0.06));
    const rowBot = y + h - padY * 0.5;
    const textY = (rowTop + rowBot) / 2;
    const timerText =
      mode.timeLimit !== null ? formatTime(timer) : formatStopwatch(elapsedMs);

    drawFittedText(`MISS: ${misses}`, barX, textY, barW * 0.31, clamp(h * 0.21, 9, 14), {
      color: PAL.RED,
      align: "left",
      baseline: "middle",
      minSize: 7,
      layer: "hud",
      id: "hud:misses",
    });

    drawFittedText(
      timerText,
      barX + barW / 2,
      textY,
      barW * 0.34,
      clamp(h * 0.28, 11, 20),
      {
        weight: "bold",
        color: PAL.WHITE,
        align: "center",
        baseline: "middle",
        minSize: 9,
        layer: "hud",
        id: "hud:timer",
      },
    );

    drawFittedText(`PAIRS: ${found}/${TOTAL_PAIRS}`, barX + barW, textY, barW * 0.32, clamp(h * 0.21, 9, 14), {
      color: PAL.MINT,
      align: "right",
      baseline: "middle",
      minSize: 7,
      layer: "hud",
      id: "hud:pairs",
    });

    // Right action buttons
    const muteX = x + w - padX - muteSz;
    const btnY = y + (h - muteSz) / 2;
    drawMenuButton(
      {
        x: muteX - btnGap - modeBtnW,
        y: btnY,
        w: modeBtnW,
        h: muteSz,
      },
      "MODES",
      mode.accent,
    );
    drawMuteButton({
      x: muteX,
      y: btnY,
      w: muteSz,
      h: muteSz,
    });
  }

  function drawSideHUD() {
    const { x, y, w, h } = layout.hudRect;
    const radius = clamp(Math.round(Math.min(w, h) * 0.05), 8, 16);
    const mode = DIFFICULTIES[difficulty];
    const best = BEST_STORE.get(difficulty);
    const found = cards.filter((c) => c.matched).length / 2;

    drawRoundedRect(x, y, w, h, radius);
    ctx.fillStyle = rgba(PAL.PANEL, 0.8);
    ctx.fill();
    ctx.strokeStyle = rgba(mode.accent, 0.48);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Top accent bar
    const accentPad = clamp(Math.round(w * 0.08), 8, 16);
    ctx.fillStyle = mode.accent;
    ctx.fillRect(x + accentPad, y + 2, w - accentPad * 2, 2);

    const padX = clamp(Math.round(w * 0.08), 10, 22);
    const padY = clamp(Math.round(h * 0.04), 8, 22);
    const innerW = w - padX * 2;
    const cx = x + w / 2;
    const availH = Math.max(80, h - padY * 2);

    const showFooter = h >= 480;
    let headerH = clamp(availH * 0.08, 18, 30);
    let modePillH = clamp(availH * 0.075, 22, 32);
    let footerH = showFooter ? clamp(availH * 0.08, 24, 40) : 0;
    const numGaps = showFooter ? 5 : 4;
    let gap = clamp(availH * 0.028, 4, 16);
    let blocksAvail = Math.max(60, availH - headerH - modePillH - footerH - gap * numGaps);
    let timerBoxH = clamp(blocksAvail * 0.4, 42, 134);
    let statBoxH = clamp((blocksAvail - timerBoxH) / 2, 30, 106);

    let usedH = headerH + modePillH + timerBoxH + statBoxH * 2 + footerH + gap * numGaps;
    if (usedH > availH) {
      const k = availH / usedH;
      headerH *= k;
      modePillH *= k;
      footerH *= k;
      gap *= k;
      timerBoxH *= k;
      statBoxH *= k;
      usedH = availH;
    }

    let curY = y + padY + (showFooter ? 0 : Math.max(0, (availH - usedH) / 2));

    // Header + compact mute toggle on the right
    const btnSz = clamp(Math.round(headerH * 0.96), 22, 30);
    const titleMaxW = Math.max(40, innerW - btnSz - 6);
    drawFittedText(
      "FLASH PANIC",
      x + padX,
      curY + headerH / 2,
      titleMaxW,
      clamp(w * 0.095, 10, 18),
      {
        weight: "bold",
        color: PAL.CYAN,
        align: "left",
        baseline: "middle",
        minSize: 8,
        layer: "hud",
        id: "hud:title",
      },
    );
    drawMuteButton({
      x: x + w - padX - btnSz,
      y: curY + (headerH - btnSz) / 2,
      w: btnSz,
      h: btnSz,
    });
    curY += headerH + gap;

    // Clickable Mode pill
    drawMenuButton(
      {
        x: x + padX,
        y: curY,
        w: innerW,
        h: modePillH,
      },
      `◂ ${mode.label}`,
      mode.accent,
    );
    curY += modePillH + gap;

    // Timer Box
    drawRoundedRect(x + padX, curY, innerW, timerBoxH, 8);
    ctx.fillStyle = rgba(PAL.WELL, 0.85);
    ctx.fill();
    ctx.strokeStyle = rgba(mode.accent, 0.35);
    ctx.lineWidth = 1;
    ctx.stroke();

    const boxInnerW = innerW - 14;
    const topLabelText = mode.timeLimit !== null ? "TIME" : "ELAPSED";
    drawFittedText(
      topLabelText,
      cx,
      curY + timerBoxH * 0.2,
      boxInnerW,
      clamp(timerBoxH * 0.16, 8, 12),
      {
        color: PAL.GRAY,
        align: "center",
        baseline: "middle",
        minSize: 7,
        layer: "hud",
        id: "hud:time-label",
      },
    );

    const timerText =
      mode.timeLimit !== null ? formatTime(timer) : formatStopwatch(elapsedMs);
    drawFittedText(
      timerText,
      cx,
      curY + timerBoxH * (best.bestScore > 0 ? 0.46 : 0.51),
      boxInnerW,
      clamp(Math.min(boxInnerW * 0.26, timerBoxH * 0.31), 13, 32),
      {
        weight: "bold",
        color: PAL.WHITE,
        align: "center",
        baseline: "middle",
        minSize: 10,
        layer: "hud",
        id: "hud:timer",
      },
    );

    if (best.bestScore > 0) {
      drawFittedText(
        `BEST: ${best.bestScore}`,
        cx,
        curY + timerBoxH * 0.7,
        boxInnerW,
        clamp(timerBoxH * 0.14, 8, 11),
        {
          color: PAL.GOLD,
          align: "center",
          baseline: "middle",
          minSize: 7,
          layer: "hud",
          id: "hud:best",
        },
      );
    }

    const barW = Math.max(20, innerW - 20);
    const barH = clamp(Math.round(timerBoxH * 0.09), 5, 8);
    const barX = x + padX + 10;
    const barY = curY + timerBoxH * 0.87 - barH / 2;
    drawRoundedRect(barX, barY, barW, barH, barH / 2);
    ctx.fillStyle = PAL.PANEL;
    ctx.fill();

    const pace = getPaceBarState(mode, best, found);
    if (pace.pct > 0) {
      drawRoundedRect(barX, barY, Math.max(barH, barW * pace.pct), barH, barH / 2);
      ctx.fillStyle = pace.color;
      ctx.fill();
    }
    curY += timerBoxH + gap;

    // Pairs Stat Box
    drawRoundedRect(x + padX, curY, innerW, statBoxH, 8);
    ctx.fillStyle = rgba(PAL.WELL, 0.85);
    ctx.fill();
    ctx.strokeStyle = rgba(PAL.GREEN, 0.4);
    ctx.lineWidth = 1;
    ctx.stroke();

    drawFittedText("PAIRS", cx, curY + statBoxH * 0.28, boxInnerW, clamp(statBoxH * 0.22, 8, 12), {
      color: PAL.GRAY,
      align: "center",
      baseline: "middle",
      minSize: 7,
      layer: "hud",
      id: "hud:pairs-label",
    });
    drawFittedText(
      `${found}/${TOTAL_PAIRS}`,
      cx,
      curY + statBoxH * 0.68,
      boxInnerW,
      clamp(Math.min(boxInnerW * 0.24, statBoxH * 0.35), 12, 26),
      {
        weight: "bold",
        color: PAL.GREEN,
        align: "center",
        baseline: "middle",
        minSize: 10,
        layer: "hud",
        id: "hud:pairs",
      },
    );
    curY += statBoxH + gap;

    // Misses Stat Box
    drawRoundedRect(x + padX, curY, innerW, statBoxH, 8);
    ctx.fillStyle = rgba(PAL.WELL, 0.85);
    ctx.fill();
    ctx.strokeStyle = rgba(PAL.RED, 0.4);
    ctx.lineWidth = 1;
    ctx.stroke();

    drawFittedText("MISSES", cx, curY + statBoxH * 0.28, boxInnerW, clamp(statBoxH * 0.22, 8, 12), {
      color: PAL.GRAY,
      align: "center",
      baseline: "middle",
      minSize: 7,
      layer: "hud",
      id: "hud:misses-label",
    });
    drawFittedText(
      `${misses}`,
      cx,
      curY + statBoxH * 0.68,
      boxInnerW,
      clamp(Math.min(boxInnerW * 0.24, statBoxH * 0.35), 12, 26),
      {
        weight: "bold",
        color: PAL.RED,
        align: "center",
        baseline: "middle",
        minSize: 10,
        layer: "hud",
        id: "hud:misses",
      },
    );

    if (showFooter) {
      const footerY = y + h - padY - footerH / 2;
      drawFittedText("ARROWS + ENTER / ESC: MODES", cx, footerY, innerW, clamp(w * 0.055, 8, 11), {
        color: PAL.GRAY,
        align: "center",
        baseline: "middle",
        minSize: 7,
        layer: "hud",
        id: "hud:hint",
      });
    }
  }

  function drawHUD() {
    if (layout.hudMode === "side") {
      drawSideHUD();
    } else {
      drawTopHUD();
    }
  }

  // ── Draw Selector Cursor ────────────────────────────────
  function drawSelector() {
    if (gState !== STATE.PLAYING) return;
    const x = layout.cardX(selectCol);
    const y = layout.cardY(selectRow);
    const w = layout.cardW;
    const h = layout.cardH;
    const minSide = Math.min(w, h);

    const pad = clamp(layout.cardGap * 0.35, 2, 5);
    const bracketLen = clamp(minSide * 0.2, 8, 18);
    const amp = clamp(layout.cardGap * 0.16, 1, 2.5);
    const offset = Math.sin(performance.now() / 300) * amp;

    const baseLW = clamp(minSide * 0.03, 2, 3.5);
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    // Two passes (wide faint underlay + crisp stroke) replace per-frame shadowBlur
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? rgba(PAL.MINT, 0.3) : PAL.MINT;
      ctx.lineWidth = pass === 0 ? baseLW * 2.6 : baseLW;
      ctx.beginPath();
      // Top-left bracket
      ctx.moveTo(x - pad + offset, y + bracketLen);
      ctx.lineTo(x - pad + offset, y - pad);
      ctx.lineTo(x + bracketLen, y - pad);
      // Top-right bracket
      ctx.moveTo(x + w - bracketLen, y - pad);
      ctx.lineTo(x + w + pad - offset, y - pad);
      ctx.lineTo(x + w + pad - offset, y + bracketLen);
      // Bottom-left bracket
      ctx.moveTo(x - pad + offset, y + h - bracketLen);
      ctx.lineTo(x - pad + offset, y + h + pad);
      ctx.lineTo(x + bracketLen, y + h + pad);
      // Bottom-right bracket
      ctx.moveTo(x + w - bracketLen, y + h + pad);
      ctx.lineTo(x + w + pad - offset, y + h + pad);
      ctx.lineTo(x + w + pad - offset, y + h - bracketLen);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ── Title Screen ────────────────────────────────────────
  let titlePulse = 0;
  function drawTitleScreen(dt) {
    titlePulse += dt * 0.003;
    drawBackground();

    const inner = layout.innerRect;
    const maxContentW = Math.min(inner.w, 920);
    const cx = inner.x + inner.w / 2;

    const availH = Math.max(150, inner.h - 16);

    const twoRows = maxContentW < 460;
    const singleControlLine = inner.h < 400 && maxContentW >= 440;

    let titleSize = clamp(Math.min(maxContentW * 0.095, availH * 0.13), 26, 72);
    let subSize = clamp(Math.min(maxContentW * 0.026, availH * 0.042), 10, 20);
    let shapeSize = twoRows
      ? clamp(Math.min(maxContentW * 0.055, availH * 0.055), 11, 24)
      : clamp(Math.min(maxContentW / 24, availH * 0.065), 12, 30);
    let promptSize = clamp(Math.min(maxContentW * 0.036, availH * 0.055), 12, 26);
    let ctrlSize = clamp(Math.min(maxContentW * 0.023, availH * 0.038), 10, 16);

    let gap1 = clamp(availH * 0.035, 6, 22);
    let gap2 = clamp(availH * 0.08, 10, 48);
    let gap3 = clamp(availH * 0.08, 10, 48);
    let gap4 = clamp(availH * 0.055, 8, 32);
    let ctrlGap = clamp(availH * 0.025, 4, 14);
    let rowGap = shapeSize * 2.8;

    const computeShapesH = () =>
      twoRows ? shapeSize * 2.4 + rowGap : shapeSize * 2.4;
    const computeCtrlsH = () =>
      singleControlLine ? ctrlSize : ctrlSize * 2 + ctrlGap;
    const computeTotalH = () =>
      titleSize +
      gap1 +
      subSize +
      gap2 +
      computeShapesH() +
      gap3 +
      promptSize +
      gap4 +
      computeCtrlsH();

    let totalH = computeTotalH();
    if (totalH > availH) {
      const k = availH / totalH;
      titleSize = Math.max(20, titleSize * k);
      subSize = Math.max(9, subSize * k);
      shapeSize = Math.max(9, shapeSize * k);
      rowGap = shapeSize * 2.6;
      promptSize = Math.max(11, promptSize * k);
      ctrlSize = Math.max(9, ctrlSize * k);
      gap1 = Math.max(4, gap1 * k);
      gap2 = Math.max(6, gap2 * k);
      gap3 = Math.max(6, gap3 * k);
      gap4 = Math.max(5, gap4 * k);
      ctrlGap = Math.max(3, ctrlGap * k);
      totalH = computeTotalH();
    }

    let curY = inner.y + Math.max(0, (availH - totalH) / 2);

    // Title
    drawFittedText("FLASH PANIC", cx, curY + titleSize / 2, maxContentW, titleSize, {
      weight: "bold",
      color: PAL.CYAN,
      align: "center",
      baseline: "middle",
      minSize: 16,
      shadowColor: PAL.ROYAL,
      shadowBlur: 18 + Math.sin(titlePulse) * 8,
      layer: "title",
      id: "title:main",
    });
    curY += titleSize + gap1;

    // Subtitle
    drawFittedText(
      "MEMORY MATCH // ARCADE EDITION",
      cx,
      curY + subSize / 2,
      maxContentW,
      subSize,
      {
        color: PAL.MINT,
        align: "center",
        baseline: "middle",
        minSize: 9,
        layer: "title",
        id: "title:sub",
      },
    );
    curY += subSize + gap2;

    // Decorative shapes
    if (twoRows) {
      const cols = 4;
      const spanW = Math.min(maxContentW, shapeSize * 14);
      const stepX = spanW / cols;
      const startX = cx - spanW / 2 + stepX / 2;
      const row1Y = curY + shapeSize * 1.2;
      const row2Y = row1Y + rowGap;
      for (let i = 0; i < SHAPES.length; i++) {
        const col = i % cols;
        const r = Math.floor(i / cols);
        drawShape(
          SHAPES[i],
          startX + col * stepX,
          r === 0 ? row1Y : row2Y,
          shapeSize,
          PAIR_COLORS[i],
        );
      }
      curY += computeShapesH() + gap3;
    } else {
      const spanW = Math.min(maxContentW, shapeSize * 26);
      const stepX = spanW / SHAPES.length;
      const startX = cx - spanW / 2 + stepX / 2;
      const rowY = curY + shapeSize * 1.2;
      for (let i = 0; i < SHAPES.length; i++) {
        drawShape(SHAPES[i], startX + i * stepX, rowY, shapeSize, PAIR_COLORS[i]);
      }
      curY += computeShapesH() + gap3;
    }

    // Start prompt
    const alpha = 0.725 + 0.275 * Math.sin(titlePulse * 2);
    drawFittedText(
      "[ PRESS ANY KEY / TAP TO START ]",
      cx,
      curY + promptSize / 2,
      maxContentW,
      promptSize,
      {
        weight: "bold",
        color: PAL.WHITE,
        align: "center",
        baseline: "middle",
        minSize: 10,
        alpha,
        layer: "title",
        id: "title:prompt",
      },
    );
    curY += promptSize + gap4;

    // Controls info
    if (singleControlLine) {
      drawFittedText(
        "MOUSE/TAP: CLICK CARD TO FLIP  //  KEYBOARD: ARROWS + ENTER",
        cx,
        curY + ctrlSize / 2,
        maxContentW,
        ctrlSize,
        {
          color: PAL.GRAY,
          align: "center",
          baseline: "middle",
          minSize: 8,
          layer: "title",
          id: "title:controls",
        },
      );
    } else {
      drawFittedText(
        "MOUSE: CLICK CARD TO FLIP",
        cx,
        curY + ctrlSize / 2,
        maxContentW,
        ctrlSize,
        {
          color: PAL.GRAY,
          align: "center",
          baseline: "middle",
          minSize: 8,
          layer: "title",
          id: "title:controls1",
        },
      );
      drawFittedText(
        "KEYBOARD: ARROW KEYS + ENTER",
        cx,
        curY + ctrlSize + ctrlGap + ctrlSize / 2,
        maxContentW,
        ctrlSize,
        {
          color: PAL.GRAY,
          align: "center",
          baseline: "middle",
          minSize: 8,
          layer: "title",
          id: "title:controls2",
        },
      );
    }

    drawCornerMuteButton();
  }

  // ── Difficulty Selection Screen ─────────────────────────
  function drawCornerBrackets(x, y, w, h, color, pad, len) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;

    // Top-left
    ctx.beginPath();
    ctx.moveTo(x - pad, y + len);
    ctx.lineTo(x - pad, y - pad);
    ctx.lineTo(x + len, y - pad);
    ctx.stroke();
    // Top-right
    ctx.beginPath();
    ctx.moveTo(x + w - len, y - pad);
    ctx.lineTo(x + w + pad, y - pad);
    ctx.lineTo(x + w + pad, y + len);
    ctx.stroke();
    // Bottom-left
    ctx.beginPath();
    ctx.moveTo(x - pad, y + h - len);
    ctx.lineTo(x - pad, y + h + pad);
    ctx.lineTo(x + len, y + h + pad);
    ctx.stroke();
    // Bottom-right
    ctx.beginPath();
    ctx.moveTo(x + w - len, y + h + pad);
    ctx.lineTo(x + w + pad, y + h + pad);
    ctx.lineTo(x + w + pad, y + h - len);
    ctx.stroke();
    ctx.restore();
  }

  function drawDifficultyScreen(dt) {
    titlePulse += dt * 0.003;
    drawBackground();

    const inner = layout.innerRect;
    const muteReserve = clamp(Math.round(Math.min(inner.w, inner.h) * 0.065), 30, 38) + 14;
    const maxContentW = Math.min(inner.w, 940);
    const headerMaxW = Math.max(120, inner.w - muteReserve * 2);
    const cx = inner.x + inner.w / 2;
    const availH = Math.max(180, inner.h - 12);
    const horizontal = inner.w >= 540 && inner.w > inner.h * 1.05;

    const titleSize = clamp(Math.min(headerMaxW * 0.095, availH * 0.095), 18, 46);
    const subSize = clamp(Math.min(headerMaxW * 0.036, availH * 0.04), 9, 16);
    const hintSize = clamp(Math.min(maxContentW * 0.025, availH * 0.032), 9, 14);
    const topGap = clamp(availH * 0.018, 4, 12);
    const sectionGap = clamp(availH * 0.045, 10, 28);
    const footerGap = clamp(availH * 0.035, 8, 22);

    const headerH = titleSize + topGap + subSize;
    const footerH = hintSize + 6;
    const availCardsH = Math.max(110, availH - headerH - footerH - sectionGap - footerGap);

    const cardsH = horizontal
      ? clamp(availCardsH, Math.min(availCardsH, 165), 290)
      : availCardsH;
    const totalGroupH = headerH + sectionGap + cardsH + footerGap + footerH;
    const startY = inner.y + Math.max(0, (availH - totalGroupH) / 2);

    // Header
    drawFittedText(
      "SELECT DIFFICULTY",
      cx,
      startY + titleSize / 2,
      headerMaxW,
      titleSize,
      {
        weight: "bold",
        color: PAL.CYAN,
        align: "center",
        baseline: "middle",
        minSize: 13,
        shadowColor: PAL.ROYAL,
        shadowBlur: 14 + Math.sin(titlePulse) * 6,
        layer: "difficulty",
        id: "diff:title",
      },
    );

    drawFittedText(
      "CHOOSE YOUR MODE",
      cx,
      startY + titleSize + topGap + subSize / 2,
      headerMaxW,
      subSize,
      {
        color: PAL.MINT,
        align: "center",
        baseline: "middle",
        minSize: 8,
        layer: "difficulty",
        id: "diff:sub",
      },
    );

    // Cards geometry
    const cardsTop = startY + headerH + sectionGap;
    const gap = horizontal
      ? clamp(Math.round(maxContentW * 0.025), 10, 24)
      : clamp(Math.round(cardsH * 0.045), 8, 18);

    const rects = [];
    if (horizontal) {
      const cardW = (maxContentW - gap * 2) / 3;
      const cardH = cardsH;
      const left = cx - maxContentW / 2;
      for (let i = 0; i < 3; i++) {
        rects.push({
          x: left + i * (cardW + gap),
          y: cardsTop,
          w: cardW,
          h: cardH,
        });
      }
    } else {
      const cardW = Math.min(maxContentW, 440);
      const cardH = (cardsH - gap * 2) / 3;
      const left = cx - cardW / 2;
      for (let i = 0; i < 3; i++) {
        rects.push({
          x: left,
          y: cardsTop + i * (cardH + gap),
          w: cardW,
          h: cardH,
        });
      }
    }

    difficultyBtnRects = [];
    for (let i = 0; i < DIFFICULTY_ORDER.length; i++) {
      const modeId = DIFFICULTY_ORDER[i];
      const mode = DIFFICULTIES[modeId];
      const rec = BEST_STORE.get(modeId);
      const r = rects[i];
      const isSelected = difficultyCursor === i;
      const radius = clamp(Math.round(Math.min(r.w, r.h) * 0.1), 8, 16);

      ctx.save();
      drawRoundedRect(r.x, r.y, r.w, r.h, radius);
      ctx.fillStyle = isSelected ? rgba(PAL.CARD_MATCHED, 0.96) : rgba(PAL.PANEL, 0.86);
      ctx.fill();
      ctx.strokeStyle = isSelected ? mode.accent : rgba(mode.accent, 0.55);
      ctx.lineWidth = isSelected ? 2.5 : 1.5;
      if (isSelected) {
        ctx.shadowColor = mode.accent;
        ctx.shadowBlur = 14;
      }
      ctx.stroke();
      ctx.restore();

      if (isSelected) {
        drawCornerBrackets(
          r.x,
          r.y,
          r.w,
          r.h,
          mode.accent,
          3,
          clamp(Math.min(r.w, r.h) * 0.14, 9, 18),
        );
      }

      const cardCx = r.x + r.w / 2;
      const textMaxW = Math.max(40, r.w - clamp(Math.round(r.w * 0.12), 16, 28));
      const bestText =
        modeId === "best-time"
          ? rec.bestScore > 0
            ? `BEST: ${rec.bestScore} (${formatStopwatch(rec.bestTimeMs)})`
            : "NO RECORD YET"
          : rec.bestScore > 0
            ? `BEST: ${rec.bestScore}`
            : "NO RECORD YET";

      if (horizontal) {
        const showDesc = r.h >= 120;
        drawFittedText(
          mode.label,
          cardCx,
          r.y + r.h * 0.2,
          textMaxW,
          clamp(Math.min(r.w * 0.13, r.h * 0.16), 14, 28),
          {
            weight: "bold",
            color: mode.accent,
            align: "center",
            baseline: "middle",
            minSize: 11,
            layer: "difficulty",
            id: `diff:${modeId}:label`,
          },
        );

        drawFittedText(
          mode.badge,
          cardCx,
          r.y + r.h * 0.41,
          textMaxW,
          clamp(Math.min(r.w * 0.085, r.h * 0.105), 10, 18),
          {
            weight: "bold",
            color: PAL.WHITE,
            align: "center",
            baseline: "middle",
            minSize: 9,
            layer: "difficulty",
            id: `diff:${modeId}:badge`,
          },
        );

        if (showDesc) {
          drawFittedText(
            mode.desc,
            cardCx,
            r.y + r.h * 0.61,
            textMaxW,
            clamp(Math.min(r.w * 0.068, r.h * 0.075), 9, 14),
            {
              color: PAL.LAVENDER,
              align: "center",
              baseline: "middle",
              minSize: 8,
              layer: "difficulty",
              id: `diff:${modeId}:desc`,
            },
          );
        }

        drawFittedText(
          bestText,
          cardCx,
          r.y + r.h * 0.83,
          textMaxW,
          clamp(Math.min(r.w * 0.068, r.h * 0.08), 9, 14),
          {
            weight: rec.bestScore > 0 ? "bold" : "normal",
            color: rec.bestScore > 0 ? PAL.GOLD : PAL.MUTED,
            align: "center",
            baseline: "middle",
            minSize: 8,
            layer: "difficulty",
            id: `diff:${modeId}:best`,
          },
        );
      } else {
        // Vertical card: compact 3-row layout
        drawFittedText(
          mode.label,
          cardCx,
          r.y + r.h * 0.24,
          textMaxW,
          clamp(r.h * 0.24, 13, 24),
          {
            weight: "bold",
            color: mode.accent,
            align: "center",
            baseline: "middle",
            minSize: 10,
            layer: "difficulty",
            id: `diff:${modeId}:label`,
          },
        );

        drawFittedText(
          `${mode.badge}  //  ${mode.desc}`,
          cardCx,
          r.y + r.h * 0.54,
          textMaxW,
          clamp(r.h * 0.145, 9, 14),
          {
            color: PAL.LAVENDER,
            align: "center",
            baseline: "middle",
            minSize: 8,
            layer: "difficulty",
            id: `diff:${modeId}:desc`,
          },
        );

        drawFittedText(
          bestText,
          cardCx,
          r.y + r.h * 0.8,
          textMaxW,
          clamp(r.h * 0.14, 8, 13),
          {
            weight: rec.bestScore > 0 ? "bold" : "normal",
            color: rec.bestScore > 0 ? PAL.GOLD : PAL.MUTED,
            align: "center",
            baseline: "middle",
            minSize: 8,
            layer: "difficulty",
            id: `diff:${modeId}:best`,
          },
        );
      }

      difficultyBtnRects.push({ id: modeId, x: r.x, y: r.y, w: r.w, h: r.h });
    }

    // Footer hint
    const hintText =
      maxContentW < 420
        ? "TAP MODE  //  1-3  //  ESC: TITLE"
        : "[ ARROWS + ENTER  //  1-3 HOTKEYS  //  TAP MODE  //  ESC: TITLE ]";
    drawFittedText(
      hintText,
      cx,
      cardsTop + cardsH + footerGap + footerH / 2,
      maxContentW,
      hintSize,
      {
        color: PAL.GRAY,
        align: "center",
        baseline: "middle",
        minSize: 8,
        layer: "difficulty",
        id: "diff:hint",
      },
    );

    drawCornerMuteButton();
  }

  // ── Preview Screen ──────────────────────────────────────
  function drawPreviewScreen() {
    drawBackground();
    drawHUD();

    for (const card of cards) {
      drawCard(card);
    }

    const b = layout.boardRect;
    const veilAlpha = 0.22 + 0.12 * Math.sin(performance.now() / 200);
    ctx.fillStyle = rgba(PAL.BG, veilAlpha);
    ctx.fillRect(b.x, b.y, b.w, b.h);

    const count = Math.max(1, Math.ceil(previewRemaining / 1000));

    const badgeW = clamp(b.w * 0.72, Math.min(b.w - 12, 160), Math.min(b.w - 12, 360));
    const badgeH = clamp(b.h * 0.28, Math.min(b.h - 12, 74), Math.min(b.h - 12, 148));
    const badgeX = b.x + (b.w - badgeW) / 2;
    const badgeY = b.y + (b.h - badgeH) / 2;
    lastOverlayRect = { x: badgeX, y: badgeY, w: badgeW, h: badgeH };

    drawRoundedRect(badgeX, badgeY, badgeW, badgeH, clamp(badgeH * 0.14, 8, 16));
    ctx.fillStyle = rgba(PAL.CARD_MATCHED, 0.94);
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = PAL.CYAN;
    ctx.lineWidth = 2;
    ctx.shadowColor = PAL.CYAN;
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.restore();

    const maxTextW = Math.max(40, badgeW - 20);
    const cx = badgeX + badgeW / 2;
    drawFittedText(
      count.toString(),
      cx,
      badgeY + badgeH * 0.37,
      maxTextW,
      clamp(badgeH * 0.42, 22, 54),
      {
        weight: "bold",
        color: PAL.CYAN,
        align: "center",
        baseline: "middle",
        minSize: 16,
        layer: "overlay",
        id: "preview:count",
      },
    );

    drawFittedText(
      "MEMORIZE THE CARDS",
      cx,
      badgeY + badgeH * 0.77,
      maxTextW,
      clamp(badgeH * 0.145, 10, 17),
      {
        color: PAL.ICE,
        align: "center",
        baseline: "middle",
        minSize: 8,
        layer: "overlay",
        id: "preview:label",
      },
    );
  }

  // ── Game Screen ─────────────────────────────────────────
  function drawGameScreen() {
    drawBackground();
    drawHUD();

    for (const card of cards) {
      drawCard(card);
    }

    drawSelector();
    drawParticles();
  }

  // ── Win & Lose Modal Screen ─────────────────────────────
  function drawEndScreen(isWin) {
    drawBackground();
    drawHUD();

    for (const card of cards) {
      drawCard(card);
    }

    drawParticles();

    ctx.fillStyle = rgba(PAL.BG, 0.76);
    ctx.fillRect(0, 0, layout.vw, layout.vh);

    const mode = DIFFICULTIES[difficulty];
    const inner = layout.innerRect;
    const compact = inner.h < 420;
    const modalW = clamp(
      inner.w * 0.88,
      Math.min(inner.w, 270),
      Math.min(inner.w, 560),
    );
    const modalH = clamp(
      inner.h * (compact ? 0.88 : 0.72),
      Math.min(inner.h, 230),
      Math.min(inner.h, 480),
    );
    const modalX = inner.x + (inner.w - modalW) / 2;
    const modalY = inner.y + (inner.h - modalH) / 2;
    lastModalRect = { x: modalX, y: modalY, w: modalW, h: modalH };

    const accent = isWin ? PAL.MINT : PAL.RED;
    drawRoundedRect(modalX, modalY, modalW, modalH, clamp(Math.min(modalW, modalH) * 0.06, 10, 18));
    ctx.fillStyle = rgba(PAL.CARD_MATCHED, 0.96);
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.restore();

    const padX = clamp(modalW * 0.07, 14, 30);
    const padY = clamp(modalH * 0.07, 12, 26);
    const maxTextW = Math.max(80, modalW - padX * 2);
    const cx = modalX + modalW / 2;

    // Reserve bottom button region cleanly so text never overlaps buttons
    const btnGapX = clamp(Math.round(modalW * 0.04), 8, 18);
    const stackButtons = modalW < 270;
    const btnH = clamp(Math.round(modalH * (compact ? 0.16 : 0.115)), 32, 46);
    const btnAreaH = stackButtons ? btnH * 2 + 8 : btnH;
    const btnTopGap = clamp(Math.round(modalH * 0.045), 10, 22);
    const contentAvailH = Math.max(80, modalH - padY * 2 - btnAreaH - btnTopGap);

    const matched = cards.filter((c) => c.matched).length / 2;
    const rows = [];

    if (compact) {
      rows.push({
        id: "modal:title",
        text: isWin ? "SYSTEM UNLOCKED" : "SYSTEM LOCKED",
        size: clamp(modalW * 0.078, 17, 32),
        weight: "bold",
        color: accent,
        shadowColor: accent,
        shadowBlur: 12,
        gapAfter: clamp(contentAvailH * 0.045, 5, 12),
      });
    } else {
      const tSize = clamp(Math.min(modalW * 0.095, contentAvailH * 0.15), 20, 42);
      rows.push({
        id: "modal:title1",
        text: "SYSTEM",
        size: tSize,
        weight: "bold",
        color: accent,
        shadowColor: accent,
        shadowBlur: 12,
        gapAfter: clamp(contentAvailH * 0.02, 4, 8),
      });
      rows.push({
        id: "modal:title2",
        text: isWin ? "UNLOCKED" : "LOCKED",
        size: tSize,
        weight: "bold",
        color: accent,
        shadowColor: accent,
        shadowBlur: 12,
        gapAfter: clamp(contentAvailH * 0.045, 6, 14),
      });
    }

    rows.push({
      id: "modal:mode",
      text: `MODE: ${mode.label}`,
      size: clamp(contentAvailH * 0.068, 10, 16),
      weight: "bold",
      color: mode.accent,
      gapAfter: clamp(contentAvailH * 0.05, 6, 16),
    });

    if (isWin) {
      rows.push({
        id: "modal:score",
        text: `SCORE: ${score}`,
        size: clamp(Math.min(modalW * 0.08, contentAvailH * 0.125), 16, 34),
        weight: "bold",
        color: PAL.GOLD,
        gapAfter: clamp(contentAvailH * 0.035, 5, 12),
      });

      if (lastWinMeta && lastWinMeta.isNewBestScore) {
        rows.push({
          id: "modal:new-best",
          text: "★ NEW BEST SCORE! ★",
          size: clamp(contentAvailH * 0.072, 11, 17),
          weight: "bold",
          color: PAL.MINT,
          gapAfter: clamp(contentAvailH * 0.04, 5, 12),
        });
      }

      if (difficulty === "best-time") {
        rows.push({
          id: "modal:stats",
          text: `TIME: ${formatStopwatch(elapsedMs)}  |  MISSES: ${misses}`,
          size: clamp(contentAvailH * 0.068, 10, 16),
          weight: "normal",
          color: PAL.ICE,
          gapAfter: clamp(contentAvailH * 0.03, 4, 10),
        });
        if (lastWinMeta) {
          const bestLine =
            lastWinMeta.isNewBestScore && lastWinMeta.prevBestScore > 0
              ? `PREV BEST: ${lastWinMeta.prevBestScore}  |  FASTEST: ${formatStopwatch(lastWinMeta.bestTimeMs)}`
              : `BEST: ${lastWinMeta.bestScore}  |  FASTEST: ${formatStopwatch(lastWinMeta.bestTimeMs)}`;
          rows.push({
            id: "modal:best",
            text: bestLine,
            size: clamp(contentAvailH * 0.062, 10, 15),
            weight: "normal",
            color: PAL.GOLD,
            gapAfter: 0,
          });
        }
      } else {
        rows.push({
          id: "modal:stats",
          text: `TIME LEFT: ${Math.floor(timer)}s  |  MISSES: ${misses}`,
          size: clamp(contentAvailH * 0.068, 10, 16),
          weight: "normal",
          color: PAL.GRAY,
          gapAfter: clamp(contentAvailH * 0.03, 4, 10),
        });
        if (lastWinMeta && lastWinMeta.bestScore > 0) {
          rows.push({
            id: "modal:best",
            text: `BEST SCORE: ${lastWinMeta.bestScore}`,
            size: clamp(contentAvailH * 0.062, 10, 15),
            weight: "normal",
            color: PAL.GOLD,
            gapAfter: 0,
          });
        }
      }
    } else {
      rows.push({
        id: "modal:pairs",
        text: `PAIRS FOUND: ${matched}/${TOTAL_PAIRS}`,
        size: clamp(Math.min(modalW * 0.065, contentAvailH * 0.105), 13, 24),
        weight: "bold",
        color: PAL.ICE,
        gapAfter: clamp(contentAvailH * 0.04, 6, 14),
      });
      rows.push({
        id: "modal:misses",
        text: `MISSES: ${misses}`,
        size: clamp(contentAvailH * 0.075, 11, 18),
        weight: "normal",
        color: PAL.GRAY,
        gapAfter: 0,
      });
    }

    const totalH = rows.reduce((acc, r) => acc + r.size + r.gapAfter, 0);
    const k = totalH > contentAvailH ? contentAvailH / totalH : 1;
    let curY = modalY + padY + Math.max(0, (contentAvailH - totalH * k) / 2);

    for (const row of rows) {
      const sz = Math.max(8, row.size * k);
      drawFittedText(row.text, cx, curY + sz / 2, maxTextW, sz, {
        weight: row.weight,
        color: row.color,
        align: "center",
        baseline: "middle",
        minSize: 8,
        shadowColor: row.shadowColor || null,
        shadowBlur: row.shadowBlur || 0,
        alpha: row.alpha !== undefined ? row.alpha : 1,
        layer: "modal",
        id: row.id,
      });
      curY += sz + row.gapAfter * k;
    }

    // Action buttons
    const btnsY = modalY + modalH - padY - btnAreaH;
    const playLabel = isWin ? "PLAY AGAIN" : "TRY AGAIN";
    const playAccent = isWin ? PAL.MINT : PAL.CYAN;
    let rPlay;
    let rMode;
    if (stackButtons) {
      rPlay = { x: modalX + padX, y: btnsY, w: maxTextW, h: btnH };
      rMode = { x: modalX + padX, y: btnsY + btnH + 8, w: maxTextW, h: btnH };
    } else {
      const bw = (maxTextW - btnGapX) / 2;
      rPlay = { x: modalX + padX, y: btnsY, w: bw, h: btnH };
      rMode = { x: modalX + padX + bw + btnGapX, y: btnsY, w: bw, h: btnH };
    }

    const drawModalBtn = (rect, label, btnColor, focused, id) => {
      const r = clamp(Math.round(rect.h * 0.22), 6, 10);
      ctx.save();
      drawRoundedRect(rect.x, rect.y, rect.w, rect.h, r);
      ctx.fillStyle = focused ? rgba(btnColor, 0.22) : rgba(PAL.PANEL, 0.9);
      ctx.fill();
      ctx.strokeStyle = focused ? btnColor : rgba(btnColor, 0.55);
      ctx.lineWidth = focused ? 2.5 : 1.5;
      if (focused) {
        ctx.shadowColor = btnColor;
        ctx.shadowBlur = 10;
      }
      ctx.stroke();
      ctx.restore();

      drawFittedText(
        label,
        rect.x + rect.w / 2,
        rect.y + rect.h / 2,
        Math.max(24, rect.w - 14),
        clamp(rect.h * 0.38, 10, 15),
        {
          weight: "bold",
          color: focused ? PAL.WHITE : btnColor,
          align: "center",
          baseline: "middle",
          minSize: 8,
          layer: "modal",
          id,
        },
      );
    };

    drawModalBtn(rPlay, playLabel, playAccent, endFocus === 0, "modal:btn-play-again");
    drawModalBtn(rMode, "CHANGE MODE", PAL.GOLD, endFocus === 1, "modal:btn-change-mode");
    endBtnRects = { playAgain: rPlay, changeMode: rMode };

    drawCornerMuteButton();
  }

  // ── Update Flip Animations (deterministic) ──────────────
  function updateFlips(simDt) {
    const delta = simDt / FLIP_DURATION;
    for (const card of cards) {
      if (card._flipTarget !== undefined) {
        if (card.flipProgress < card._flipTarget) {
          card.flipProgress = Math.min(card._flipTarget, card.flipProgress + delta);
        } else if (card.flipProgress > card._flipTarget) {
          card.flipProgress = Math.max(card._flipTarget, card.flipProgress - delta);
        }
        card.flipped = card.flipProgress >= 0.5;
        if (card.flipProgress === card._flipTarget) {
          card.flipped = card._flipTarget === 1;
          card._flipTarget = undefined;
        }
      }
    }
  }

  // ── Input Handling ──────────────────────────────────────
  function toCanvasCoords(px, py) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: ((px - rect.left) / rect.width) * layout.vw,
      y: ((py - rect.top) / rect.height) * layout.vh,
    };
  }

  function pointInRect(pt, rect, pad = 0) {
    if (!pt || !rect) return false;
    return (
      pt.x >= rect.x - pad &&
      pt.x <= rect.x + rect.w + pad &&
      pt.y >= rect.y - pad &&
      pt.y <= rect.y + rect.h + pad
    );
  }

  function isMuteButtonHit(px, py) {
    if (!muteBtnRect) return false;
    const pt = toCanvasCoords(px, py);
    return pointInRect(pt, muteBtnRect, 4);
  }

  function canActOnDifficulty() {
    return (
      gState === STATE.DIFFICULTY &&
      performance.now() - screenEnteredAt >= SCREEN_GRACE_MS
    );
  }

  function getCardAt(px, py) {
    const pt = toCanvasCoords(px, py);
    if (!pt) return null;
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        const cx = layout.cardX(c);
        const cy = layout.cardY(r);
        if (
          pt.x >= cx &&
          pt.x <= cx + layout.cardW &&
          pt.y >= cy &&
          pt.y <= cy + layout.cardH
        ) {
          return { row: r, col: c };
        }
      }
    }
    return null;
  }

  function canRestartFromEnd() {
    return (
      (gState === STATE.WIN || gState === STATE.LOSE) &&
      performance.now() - endScreenAt >= END_GRACE_MS
    );
  }

  function handlePointerAction(clientX, clientY) {
    if (isMuteButtonHit(clientX, clientY)) {
      SFX.toggleMute();
      return;
    }
    const pt = toCanvasCoords(clientX, clientY);
    if (gState === STATE.TITLE) {
      enterDifficultySelect();
      return;
    }
    if (gState === STATE.DIFFICULTY) {
      if (!canActOnDifficulty()) return;
      for (const btn of difficultyBtnRects) {
        if (pointInRect(pt, btn)) {
          startGame(btn.id);
          return;
        }
      }
      return;
    }
    if (gState === STATE.PREVIEW || gState === STATE.PLAYING) {
      if (pointInRect(pt, menuBtnRect, 4)) {
        enterDifficultySelect();
        return;
      }
      if (gState === STATE.PLAYING) {
        const hit = getCardAt(clientX, clientY);
        if (hit) {
          selectRow = hit.row;
          selectCol = hit.col;
          selectCard(hit.row, hit.col);
        }
      }
      return;
    }
    if (gState === STATE.WIN || gState === STATE.LOSE) {
      if (!canRestartFromEnd()) return;
      if (pointInRect(pt, endBtnRects.playAgain, 4)) {
        startGame(difficulty);
      } else if (pointInRect(pt, endBtnRects.changeMode, 4)) {
        enterDifficultySelect();
      }
    }
  }

  // Mouse
  canvas.addEventListener("click", (e) => {
    if (performance.now() - lastTouchTime < TOUCH_GHOST_MS) return;
    SFX.unlock();
    handlePointerAction(e.clientX, e.clientY);
  });

  canvas.addEventListener("mousemove", (e) => {
    const pt = toCanvasCoords(e.clientX, e.clientY);
    if (!pt) return;
    if (gState === STATE.DIFFICULTY) {
      for (let i = 0; i < difficultyBtnRects.length; i++) {
        if (pointInRect(pt, difficultyBtnRects[i])) {
          if (difficultyCursor !== i) {
            difficultyCursor = i;
          }
          break;
        }
      }
    } else if (gState === STATE.WIN || gState === STATE.LOSE) {
      if (pointInRect(pt, endBtnRects.playAgain)) {
        endFocus = 0;
      } else if (pointInRect(pt, endBtnRects.changeMode)) {
        endFocus = 1;
      }
    }
  });

  // Touch
  canvas.addEventListener(
    "touchstart",
    (e) => {
      e.preventDefault();
      SFX.unlock();
      lastTouchTime = performance.now();
      const touch =
        (e.changedTouches && e.changedTouches[0]) ||
        (e.touches && e.touches[0]);
      if (!touch) return;
      handlePointerAction(touch.clientX, touch.clientY);
    },
    { passive: false },
  );

  // Keyboard
  window.addEventListener("keydown", (e) => {
    if (
      e.key === "ArrowUp" ||
      e.key === "ArrowDown" ||
      e.key === "ArrowLeft" ||
      e.key === "ArrowRight" ||
      e.key === " "
    ) {
      e.preventDefault();
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return;
    SFX.unlock();

    if (e.key === "m" || e.key === "M") {
      if (!e.repeat) SFX.toggleMute();
      return;
    }

    if (gState === STATE.TITLE) {
      if (e.repeat || IGNORED_START_KEYS.has(e.key)) return;
      enterDifficultySelect();
      return;
    }

    if (gState === STATE.DIFFICULTY) {
      if (e.repeat) return;
      switch (e.key) {
        case "Escape":
          gState = STATE.TITLE;
          SFX.cursorMove();
          break;
        case "ArrowLeft":
        case "ArrowUp":
          difficultyCursor = (difficultyCursor + 2) % 3;
          SFX.cursorMove();
          break;
        case "ArrowRight":
        case "ArrowDown":
          difficultyCursor = (difficultyCursor + 1) % 3;
          SFX.cursorMove();
          break;
        case "1":
          if (canActOnDifficulty()) startGame("beginner");
          break;
        case "2":
          if (canActOnDifficulty()) startGame("pro");
          break;
        case "3":
          if (canActOnDifficulty()) startGame("best-time");
          break;
        case "Enter":
        case " ":
          if (canActOnDifficulty()) {
            startGame(DIFFICULTY_ORDER[difficultyCursor]);
          }
          break;
      }
      return;
    }

    if (gState === STATE.WIN || gState === STATE.LOSE) {
      if (e.repeat || !canRestartFromEnd()) return;
      if (e.key === "Escape") {
        enterDifficultySelect();
      } else if (
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight" ||
        e.key === "ArrowUp" ||
        e.key === "ArrowDown"
      ) {
        endFocus = endFocus === 0 ? 1 : 0;
        SFX.cursorMove();
      } else if (e.key === "Enter" || e.key === " ") {
        if (endFocus === 0) {
          startGame(difficulty);
        } else {
          enterDifficultySelect();
        }
      }
      return;
    }

    if (gState === STATE.PREVIEW) {
      if (!e.repeat && e.key === "Escape") {
        enterDifficultySelect();
      }
      return;
    }

    if (gState === STATE.PLAYING) {
      switch (e.key) {
        case "Escape":
          if (!e.repeat) enterDifficultySelect();
          break;
        case "ArrowUp": {
          const next = Math.max(0, selectRow - 1);
          if (next !== selectRow) {
            selectRow = next;
            SFX.cursorMove();
          }
          break;
        }
        case "ArrowDown": {
          const next = Math.min(GRID_ROWS - 1, selectRow + 1);
          if (next !== selectRow) {
            selectRow = next;
            SFX.cursorMove();
          }
          break;
        }
        case "ArrowLeft": {
          const next = Math.max(0, selectCol - 1);
          if (next !== selectCol) {
            selectCol = next;
            SFX.cursorMove();
          }
          break;
        }
        case "ArrowRight": {
          const next = Math.min(GRID_COLS - 1, selectCol + 1);
          if (next !== selectCol) {
            selectCol = next;
            SFX.cursorMove();
          }
          break;
        }
        case "Enter":
        case " ":
          if (e.repeat) return;
          selectCard(selectRow, selectCol);
          break;
      }
    }
  });

  // ── Main Loop ───────────────────────────────────────────
  let lastTime = performance.now();

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      lastTime = performance.now();
    }
  });

  function gameLoop(now) {
    const rawDt = now - lastTime;
    const dt = Math.max(0, rawDt);
    const simDt = Math.min(dt, 100);
    const visualDt = Math.min(dt, 50);
    lastTime = now;

    // Frame guard for late-settling viewport/DPR changes
    const cur = getViewportSize();
    const dpr = getRenderDpr();
    if (
      !layout ||
      cur.vw !== layout.vw ||
      cur.vh !== layout.vh ||
      dpr !== layout.dpr
    ) {
      resize();
    }

    // Update timer (PLAYING only)
    if (gState === STATE.PLAYING) {
      const mode = DIFFICULTIES[difficulty];
      elapsedMs += simDt;
      if (mode.timeLimit !== null) {
        timerAccum += simDt;
        if (timerAccum >= 1000) {
          const elapsed = Math.floor(timerAccum / 1000);
          timerAccum -= elapsed * 1000;
          const prevTimer = timer;
          timer = Math.max(0, timer - elapsed);
          if (timer <= 0) {
            timer = 0;
            gState = STATE.LOSE;
            pendingAction = null;
            endScreenAt = performance.now();
            endFocus = 0;
            SFX.lose();
          } else if (timer !== prevTimer) {
            if (mode.warnAt !== null && timer === mode.warnAt) {
              SFX.lowTimeTick(timer, true);
            } else if (timer <= 10 && timer > 0) {
              SFX.lowTimeTick(timer, false);
            }
          }
        }
      } else {
        // Best Time mode: untimed count-up stopwatch
        timer = elapsedMs / 1000;
      }
    }

    // Update preview countdown
    if (gState === STATE.PREVIEW) {
      previewRemaining = Math.max(0, previewRemaining - simDt);
      const count = Math.max(1, Math.ceil(previewRemaining / 1000));
      if (previewRemaining > 0 && count !== lastPreviewCount) {
        lastPreviewCount = count;
        SFX.previewTick(count);
      }
      if (previewRemaining <= 0) {
        gState = STATE.PLAYING;
        for (const card of cards) {
          card._flipTarget = 0;
          card.matched = false;
        }
        locked = false;
        animating = false;
        pendingAction = null;
        SFX.previewFlipDown();
      }
    }

    // Update deterministic flip animations & pending game action
    updateFlips(simDt);
    if (pendingAction && gState === STATE.PLAYING) {
      pendingAction.remaining -= simDt;
      if (pendingAction.remaining <= 0) {
        const fn = pendingAction.fn;
        pendingAction = null;
        fn();
      }
    }

    updateParticles(visualDt);

    // Draw
    frameTextBoxes = [];
    lastOverlayRect = null;
    lastModalRect = null;
    muteBtnRect = null;
    difficultyBtnRects = [];
    endBtnRects = { playAgain: null, changeMode: null };
    menuBtnRect = null;

    switch (gState) {
      case STATE.TITLE:
        drawTitleScreen(visualDt);
        break;
      case STATE.DIFFICULTY:
        drawDifficultyScreen(visualDt);
        break;
      case STATE.PREVIEW:
        drawPreviewScreen();
        break;
      case STATE.PLAYING:
        drawGameScreen();
        break;
      case STATE.WIN:
        drawEndScreen(true);
        break;
      case STATE.LOSE:
        drawEndScreen(false);
        break;
    }

    lastFrameTextBoxes = frameTextBoxes;
    requestAnimationFrame(gameLoop);
  }

  // ── Read-Only Verification Hook ─────────────────────────
  window.__FLASH_DEBUG__ = {
    getSnapshot() {
      const rect = canvas.getBoundingClientRect();
      return {
        state: gState,
        difficulty,
        difficultyCursor,
        timeLimit: DIFFICULTIES[difficulty].timeLimit,
        elapsedMs,
        bestRecords: BEST_STORE.getAll(),
        lastWinMeta: lastWinMeta ? { ...lastWinMeta } : null,
        endFocus,
        timer,
        misses,
        score,
        matchStreak,
        locked,
        animating,
        previewRemaining,
        endScreenAt,
        selectRow,
        selectCol,
        audio: SFX.getState(),
        muteBtnRect: muteBtnRect ? { ...muteBtnRect } : null,
        menuBtnRect: menuBtnRect ? { ...menuBtnRect } : null,
        difficultyBtnRects: difficultyBtnRects.map((r) => ({ ...r })),
        endBtnRects: {
          playAgain: endBtnRects.playAgain ? { ...endBtnRects.playAgain } : null,
          changeMode: endBtnRects.changeMode ? { ...endBtnRects.changeMode } : null,
        },
        layout: layout
          ? {
              vw: layout.vw,
              vh: layout.vh,
              dpr: layout.dpr,
              orientation: layout.orientation,
              hudMode: layout.hudMode,
              cardW: layout.cardW,
              cardH: layout.cardH,
              cardGap: layout.cardGap,
              cardRadius: layout.cardRadius,
              safeRect: { ...layout.safeRect },
              innerRect: { ...layout.innerRect },
              hudRect: { ...layout.hudRect },
              boardRect: { ...layout.boardRect },
            }
          : null,
        cards: cards.map((c) => ({
          row: c.row,
          col: c.col,
          shape: c.shape,
          color: c.color,
          matched: c.matched,
          flipped: c.flipped,
          flipProgress: c.flipProgress,
          rect: layout
            ? {
                x: layout.cardX(c.col),
                y: layout.cardY(c.row),
                w: layout.cardW,
                h: layout.cardH,
              }
            : null,
        })),
        textBoxes: lastFrameTextBoxes.slice(),
        overlayRect: lastOverlayRect ? { ...lastOverlayRect } : null,
        modalRect: lastModalRect ? { ...lastModalRect } : null,
        canvasCss: {
          width: rect.width,
          height: rect.height,
        },
        canvasBacking: {
          width: canvas.width,
          height: canvas.height,
        },
        dpr: window.devicePixelRatio || 1,
      };
    },
  };

  // ── Start ───────────────────────────────────────────────
  requestAnimationFrame(gameLoop);
})();
