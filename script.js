// Herbarium Caliper - Basic Game Initialization

// 1. Get the canvas element and its 2D drawing context
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const statusText = document.getElementById("statusText");

// Logical canvas dimensions (used for all game coordinates)
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 500;

/**
 * Configure canvas dimensions with devicePixelRatio for crisp rendering on desktop displays.
 */
function setupCanvasDimensions() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = CANVAS_WIDTH * dpr;
  canvas.height = CANVAS_HEIGHT * dpr;
  canvas.style.width = `${CANVAS_WIDTH}px`;
  canvas.style.height = `${CANVAS_HEIGHT}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// 2. Game state management
const gameState = {
  isRunning: false,
  lastTime: 0,
  elapsedTime: 0,
  currentScreen: "menu", // "menu" | "playing" | "levelComplete"
  selectedLevel: 1,
  unlockedLevel: 1,
  soundEnabled: true,
  musicEnabled: false,
  // Ambient floating particles for subtle greenhouse atmosphere
  particles: Array.from({ length: 14 }, (_, i) => ({
    x: (i * 67) % CANVAS_WIDTH,
    y: (i * 43) % CANVAS_HEIGHT,
    radius: 1.5 + (i % 3),
    speedY: 8 + (i % 4) * 3,
    driftOffset: i * 0.8,
  })),
  // Pressed flora caliper state
  caliper: {
    x: 260,
    y: 230,
    beamLength: 280,
    minGap: 20,
    maxGap: 240,
    targetGap: 100,
    currentGap: 100,
    isDragging: false,
    keys: { left: false, right: false },
  },
  // Exact width measurement & sorting state
  score: 0,
  correctCount: 0,
  rejectedCount: 0,
  levelGoal: 5,
  timeRemaining: 60,
  sporeLevel: 0,
  activeLane: 0, // 0 = top/only lane, 1 = bottom lane (Level 2+)
  toleranceMm: 3.0,
  trayPulse: { accept: 0, reject: 0 },
  feedback: {
    text: "",
    type: "", // "success" | "error"
    timer: 0,
  },
  // Incoming botanical parts conveyor system
  conveyor: {
    parts: [],
    spawnTimer: 1.8,
    spawnInterval: 2.8,
    speed: 65,
    beltOffset: 0,
  },
  // Ebb and flood tide current mechanics
  tide: {
    phase: "ebb", // "ebb" (rightward +1) | "flood" (leftward -1)
    timer: 0,
    duration: 12,
  },
  // Moving obstacles for Level 3
  obstacles: [],
  // Spore contamination cycle system
  contamination: {
    active: false,
    timer: 0,
    safeDuration: 14,
    activeDuration: 5,
    spores: Array.from({ length: 18 }, (_, i) => ({
      x: 170 + ((i * 53) % 450),
      y: 120 + ((i * 37) % 240),
      r: 3 + (i % 4),
      speed: 18 + (i % 5) * 6,
      phase: i * 0.7,
    })),
  },
};

// Accept and Reject sorting tray areas on the workstation
const REJECT_TRAY = { x: 185, y: 382, w: 115, h: 46, label: "REJECT" };
const ACCEPT_TRAY = { x: 500, y: 382, w: 115, h: 46, label: "ACCEPT" };

// Distinct pressed flora part definitions with different widths and shapes
const BOTANICAL_TYPES = [
  { name: "Pine Needle", baseWidth: 38, color: "#3d7a47", shape: "needle" },
  { name: "Birch Leaf", baseWidth: 72, color: "#5fa35b", shape: "oval" },
  { name: "Pressed Daisy", baseWidth: 102, color: "#e9c46a", shape: "flower" },
  { name: "Fern Frond", baseWidth: 134, color: "#4a8f5d", shape: "fern" },
  { name: "Lotus Petal", baseWidth: 168, color: "#e07a5f", shape: "broad" },
];

// Menu & UI elements
const mainMenu = document.getElementById("mainMenu");
const playBtn = document.getElementById("playBtn");
const instructionsBtn = document.getElementById("instructionsBtn");
const soundToggleBtn = document.getElementById("soundToggleBtn");
const musicToggleBtn = document.getElementById("musicToggleBtn");
const instructionsModal = document.getElementById("instructionsModal");
const closeInstructionsBtn = document.getElementById("closeInstructionsBtn");
const pauseBtn = document.getElementById("pauseBtn");
const pauseModal = document.getElementById("pauseModal");
const resumeBtn = document.getElementById("resumeBtn");
const pauseRestartBtn = document.getElementById("pauseRestartBtn");
const pauseMenuBtn = document.getElementById("pauseMenuBtn");
const gameOverModal = document.getElementById("gameOverModal");
const gameOverStats = document.getElementById("gameOverStats");
const gameOverRestartBtn = document.getElementById("gameOverRestartBtn");
const gameOverMenuBtn = document.getElementById("gameOverMenuBtn");
const backToMenuBtn = document.getElementById("backToMenuBtn");
const levelCompleteModal = document.getElementById("levelCompleteModal");
const levelCompleteTitle = document.getElementById("levelCompleteTitle");
const levelCompleteStats = document.getElementById("levelCompleteStats");
const nextLevelBtn = document.getElementById("nextLevelBtn");
const completeMenuBtn = document.getElementById("completeMenuBtn");
const levelButtons = document.querySelectorAll(".level-btn");

/**
 * Play a gentle UI click tone using the Web Audio API when sound is enabled.
 */
function playClickSound() {
  if (!gameState.soundEnabled) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;

  const audioCtx = new AudioCtx();
  const oscillator = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();

  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(520, audioCtx.currentTime);
  gainNode.gain.setValueAtTime(0.06, audioCtx.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);

  oscillator.connect(gainNode);
  gainNode.connect(audioCtx.destination);

  oscillator.start();
  oscillator.stop(audioCtx.currentTime + 0.12);
}

const STORAGE_KEY = "herbariumCaliperUnlockedLevel";

/**
 * Sync the level selection buttons in the main menu with gameState.unlockedLevel.
 */
function syncLevelButtonsUI() {
  levelButtons.forEach((btn) => {
    const lvl = Number(btn.dataset.level);
    const numSpan = btn.querySelector(".level-num");
    if (lvl <= gameState.unlockedLevel) {
      btn.disabled = false;
      btn.classList.remove("locked");
      if (numSpan) numSpan.textContent = `Level ${lvl}`;
    } else {
      btn.disabled = true;
      btn.classList.add("locked");
      if (numSpan) numSpan.textContent = `🔒 Level ${lvl}`;
    }
  });
}

/**
 * Load saved unlocked level progress from localStorage.
 */
function loadUnlockedProgress() {
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (saved >= 1 && saved <= 5) {
      gameState.unlockedLevel = saved;
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
  syncLevelButtonsUI();
}

/**
 * Save unlocked level progress to localStorage.
 */
function saveUnlockedProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, String(gameState.unlockedLevel));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

let musicInterval = null;

/**
 * Toggle gentle ambient greenhouse background music using Web Audio API.
 */
function updateBackgroundMusic() {
  if (musicInterval) {
    clearInterval(musicInterval);
    musicInterval = null;
  }
  if (!gameState.musicEnabled) return;

  const notes = [261.63, 329.63, 392.0, 523.25]; // C4, E4, G4, C5
  let step = 0;
  musicInterval = setInterval(() => {
    if (!gameState.musicEnabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctxAudio = new AudioCtx();
    const osc = ctxAudio.createOscillator();
    const gain = ctxAudio.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(notes[step % notes.length], ctxAudio.currentTime);
    gain.gain.setValueAtTime(0.02, ctxAudio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctxAudio.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctxAudio.destination);
    osc.start();
    osc.stop(ctxAudio.currentTime + 0.6);
    step++;
  }, 900);
}

/**
 * Start or restart the currently selected level, resetting all level state.
 */
function startSelectedLevel() {
  gameState.currentScreen = "playing";
  gameState.score = 0;
  gameState.correctCount = 0;
  gameState.rejectedCount = 0;
  gameState.levelGoal =
    gameState.selectedLevel === 1
      ? 5
      : gameState.selectedLevel === 2
      ? 10
      : gameState.selectedLevel === 3
      ? 12
      : gameState.selectedLevel === 4
      ? 15
      : 18;
  gameState.timeRemaining =
    gameState.selectedLevel === 5
      ? 38
      : gameState.selectedLevel === 4
      ? 40
      : gameState.selectedLevel === 3
      ? 45
      : 60;
  gameState.sporeLevel = 0;
  gameState.activeLane = 0;
  gameState.conveyor.parts = [];
  gameState.conveyor.spawnTimer = 1.8;
  gameState.conveyor.speed =
    gameState.selectedLevel === 1
      ? 65
      : gameState.selectedLevel === 2
      ? 92
      : gameState.selectedLevel === 3
      ? 118
      : gameState.selectedLevel === 4
      ? 142
      : 165;
  gameState.conveyor.spawnInterval =
    gameState.selectedLevel === 1
      ? 2.8
      : gameState.selectedLevel === 2
      ? 2.0
      : gameState.selectedLevel === 3
      ? 1.35
      : gameState.selectedLevel === 4
      ? 1.1
      : 0.9;
  gameState.tide.phase = "ebb";
  gameState.tide.timer = 0;
  gameState.tide.duration =
    gameState.selectedLevel === 5
      ? 5
      : gameState.selectedLevel === 4
      ? 6
      : gameState.selectedLevel === 3
      ? 8
      : 12;
  gameState.contamination.active = false;
  gameState.contamination.timer = 0;
  gameState.contamination.safeDuration =
    gameState.selectedLevel === 5 ? 9 : gameState.selectedLevel === 4 ? 10 : 14;
  gameState.contamination.activeDuration = gameState.selectedLevel >= 4 ? 6 : 5;
  gameState.feedback = { text: "", type: "", timer: 0 };
  gameState.obstacles =
    gameState.selectedLevel >= 3
      ? [
          { x: 310, y: 315, baseY: 315, radius: 13, speed: 2.4, phase: 0 },
          { x: 490, y: 335, baseY: 335, radius: 13, speed: 2.8, phase: 1.8 },
        ]
      : [];
  gameState.toleranceMm =
    gameState.selectedLevel === 1
      ? 3.5
      : gameState.selectedLevel === 2
      ? 2.2
      : gameState.selectedLevel === 3
      ? 1.5
      : gameState.selectedLevel === 4
      ? 1.2
      : 1.0;

  mainMenu.classList.add("hidden");
  levelCompleteModal.classList.add("hidden");
  pauseModal.classList.add("hidden");
  gameOverModal.classList.add("hidden");
  pauseBtn.classList.remove("hidden");
  backToMenuBtn.classList.remove("hidden");
  statusText.textContent = `Playing - Level ${gameState.selectedLevel}`;
}

/**
 * Return to the main menu from any screen.
 */
function returnToMainMenu() {
  gameState.currentScreen = "menu";
  mainMenu.classList.remove("hidden");
  levelCompleteModal.classList.add("hidden");
  pauseModal.classList.add("hidden");
  gameOverModal.classList.add("hidden");
  pauseBtn.classList.add("hidden");
  backToMenuBtn.classList.add("hidden");
  statusText.textContent = "Main Menu";
}
function setupMenuEvents() {
  levelButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const lvl = Number(btn.dataset.level);
      if (lvl > gameState.unlockedLevel) return;
      levelButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      gameState.selectedLevel = lvl;
      playClickSound();
    });
  });

  playBtn.addEventListener("click", () => {
    playClickSound();
    startSelectedLevel();
  });

  nextLevelBtn.addEventListener("click", () => {
    playClickSound();
    if (gameState.selectedLevel < 5) {
      gameState.selectedLevel += 1;
    }
    startSelectedLevel();
  });

  completeMenuBtn.addEventListener("click", () => {
    playClickSound();
    returnToMainMenu();
  });

  pauseBtn.addEventListener("click", () => {
    if (gameState.currentScreen !== "playing") return;
    playClickSound();
    gameState.currentScreen = "paused";
    pauseModal.classList.remove("hidden");
    statusText.textContent = "Paused";
  });

  resumeBtn.addEventListener("click", () => {
    playClickSound();
    gameState.currentScreen = "playing";
    pauseModal.classList.add("hidden");
    statusText.textContent = `Playing - Level ${gameState.selectedLevel}`;
  });

  pauseRestartBtn.addEventListener("click", () => {
    playClickSound();
    startSelectedLevel();
  });

  pauseMenuBtn.addEventListener("click", () => {
    playClickSound();
    returnToMainMenu();
  });

  gameOverRestartBtn.addEventListener("click", () => {
    playClickSound();
    startSelectedLevel();
  });

  gameOverMenuBtn.addEventListener("click", () => {
    playClickSound();
    returnToMainMenu();
  });

  musicToggleBtn.addEventListener("click", () => {
    gameState.musicEnabled = !gameState.musicEnabled;
    musicToggleBtn.textContent = gameState.musicEnabled ? "Music: ON" : "Music: OFF";
    musicToggleBtn.setAttribute("aria-pressed", String(gameState.musicEnabled));
    updateBackgroundMusic();
  });

  instructionsBtn.addEventListener("click", () => {
    playClickSound();
    instructionsModal.classList.remove("hidden");
  });

  closeInstructionsBtn.addEventListener("click", () => {
    playClickSound();
    instructionsModal.classList.add("hidden");
  });

  instructionsModal.addEventListener("click", (event) => {
    if (event.target === instructionsModal) {
      instructionsModal.classList.add("hidden");
    }
  });

  soundToggleBtn.addEventListener("click", () => {
    gameState.soundEnabled = !gameState.soundEnabled;
    soundToggleBtn.textContent = gameState.soundEnabled ? "Sound: ON" : "Sound: OFF";
    soundToggleBtn.setAttribute("aria-pressed", String(gameState.soundEnabled));
    if (gameState.soundEnabled) {
      playClickSound();
    }
  });

  backToMenuBtn.addEventListener("click", () => {
    playClickSound();
    gameState.currentScreen = "menu";
    mainMenu.classList.remove("hidden");
    backToMenuBtn.classList.add("hidden");
    statusText.textContent = "Main Menu";
  });
}

/**
 * Convert mouse event coordinates to logical canvas coordinates (800x500).
 */
function getCanvasCoords(event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = CANVAS_WIDTH / rect.width;
  const scaleY = CANVAS_HEIGHT / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

/**
 * Set up keyboard and mouse controls for the pressed flora caliper.
 */
function setupCaliperControls() {
  window.addEventListener("keydown", (e) => {
    if (gameState.currentScreen !== "playing") return;
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      gameState.caliper.keys.left = true;
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      gameState.caliper.keys.right = true;
    } else if (
      (e.key === "ArrowUp" || e.key === "w" || e.key === "W") &&
      gameState.selectedLevel >= 2
    ) {
      e.preventDefault();
      gameState.activeLane = 0;
    } else if (
      (e.key === "ArrowDown" || e.key === "s" || e.key === "S") &&
      gameState.selectedLevel >= 2
    ) {
      e.preventDefault();
      gameState.activeLane = 1;
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      attemptMeasurement();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
      gameState.caliper.keys.left = false;
    } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
      gameState.caliper.keys.right = false;
    }
  });

  canvas.addEventListener("mousedown", (e) => {
    if (gameState.currentScreen !== "playing") return;
    const pos = getCanvasCoords(e);
    const cal = gameState.caliper;
    const rightArmX = cal.x + cal.currentGap;

    // Check if user clicked the on-canvas "Measure & Sort" button
    if (pos.x >= 320 && pos.x <= 480 && pos.y >= 412 && pos.y <= 446) {
      attemptMeasurement();
      return;
    }

    // Check if user clicked near the movable right arm or beam
    if (
      Math.abs(pos.x - rightArmX) <= 26 &&
      pos.y >= cal.y - 30 &&
      pos.y <= cal.y + 85
    ) {
      cal.isDragging = true;
      canvas.style.cursor = "ew-resize";
    }
  });

  window.addEventListener("mousemove", (e) => {
    const cal = gameState.caliper;
    if (!cal.isDragging) return;
    const pos = getCanvasCoords(e);
    cal.targetGap = Math.max(cal.minGap, Math.min(cal.maxGap, pos.x - cal.x));
  });

  window.addEventListener("mouseup", () => {
    if (gameState.caliper.isDragging) {
      gameState.caliper.isDragging = false;
      canvas.style.cursor = "default";
    }
  });
}

/**
 * Initialize the game, configure the canvas, and start the main loop.
 */
function init() {
  setupCanvasDimensions();
  gameState.isRunning = true;
  gameState.lastTime = performance.now();
  statusText.textContent = "Main Menu";
  loadUnlockedProgress();
  setupMenuEvents();
  setupCaliperControls();

  // Start the animation loop
  requestAnimationFrame(gameLoop);
}

/**
 * Main game loop powered by requestAnimationFrame.
 * @param {number} timestamp - Current time in milliseconds.
 */
function gameLoop(timestamp) {
  if (!gameState.isRunning) return;

  // Calculate deltaTime in seconds and clamp it to prevent huge jumps after tab switches
  const rawDelta = (timestamp - gameState.lastTime) / 1000;
  const deltaTime = Math.min(rawDelta, 0.1);
  gameState.lastTime = timestamp;

  update(deltaTime);
  draw();

  requestAnimationFrame(gameLoop);
}

/**
 * Update game logic and smooth animations.
 * @param {number} deltaTime - Time since last frame in seconds.
 */
function update(deltaTime) {
  gameState.elapsedTime += deltaTime;

  // Update ambient greenhouse particles smoothly
  for (const p of gameState.particles) {
    p.y -= p.speedY * deltaTime;
    p.x += Math.sin(gameState.elapsedTime + p.driftOffset) * 6 * deltaTime;

    if (p.y < -10) {
      p.y = CANVAS_HEIGHT + 10;
    }
    if (p.x < -10) p.x = CANVAS_WIDTH + 10;
    if (p.x > CANVAS_WIDTH + 10) p.x = -10;
  }

  // Update caliper movement smoothly
  if (gameState.currentScreen === "playing") {
    const cal = gameState.caliper;
    const keyboardSpeed = 160; // px per second
    if (cal.keys.left) {
      cal.targetGap -= keyboardSpeed * deltaTime;
    }
    if (cal.keys.right) {
      cal.targetGap += keyboardSpeed * deltaTime;
    }
    cal.targetGap = Math.max(cal.minGap, Math.min(cal.maxGap, cal.targetGap));
    cal.currentGap += (cal.targetGap - cal.currentGap) * Math.min(1, deltaTime * 14);

    updateConveyor(deltaTime);

    // Update moving obstacles on Level 3
    if (gameState.selectedLevel === 3) {
      for (const obs of gameState.obstacles) {
        obs.y = obs.baseY + Math.sin(gameState.elapsedTime * obs.speed + obs.phase) * 32;
      }
    }

    // Update spore contamination cycle & animated spore particles
    const contam = gameState.contamination;
    contam.timer += deltaTime;
    if (!contam.active && contam.timer >= contam.safeDuration) {
      contam.active = true;
      contam.timer = 0;
      gameState.feedback = {
        text: "Spore Contamination! Sorting paused briefly.",
        type: "error",
        timer: 2.0,
      };
    } else if (contam.active && contam.timer >= contam.activeDuration) {
      contam.active = false;
      contam.timer = 0;
      gameState.feedback = {
        text: "Safe Recovery Period — Sorting Resumed!",
        type: "success",
        timer: 2.0,
      };
    }

    if (contam.active) {
      for (const s of contam.spores) {
        s.y += Math.sin(gameState.elapsedTime * 2 + s.phase) * s.speed * deltaTime;
        s.x += Math.cos(gameState.elapsedTime * 1.5 + s.phase) * s.speed * 0.6 * deltaTime;
      }
    }

    if (gameState.timeRemaining > 0) {
      gameState.timeRemaining = Math.max(0, gameState.timeRemaining - deltaTime);
      if (gameState.timeRemaining === 0 && gameState.correctCount < gameState.levelGoal) {
        gameState.currentScreen = "gameOver";
        gameOverStats.textContent = `Sorted ${gameState.correctCount} / ${gameState.levelGoal} | Score: ${gameState.score}`;
        gameOverModal.classList.remove("hidden");
        pauseBtn.classList.add("hidden");
        statusText.textContent = "Game Over";
        return;
      }
    }

    // Gradual spore contamination cycle
    gameState.sporeLevel = Math.min(100, gameState.sporeLevel + deltaTime * 1.8);

    if (gameState.feedback.timer > 0) {
      gameState.feedback.timer = Math.max(0, gameState.feedback.timer - deltaTime);
    }
    if (gameState.trayPulse.accept > 0) {
      gameState.trayPulse.accept = Math.max(0, gameState.trayPulse.accept - deltaTime * 3);
    }
    if (gameState.trayPulse.reject > 0) {
      gameState.trayPulse.reject = Math.max(0, gameState.trayPulse.reject - deltaTime * 3);
    }
  }
}

/**
 * Find the closest unsorted botanical part near the caliper alignment zone.
 */
function getActivePart() {
  const cal = gameState.caliper;
  const caliperCenterX = cal.x + cal.currentGap / 2;
  let closest = null;
  let minDist = 110;

  for (const part of gameState.conveyor.parts) {
    if (part.sorted) continue;
    if (gameState.selectedLevel >= 2 && part.lane !== gameState.activeLane) continue;
    const dist = Math.abs(part.x - caliperCenterX);
    if (dist < minDist) {
      minDist = dist;
      closest = part;
    }
  }
  return closest;
}

/**
 * Check whether the caliper's current gap is accurately aligned with the active part.
 */
function getAlignmentStatus() {
  const activePart = getActivePart();
  if (!activePart) {
    return { hasPart: false, isAligned: false, measuredMm: 0, diffMm: 0 };
  }
  const measuredMm = Number((gameState.caliper.currentGap * 0.5).toFixed(1));
  const diffMm = Math.abs(measuredMm - activePart.widthMm);
  return {
    hasPart: true,
    isAligned: diffMm <= gameState.toleranceMm,
    measuredMm,
    diffMm,
    activePart,
  };
}

/**
 * Compare the caliper's measured width against the active part's defined width.
 * Prevents sorting when outside the required tolerance.
 */
function attemptMeasurement() {
  if (gameState.contamination.active) {
    gameState.feedback = {
      text: "Contamination active! Wait for safe recovery.",
      type: "error",
      timer: 1.8,
    };
    return;
  }

  const activePart = getActivePart();
  if (!activePart) {
    gameState.feedback = {
      text: "Wait for a specimen to enter the caliper zone!",
      type: "error",
      timer: 2.0,
    };
    return;
  }

  const measuredMm = Number((gameState.caliper.currentGap * 0.5).toFixed(1));
  const targetMm = activePart.widthMm;
  const difference = Math.abs(measuredMm - targetMm);

  if (difference <= gameState.toleranceMm) {
    activePart.sorted = true;
    activePart.sortTarget = "accept";
    gameState.correctCount += 1;
    gameState.score += 100;
    gameState.sporeLevel = Math.max(0, gameState.sporeLevel - 15);
    gameState.feedback = {
      text: `Accepted! ${activePart.name} (${targetMm} mm) sorted.`,
      type: "success",
      timer: 2.2,
    };
    playClickSound();

    // Check level win condition
    if (gameState.correctCount >= gameState.levelGoal) {
      completeCurrentLevel();
    }
  } else {
    activePart.sorted = true;
    activePart.sortTarget = "reject";
    gameState.rejectedCount += 1;
    gameState.feedback = {
      text: `Rejected! Measured ${measuredMm} mm, Target ${targetMm} mm (±${gameState.toleranceMm} mm).`,
      type: "error",
      timer: 2.5,
    };
  }
}

/**
 * Spawn a randomized pressed botanical part at the conveyor entrance.
 */
function spawnBotanicalPart() {
  const template =
    BOTANICAL_TYPES[Math.floor(Math.random() * BOTANICAL_TYPES.length)];
  const variance = Math.floor(Math.random() * 17) - 8; // -8 to +8 px
  const width = Math.max(28, Math.min(200, template.baseWidth + variance));

  const lane = gameState.selectedLevel >= 2 ? Math.floor(Math.random() * 2) : 0;
  const laneY = gameState.selectedLevel >= 2 ? (lane === 0 ? 306 : 356) : 342;

  gameState.conveyor.parts.push({
    x: 155, // Conveyor entrance on the left of the sorting mat
    y: laneY,
    lane,
    width,
    widthMm: Number((width * 0.5).toFixed(1)),
    sorted: false,
    name: template.name,
    color: template.color,
    shape: template.shape,
  });
}

/**
 * Handle level completion, unlock the next level, and show the completion modal.
 */
function completeCurrentLevel() {
  gameState.currentScreen = "levelComplete";
  if (gameState.selectedLevel >= gameState.unlockedLevel && gameState.unlockedLevel < 5) {
    gameState.unlockedLevel = gameState.selectedLevel + 1;
    saveUnlockedProgress();
    syncLevelButtonsUI();
  }

  const total = gameState.correctCount + gameState.rejectedCount;
  const accuracy = total === 0 ? 100 : Math.round((gameState.correctCount / total) * 100);
  if (gameState.selectedLevel === 5) {
    levelCompleteTitle.textContent = "🎉 Master Botanist! Game Complete!";
    levelCompleteStats.textContent = `Final Score: ${gameState.score} | Accuracy: ${accuracy}%`;
    nextLevelBtn.style.display = "none";
  } else {
    levelCompleteTitle.textContent = `Level ${gameState.selectedLevel} Complete!`;
    levelCompleteStats.textContent = `Score: ${gameState.score} | Accuracy: ${accuracy}%`;
    nextLevelBtn.style.display = "inline-block";
    nextLevelBtn.textContent = `Play Level ${gameState.selectedLevel + 1}`;
  }
  levelCompleteModal.classList.remove("hidden");
  statusText.textContent = `Level ${gameState.selectedLevel} Complete`;
}

/**
 * Update conveyor belt animation and move incoming botanical parts smoothly.
 */
function updateConveyor(deltaTime) {
  const conv = gameState.conveyor;
  const tide = gameState.tide;

  // Automatic ebb/flood tide current changes on Level 2+
  if (gameState.selectedLevel >= 2) {
    tide.timer += deltaTime;
    if (tide.timer >= tide.duration) {
      tide.timer = 0;
      tide.phase = tide.phase === "ebb" ? "flood" : "ebb";
      gameState.feedback = {
        text:
          tide.phase === "ebb"
            ? "Tide Shifted: EBB Current (→)"
            : "Tide Shifted: FLOOD Current (←)",
        type: "success",
        timer: 2.0,
      };
    }
  }

  const direction = tide.phase === "ebb" ? 1 : -1;
  const speedMultiplier = tide.phase === "ebb" ? 1.0 : 0.75;
  const effectiveSpeed = conv.speed * speedMultiplier * direction;

  conv.beltOffset = (conv.beltOffset + effectiveSpeed * deltaTime + 24) % 24;

  // In Level 1 (tutorial), spawn one incoming botanical part at a time
  if (gameState.selectedLevel === 1) {
    if (conv.parts.length === 0) {
      spawnBotanicalPart();
    }
  } else {
    conv.spawnTimer += deltaTime;
    if (conv.spawnTimer >= conv.spawnInterval) {
      conv.spawnTimer = 0;
      spawnBotanicalPart();
    }
  }

  for (const part of conv.parts) {
    if (part.sorted && part.sortTarget) {
      const tray = part.sortTarget === "accept" ? ACCEPT_TRAY : REJECT_TRAY;
      const targetX = tray.x + tray.w / 2;
      const targetY = tray.y + tray.h / 2;
      const dx = targetX - part.x;
      const dy = targetY - part.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 12) {
        // Collision with sorting tray: trigger pulse and mark for removal
        part.arrived = true;
        gameState.trayPulse[part.sortTarget] = 1;
      } else {
        part.x += dx * Math.min(1, deltaTime * 8);
        part.y += dy * Math.min(1, deltaTime * 8);
      }
    } else {
      part.x += effectiveSpeed * deltaTime;
    }
  }

  // Remove parts that arrived at a tray or exited either side of the sorting mat
  conv.parts = conv.parts.filter(
    (part) =>
      !part.arrived &&
      part.x - part.width / 2 < 650 &&
      part.x + part.width / 2 > 140
  );
}

/**
 * Draw a 2D cartoon potted plant at (x, y).
 */
function drawPottedPlant(x, y, scale = 1, hasFlower = false, flowerColor = "#e76f51") {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Leaves
  ctx.fillStyle = "#4a8f5d";
  ctx.strokeStyle = "#244229";
  ctx.lineWidth = 2;

  const leafAngles = [-0.6, -0.25, 0.25, 0.6];
  for (const angle of leafAngles) {
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(0, -24, 7, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Optional flower
  if (hasFlower) {
    ctx.fillStyle = flowerColor;
    ctx.beginPath();
    ctx.arc(0, -40, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f4d35e";
    ctx.beginPath();
    ctx.arc(0, -40, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Terracotta pot
  ctx.fillStyle = "#c97a4b";
  ctx.beginPath();
  ctx.moveTo(-14, -10);
  ctx.lineTo(14, -10);
  ctx.lineTo(10, 12);
  ctx.lineTo(-10, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pot rim
  ctx.fillStyle = "#d98a5b";
  ctx.fillRect(-16, -14, 32, 6);
  ctx.strokeRect(-16, -14, 32, 6);

  ctx.restore();

  // Display defined width label below each unsorted part
  if (!part.sorted) {
    ctx.fillStyle = "#244229";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${part.widthMm} mm`, part.x, part.y + 32);
  } else {
    ctx.fillStyle = "#2d6a4f";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✓ Sorted", part.x, part.y + 32);
  }
}

/**
 * Draw the Accept and Reject sorting trays with arrival pulse feedback.
 */
function drawSortingTrays() {
  const trays = [
    {
      ...REJECT_TRAY,
      fill: "#fde8e8",
      stroke: "#c1121f",
      text: "#9b0000",
      pulse: gameState.trayPulse.reject,
    },
    {
      ...ACCEPT_TRAY,
      fill: "#d8f3dc",
      stroke: "#2d6a4f",
      text: "#1b4332",
      pulse: gameState.trayPulse.accept,
    },
  ];

  for (const tray of trays) {
    ctx.save();
    const expand = tray.pulse * 4;
    ctx.fillStyle = tray.fill;
    ctx.strokeStyle = tray.stroke;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(
      tray.x - expand / 2,
      tray.y - expand / 2,
      tray.w + expand,
      tray.h + expand,
      8
    );
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = tray.text;
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(tray.label, tray.x + tray.w / 2, tray.y + 28);
    ctx.restore();
  }
}

/**
 * Draw the complete top gameplay HUD bar (level, score, time, counts, accuracy, progress).
 */
function drawTopHUD() {
  const totalAttempts = gameState.correctCount + gameState.rejectedCount;
  const accuracy =
    totalAttempts === 0
      ? 100
      : Math.round((gameState.correctCount / totalAttempts) * 100);
  const progress = Math.min(1, gameState.correctCount / gameState.levelGoal);
  const secondsLeft = Math.ceil(gameState.timeRemaining);

  ctx.save();

  // HUD card background
  ctx.fillStyle = "rgba(251, 249, 242, 0.94)";
  ctx.strokeStyle = "#4a7c59";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(24, 12, CANVAS_WIDTH - 48, 56, 10);
  ctx.fill();
  ctx.stroke();

  // Row 1: Level, Score, Time, Correct, Incorrect, Accuracy
  ctx.fillStyle = "#1f3d26";
  ctx.font = "bold 13px Segoe UI, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`Level ${gameState.selectedLevel}`, 40, 34);
  ctx.fillText(`Score: ${gameState.score}`, 120, 34);

  ctx.fillStyle = secondsLeft <= 10 ? "#c1121f" : "#1f3d26";
  ctx.fillText(`Time: ${secondsLeft}s`, 225, 34);

  ctx.fillStyle = "#2d6a4f";
  ctx.fillText(`Correct: ${gameState.correctCount}`, 320, 34);

  ctx.fillStyle = "#c1121f";
  ctx.fillText(`Incorrect: ${gameState.rejectedCount}`, 425, 34);

  ctx.fillStyle = "#1f3d26";
  ctx.textAlign = "right";
  ctx.fillText(`Accuracy: ${accuracy}%`, CANVAS_WIDTH - 40, 34);

  // Row 2: Progress bar toward level goal
  const barX = 40;
  const barY = 44;
  const barW = CANVAS_WIDTH - 80;
  const barH = 12;

  ctx.fillStyle = "#e3ece4";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 6);
  ctx.fill();

  if (progress > 0) {
    ctx.fillStyle = "#3a5a40";
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(12, barW * progress), barH, 6);
    ctx.fill();
  }

  ctx.fillStyle = "#244229";
  ctx.font = "bold 10px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    `Goal Progress: ${gameState.correctCount} / ${gameState.levelGoal}`,
    CANVAS_WIDTH / 2,
    53
  );

  ctx.restore();
}

/**
 * Draw target width HUD, score, Measure & Sort button, and feedback banner.
 */
function drawMeasurementHUD() {
  drawTopHUD();
  drawSortingTrays();
  const activePart = getActivePart();

  // Tolerance & Spore / Tide badges on the sorting mat
  ctx.fillStyle = "#244229";
  ctx.font = "bold 12px Segoe UI, sans-serif";
  ctx.textAlign = "left";
  if (gameState.selectedLevel >= 2) {
    const isEbb = gameState.tide.phase === "ebb";
    ctx.fillStyle = isEbb ? "#1d6f72" : "#2b59c3";
    ctx.fillText(isEbb ? "Tide: EBB →" : "Tide: ← FLOOD", 182, 110);
  } else {
    ctx.fillText(`Spores: ${Math.round(gameState.sporeLevel)}%`, 182, 110);
  }

  ctx.textAlign = "right";
  ctx.fillText(`Tolerance: ±${gameState.toleranceMm} mm`, CANVAS_WIDTH - 182, 110);

  // Level 1 on-screen tutorial instruction or Level 2 lane instruction
  ctx.fillStyle = "#3a5a40";
  ctx.font = "11px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  if (gameState.selectedLevel === 1) {
    ctx.fillText(
      "Tutorial: Match the caliper to the Target mm, then press SPACE to sort!",
      CANVAS_WIDTH / 2,
      152
    );
  } else if (gameState.selectedLevel === 5) {
    ctx.fillStyle = "#9b0000";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.fillText(
      `★ MASTER CHALLENGE — Lane ${gameState.activeLane + 1} (↑ / ↓ to switch)`,
      CANVAS_WIDTH / 2,
      152
    );
  } else {
    ctx.fillText(
      `Active Lane: Lane ${gameState.activeLane + 1} (Press ↑ / ↓ or W / S to switch lanes)`,
      CANVAS_WIDTH / 2,
      152
    );
  }

  // Target width readout
  ctx.textAlign = "center";
  ctx.fillStyle = activePart ? "#1f3d26" : "#6b7d6e";
  ctx.font = "bold 14px Segoe UI, sans-serif";
  const targetText = activePart
    ? `Target: ${activePart.name} — ${activePart.widthMm} mm`
    : "Target: Waiting for specimen...";
  ctx.fillText(targetText, CANVAS_WIDTH / 2, 134);

  // Clickable "Measure & Sort (Space)" button on workbench
  ctx.fillStyle = "#3a5a40";
  ctx.strokeStyle = "#244229";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(320, 412, 160, 34, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px Segoe UI, sans-serif";
  ctx.fillText("Measure & Sort (Space)", CANVAS_WIDTH / 2, 434);

  // Spore contamination visual zone & warning indicator
  const contam = gameState.contamination;
  if (contam.active) {
    ctx.save();
    ctx.fillStyle = "rgba(155, 114, 170, 0.22)";
    ctx.beginPath();
    ctx.roundRect(165, 86, CANVAS_WIDTH - 330, CANVAS_HEIGHT - 150, 12);
    ctx.fill();

    ctx.fillStyle = "rgba(155, 114, 170, 0.65)";
    for (const s of contam.spores) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const leftSec = Math.ceil(contam.activeDuration - contam.timer);
    ctx.fillStyle = "#5a189a";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      `⚠ SPORE CONTAMINATION — Sorting Paused (${leftSec}s)`,
      CANVAS_WIDTH / 2,
      170
    );
    ctx.restore();
  } else if (contam.safeDuration - contam.timer <= 3) {
    const warnSec = Math.ceil(contam.safeDuration - contam.timer);
    ctx.fillStyle = "#b45309";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`⚠ Spore surge in ${warnSec}s...`, CANVAS_WIDTH / 2, 170);
  }

  // Feedback banner
  if (gameState.feedback.timer > 0) {
    const isSuccess = gameState.feedback.type === "success";
    ctx.fillStyle = isSuccess ? "#d8f3dc" : "#ffe5e5";
    ctx.strokeStyle = isSuccess ? "#2d6a4f" : "#c1121f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(190, 456, 420, 30, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isSuccess ? "#1b4332" : "#9b0000";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.fillText(gameState.feedback.text, CANVAS_WIDTH / 2, 475);
  }
}

/**
 * Draw the glass greenhouse conservatory structure and sunbeams.
 */
function drawGlassGreenhouse() {
  // Soft sky & conservatory glass backdrop
  const skyGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  skyGrad.addColorStop(0, "#d7efe8");
  skyGrad.addColorStop(0.65, "#edf7f0");
  skyGrad.addColorStop(1, "#e2ebd9");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Subtle sunbeams from top-left
  ctx.fillStyle = "rgba(255, 250, 220, 0.28)";
  ctx.beginPath();
  ctx.moveTo(60, 0);
  ctx.lineTo(220, 0);
  ctx.lineTo(360, CANVAS_HEIGHT);
  ctx.lineTo(140, CANVAS_HEIGHT);
  ctx.closePath();
  ctx.fill();

  // Greenhouse glass mullions (vertical & arched frames)
  ctx.strokeStyle = "#88ab94";
  ctx.lineWidth = 3;
  for (let x = 100; x < CANVAS_WIDTH; x += 150) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CANVAS_HEIGHT);
    ctx.stroke();
  }

  // Horizontal transom bar
  ctx.beginPath();
  ctx.moveTo(0, 68);
  ctx.lineTo(CANVAS_WIDTH, 68);
  ctx.stroke();

  // Hanging vines along the top transom
  ctx.fillStyle = "#529968";
  ctx.strokeStyle = "#244229";
  ctx.lineWidth = 1.5;
  const vinePositions = [70, 210, 590, 730];
  for (const vx of vinePositions) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(vx + (i % 2 === 0 ? -5 : 5), 18 + i * 16, 6, 9, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}

/**
 * Draw wooden botanical shelves on the left and right walls.
 */
function drawBotanicalShelves() {
  const shelves = [
    { x: 24, y: 155, w: 120 },
    { x: 24, y: 265, w: 120 },
    { x: CANVAS_WIDTH - 144, y: 155, w: 120 },
    { x: CANVAS_WIDTH - 144, y: 265, w: 120 },
  ];

  ctx.strokeStyle = "#3b2c1e";
  ctx.lineWidth = 2;

  for (const s of shelves) {
    ctx.fillStyle = "#a67c52";
    ctx.fillRect(s.x, s.y, s.w, 10);
    ctx.strokeRect(s.x, s.y, s.w, 10);
  }

  // Left shelf plants
  drawPottedPlant(56, 143, 0.75, true, "#f4a261");
  drawPottedPlant(110, 143, 0.7, false);
  drawPottedPlant(60, 253, 0.8, true, "#e76f51");

  // Right shelf plants
  drawPottedPlant(CANVAS_WIDTH - 110, 143, 0.75, true, "#e9c46a");
  drawPottedPlant(CANVAS_WIDTH - 56, 143, 0.7, false);
  drawPottedPlant(CANVAS_WIDTH - 62, 253, 0.8, true, "#9b72aa");
}

/**
 * Draw compact cartoon laboratory equipment on the side shelves.
 */
function drawLabEquipment() {
  ctx.save();
  ctx.strokeStyle = "#244229";
  ctx.lineWidth = 2;

  // Glass flask on left lower shelf
  const fx = 112;
  const fy = 265;
  ctx.fillStyle = "rgba(180, 230, 225, 0.85)";
  ctx.beginPath();
  ctx.moveTo(fx - 5, fy - 28);
  ctx.lineTo(fx + 5, fy - 28);
  ctx.lineTo(fx + 12, fy - 4);
  ctx.lineTo(fx - 12, fy - 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Green botanical extract inside flask
  ctx.fillStyle = "#6abf69";
  ctx.beginPath();
  ctx.moveTo(fx - 9, fy - 12);
  ctx.lineTo(fx + 9, fy - 12);
  ctx.lineTo(fx + 11, fy - 5);
  ctx.lineTo(fx - 11, fy - 5);
  ctx.closePath();
  ctx.fill();

  // Simple cartoon microscope on right lower shelf
  const mx = CANVAS_WIDTH - 112;
  const my = 265;
  ctx.fillStyle = "#4f6d7a";
  ctx.fillRect(mx - 12, my - 6, 24, 6);
  ctx.strokeRect(mx - 12, my - 6, 24, 6);
  ctx.beginPath();
  ctx.moveTo(mx + 6, my - 6);
  ctx.lineTo(mx + 6, my - 26);
  ctx.lineTo(mx - 4, my - 26);
  ctx.stroke();

  ctx.restore();

  // Display defined width label below each unsorted part
  if (!part.sorted) {
    ctx.fillStyle = "#244229";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${part.widthMm} mm`, part.x, part.y + 32);
  } else {
    ctx.fillStyle = "#2d6a4f";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✓ Sorted", part.x, part.y + 32);
  }
}

/**
 * Draw the Accept and Reject sorting trays with arrival pulse feedback.
 */
function drawSortingTrays() {
  const trays = [
    {
      ...REJECT_TRAY,
      fill: "#fde8e8",
      stroke: "#c1121f",
      text: "#9b0000",
      pulse: gameState.trayPulse.reject,
    },
    {
      ...ACCEPT_TRAY,
      fill: "#d8f3dc",
      stroke: "#2d6a4f",
      text: "#1b4332",
      pulse: gameState.trayPulse.accept,
    },
  ];

  for (const tray of trays) {
    ctx.save();
    const expand = tray.pulse * 4;
    ctx.fillStyle = tray.fill;
    ctx.strokeStyle = tray.stroke;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(
      tray.x - expand / 2,
      tray.y - expand / 2,
      tray.w + expand,
      tray.h + expand,
      8
    );
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = tray.text;
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(tray.label, tray.x + tray.w / 2, tray.y + 28);
    ctx.restore();
  }
}

/**
 * Draw the complete top gameplay HUD bar (level, score, time, counts, accuracy, progress).
 */
function drawTopHUD() {
  const totalAttempts = gameState.correctCount + gameState.rejectedCount;
  const accuracy =
    totalAttempts === 0
      ? 100
      : Math.round((gameState.correctCount / totalAttempts) * 100);
  const progress = Math.min(1, gameState.correctCount / gameState.levelGoal);
  const secondsLeft = Math.ceil(gameState.timeRemaining);

  ctx.save();

  // HUD card background
  ctx.fillStyle = "rgba(251, 249, 242, 0.94)";
  ctx.strokeStyle = "#4a7c59";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(24, 12, CANVAS_WIDTH - 48, 56, 10);
  ctx.fill();
  ctx.stroke();

  // Row 1: Level, Score, Time, Correct, Incorrect, Accuracy
  ctx.fillStyle = "#1f3d26";
  ctx.font = "bold 13px Segoe UI, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`Level ${gameState.selectedLevel}`, 40, 34);
  ctx.fillText(`Score: ${gameState.score}`, 120, 34);

  ctx.fillStyle = secondsLeft <= 10 ? "#c1121f" : "#1f3d26";
  ctx.fillText(`Time: ${secondsLeft}s`, 225, 34);

  ctx.fillStyle = "#2d6a4f";
  ctx.fillText(`Correct: ${gameState.correctCount}`, 320, 34);

  ctx.fillStyle = "#c1121f";
  ctx.fillText(`Incorrect: ${gameState.rejectedCount}`, 425, 34);

  ctx.fillStyle = "#1f3d26";
  ctx.textAlign = "right";
  ctx.fillText(`Accuracy: ${accuracy}%`, CANVAS_WIDTH - 40, 34);

  // Row 2: Progress bar toward level goal
  const barX = 40;
  const barY = 44;
  const barW = CANVAS_WIDTH - 80;
  const barH = 12;

  ctx.fillStyle = "#e3ece4";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 6);
  ctx.fill();

  if (progress > 0) {
    ctx.fillStyle = "#3a5a40";
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(12, barW * progress), barH, 6);
    ctx.fill();
  }

  ctx.fillStyle = "#244229";
  ctx.font = "bold 10px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    `Goal Progress: ${gameState.correctCount} / ${gameState.levelGoal}`,
    CANVAS_WIDTH / 2,
    53
  );

  ctx.restore();
}

/**
 * Draw target width HUD, score, Measure & Sort button, and feedback banner.
 */
function drawMeasurementHUD() {
  drawTopHUD();
  drawSortingTrays();
  const activePart = getActivePart();

  // Tolerance & Spore / Tide badges on the sorting mat
  ctx.fillStyle = "#244229";
  ctx.font = "bold 12px Segoe UI, sans-serif";
  ctx.textAlign = "left";
  if (gameState.selectedLevel >= 2) {
    const isEbb = gameState.tide.phase === "ebb";
    ctx.fillStyle = isEbb ? "#1d6f72" : "#2b59c3";
    ctx.fillText(isEbb ? "Tide: EBB →" : "Tide: ← FLOOD", 182, 110);
  } else {
    ctx.fillText(`Spores: ${Math.round(gameState.sporeLevel)}%`, 182, 110);
  }

  ctx.textAlign = "right";
  ctx.fillText(`Tolerance: ±${gameState.toleranceMm} mm`, CANVAS_WIDTH - 182, 110);

  // Level 1 on-screen tutorial instruction or Level 2 lane instruction
  ctx.fillStyle = "#3a5a40";
  ctx.font = "11px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  if (gameState.selectedLevel === 1) {
    ctx.fillText(
      "Tutorial: Match the caliper to the Target mm, then press SPACE to sort!",
      CANVAS_WIDTH / 2,
      152
    );
  } else if (gameState.selectedLevel === 5) {
    ctx.fillStyle = "#9b0000";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.fillText(
      `★ MASTER CHALLENGE — Lane ${gameState.activeLane + 1} (↑ / ↓ to switch)`,
      CANVAS_WIDTH / 2,
      152
    );
  } else {
    ctx.fillText(
      `Active Lane: Lane ${gameState.activeLane + 1} (Press ↑ / ↓ or W / S to switch lanes)`,
      CANVAS_WIDTH / 2,
      152
    );
  }

  // Target width readout
  ctx.textAlign = "center";
  ctx.fillStyle = activePart ? "#1f3d26" : "#6b7d6e";
  ctx.font = "bold 14px Segoe UI, sans-serif";
  const targetText = activePart
    ? `Target: ${activePart.name} — ${activePart.widthMm} mm`
    : "Target: Waiting for specimen...";
  ctx.fillText(targetText, CANVAS_WIDTH / 2, 134);

  // Clickable "Measure & Sort (Space)" button on workbench
  ctx.fillStyle = "#3a5a40";
  ctx.strokeStyle = "#244229";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(320, 412, 160, 34, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px Segoe UI, sans-serif";
  ctx.fillText("Measure & Sort (Space)", CANVAS_WIDTH / 2, 434);

  // Spore contamination visual zone & warning indicator
  const contam = gameState.contamination;
  if (contam.active) {
    ctx.save();
    ctx.fillStyle = "rgba(155, 114, 170, 0.22)";
    ctx.beginPath();
    ctx.roundRect(165, 86, CANVAS_WIDTH - 330, CANVAS_HEIGHT - 150, 12);
    ctx.fill();

    ctx.fillStyle = "rgba(155, 114, 170, 0.65)";
    for (const s of contam.spores) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const leftSec = Math.ceil(contam.activeDuration - contam.timer);
    ctx.fillStyle = "#5a189a";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      `⚠ SPORE CONTAMINATION — Sorting Paused (${leftSec}s)`,
      CANVAS_WIDTH / 2,
      170
    );
    ctx.restore();
  } else if (contam.safeDuration - contam.timer <= 3) {
    const warnSec = Math.ceil(contam.safeDuration - contam.timer);
    ctx.fillStyle = "#b45309";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`⚠ Spore surge in ${warnSec}s...`, CANVAS_WIDTH / 2, 170);
  }

  // Feedback banner
  if (gameState.feedback.timer > 0) {
    const isSuccess = gameState.feedback.type === "success";
    ctx.fillStyle = isSuccess ? "#d8f3dc" : "#ffe5e5";
    ctx.strokeStyle = isSuccess ? "#2d6a4f" : "#c1121f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(190, 456, 420, 30, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isSuccess ? "#1b4332" : "#9b0000";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.fillText(gameState.feedback.text, CANVAS_WIDTH / 2, 475);
  }
}

/**
 * Draw the central sorting workstation, keeping the gameplay area bright and clear.
 */
function drawSortingWorkstation() {
  // Wooden workbench surface at the bottom
  ctx.fillStyle = "#b5895a";
  ctx.strokeStyle = "#3b2c1e";
  ctx.lineWidth = 2.5;
  ctx.fillRect(0, CANVAS_HEIGHT - 88, CANVAS_WIDTH, 88);
  ctx.strokeRect(0, CANVAS_HEIGHT - 88, CANVAS_WIDTH, 88);

  // Clean herbarium sorting mat in the center gameplay area
  const matX = 165;
  const matY = 86;
  const matW = CANVAS_WIDTH - 330;
  const matH = CANVAS_HEIGHT - 150;

  ctx.fillStyle = "#fffdf7";
  ctx.strokeStyle = "#6b8e72";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(matX, matY, matW, matH, 12);
  ctx.fill();
  ctx.stroke();

  // Subtle measurement grid inside the sorting mat
  ctx.strokeStyle = "rgba(58, 90, 64, 0.08)";
  ctx.lineWidth = 1;
  for (let x = matX + 40; x < matX + matW; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, matY + 12);
    ctx.lineTo(x, matY + matH - 12);
    ctx.stroke();
  }
  for (let y = matY + 40; y < matY + matH; y += 40) {
    ctx.beginPath();
    ctx.moveTo(matX + 12, y);
    ctx.lineTo(matX + matW - 12, y);
    ctx.stroke();
  }
}

/**
 * Render the complete botanical glass conservatory environment.
 */
function drawBackground() {
  drawGlassGreenhouse();
  drawBotanicalShelves();
  drawLabEquipment();
  drawSortingWorkstation();

  // Ambient greenhouse particles
  ctx.fillStyle = "rgba(74, 124, 89, 0.2)";
  for (const p of gameState.particles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draw the interactive pressed flora caliper with scale, arms, and alignment guides.
 */
function drawCaliper() {
  const cal = gameState.caliper;
  const x = cal.x;
  const y = cal.y;
  const rightX = x + cal.currentGap;
  const mmValue = (cal.currentGap * 0.5).toFixed(1);
  const alignment = getAlignmentStatus();

  // Color-coded alignment indicator: green when aligned, amber when adjusting, muted when idle
  const guideColor = !alignment.hasPart
    ? "rgba(217, 119, 6, 0.45)"
    : alignment.isAligned
    ? "rgba(45, 106, 79, 0.85)"
    : "rgba(217, 119, 6, 0.75)";

  ctx.save();

  // 1. Visible dashed alignment indicator lines from inner measuring tips
  ctx.strokeStyle = guideColor;
  ctx.lineWidth = alignment.isAligned ? 2.5 : 1.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(x, y + 68);
  ctx.lineTo(x, y + 135);
  ctx.moveTo(rightX, y + 68);
  ctx.lineTo(rightX, y + 135);
  ctx.stroke();
  ctx.setLineDash([]);

  // Horizontal width-span indicator bar between the two alignment guides
  ctx.strokeStyle = guideColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + 84);
  ctx.lineTo(rightX, y + 84);
  ctx.stroke();

  // 2. Main ruler beam
  ctx.fillStyle = "#d9c79e";
  ctx.strokeStyle = "#3b2c1e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - 16, y - 12, cal.beamLength + 32, 24, 4);
  ctx.fill();
  ctx.stroke();

  // 3. Clear measurement scale ticks & labels (in mm)
  ctx.fillStyle = "#3b2c1e";
  ctx.font = "10px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  for (let px = 0; px <= cal.maxGap; px += 20) {
    const tickX = x + px;
    const isMajor = px % 40 === 0;
    const tickHeight = isMajor ? 10 : 6;
    ctx.beginPath();
    ctx.moveTo(tickX, y + 12);
    ctx.lineTo(tickX, y + 12 - tickHeight);
    ctx.stroke();

    if (isMajor) {
      ctx.fillText(`${px * 0.5}`, tickX, y - 1);
    }
  }

  // 4. Fixed left measuring arm
  ctx.fillStyle = "#7a8b7d";
  ctx.beginPath();
  ctx.moveTo(x - 16, y - 12);
  ctx.lineTo(x, y - 12);
  ctx.lineTo(x, y + 68);
  ctx.lineTo(x - 12, y + 54);
  ctx.lineTo(x - 16, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 5. Movable right measuring arm + knurled handle
  ctx.fillStyle = cal.isDragging ? "#4a7c59" : "#5c7a62";
  ctx.beginPath();
  ctx.moveTo(rightX, y - 16);
  ctx.lineTo(rightX + 18, y - 16);
  ctx.lineTo(rightX + 18, y + 54);
  ctx.lineTo(rightX, y + 68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Thumb grip on movable arm
  ctx.fillStyle = "#c97a4b";
  ctx.beginPath();
  ctx.roundRect(rightX + 4, y - 24, 10, 10, 3);
  ctx.fill();
  ctx.stroke();

  // 6. Live measurement readout badge (turns green when aligned)
  ctx.fillStyle = alignment.isAligned ? "#2d6a4f" : "#244229";
  ctx.beginPath();
  ctx.roundRect(CANVAS_WIDTH / 2 - 48, y - 56, 96, 26, 6);
  ctx.fill();

  ctx.fillStyle = "#fffdf7";
  ctx.font = "bold 13px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${mmValue} mm`, CANVAS_WIDTH / 2, y - 39);

  // Live alignment confirmation indicator
  if (alignment.hasPart) {
    ctx.fillStyle = alignment.isAligned ? "#2d6a4f" : "#b45309";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.fillText(
      alignment.isAligned ? "● ALIGNED — Ready to Sort" : "○ Adjust Caliper to Match Target",
      CANVAS_WIDTH / 2,
      y - 66
    );
  }

  // 7. Subtle control hint
  ctx.fillStyle = "#556b57";
  ctx.font = "12px Segoe UI, sans-serif";
  ctx.fillText(
    "Drag the right caliper arm or use ← / → (A / D) keys to adjust",
    CANVAS_WIDTH / 2,
    y + 158
  );

  ctx.restore();

  // Display defined width label below each unsorted part
  if (!part.sorted) {
    ctx.fillStyle = "#244229";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${part.widthMm} mm`, part.x, part.y + 32);
  } else {
    ctx.fillStyle = "#2d6a4f";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✓ Sorted", part.x, part.y + 32);
  }
}

/**
 * Draw the Accept and Reject sorting trays with arrival pulse feedback.
 */
function drawSortingTrays() {
  const trays = [
    {
      ...REJECT_TRAY,
      fill: "#fde8e8",
      stroke: "#c1121f",
      text: "#9b0000",
      pulse: gameState.trayPulse.reject,
    },
    {
      ...ACCEPT_TRAY,
      fill: "#d8f3dc",
      stroke: "#2d6a4f",
      text: "#1b4332",
      pulse: gameState.trayPulse.accept,
    },
  ];

  for (const tray of trays) {
    ctx.save();
    const expand = tray.pulse * 4;
    ctx.fillStyle = tray.fill;
    ctx.strokeStyle = tray.stroke;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(
      tray.x - expand / 2,
      tray.y - expand / 2,
      tray.w + expand,
      tray.h + expand,
      8
    );
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = tray.text;
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(tray.label, tray.x + tray.w / 2, tray.y + 28);
    ctx.restore();
  }
}

/**
 * Draw the complete top gameplay HUD bar (level, score, time, counts, accuracy, progress).
 */
function drawTopHUD() {
  const totalAttempts = gameState.correctCount + gameState.rejectedCount;
  const accuracy =
    totalAttempts === 0
      ? 100
      : Math.round((gameState.correctCount / totalAttempts) * 100);
  const progress = Math.min(1, gameState.correctCount / gameState.levelGoal);
  const secondsLeft = Math.ceil(gameState.timeRemaining);

  ctx.save();

  // HUD card background
  ctx.fillStyle = "rgba(251, 249, 242, 0.94)";
  ctx.strokeStyle = "#4a7c59";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(24, 12, CANVAS_WIDTH - 48, 56, 10);
  ctx.fill();
  ctx.stroke();

  // Row 1: Level, Score, Time, Correct, Incorrect, Accuracy
  ctx.fillStyle = "#1f3d26";
  ctx.font = "bold 13px Segoe UI, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`Level ${gameState.selectedLevel}`, 40, 34);
  ctx.fillText(`Score: ${gameState.score}`, 120, 34);

  ctx.fillStyle = secondsLeft <= 10 ? "#c1121f" : "#1f3d26";
  ctx.fillText(`Time: ${secondsLeft}s`, 225, 34);

  ctx.fillStyle = "#2d6a4f";
  ctx.fillText(`Correct: ${gameState.correctCount}`, 320, 34);

  ctx.fillStyle = "#c1121f";
  ctx.fillText(`Incorrect: ${gameState.rejectedCount}`, 425, 34);

  ctx.fillStyle = "#1f3d26";
  ctx.textAlign = "right";
  ctx.fillText(`Accuracy: ${accuracy}%`, CANVAS_WIDTH - 40, 34);

  // Row 2: Progress bar toward level goal
  const barX = 40;
  const barY = 44;
  const barW = CANVAS_WIDTH - 80;
  const barH = 12;

  ctx.fillStyle = "#e3ece4";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 6);
  ctx.fill();

  if (progress > 0) {
    ctx.fillStyle = "#3a5a40";
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(12, barW * progress), barH, 6);
    ctx.fill();
  }

  ctx.fillStyle = "#244229";
  ctx.font = "bold 10px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    `Goal Progress: ${gameState.correctCount} / ${gameState.levelGoal}`,
    CANVAS_WIDTH / 2,
    53
  );

  ctx.restore();
}

/**
 * Draw target width HUD, score, Measure & Sort button, and feedback banner.
 */
function drawMeasurementHUD() {
  drawTopHUD();
  drawSortingTrays();
  const activePart = getActivePart();

  // Tolerance & Spore / Tide badges on the sorting mat
  ctx.fillStyle = "#244229";
  ctx.font = "bold 12px Segoe UI, sans-serif";
  ctx.textAlign = "left";
  if (gameState.selectedLevel >= 2) {
    const isEbb = gameState.tide.phase === "ebb";
    ctx.fillStyle = isEbb ? "#1d6f72" : "#2b59c3";
    ctx.fillText(isEbb ? "Tide: EBB →" : "Tide: ← FLOOD", 182, 110);
  } else {
    ctx.fillText(`Spores: ${Math.round(gameState.sporeLevel)}%`, 182, 110);
  }

  ctx.textAlign = "right";
  ctx.fillText(`Tolerance: ±${gameState.toleranceMm} mm`, CANVAS_WIDTH - 182, 110);

  // Level 1 on-screen tutorial instruction or Level 2 lane instruction
  ctx.fillStyle = "#3a5a40";
  ctx.font = "11px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  if (gameState.selectedLevel === 1) {
    ctx.fillText(
      "Tutorial: Match the caliper to the Target mm, then press SPACE to sort!",
      CANVAS_WIDTH / 2,
      152
    );
  } else if (gameState.selectedLevel === 5) {
    ctx.fillStyle = "#9b0000";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.fillText(
      `★ MASTER CHALLENGE — Lane ${gameState.activeLane + 1} (↑ / ↓ to switch)`,
      CANVAS_WIDTH / 2,
      152
    );
  } else {
    ctx.fillText(
      `Active Lane: Lane ${gameState.activeLane + 1} (Press ↑ / ↓ or W / S to switch lanes)`,
      CANVAS_WIDTH / 2,
      152
    );
  }

  // Target width readout
  ctx.textAlign = "center";
  ctx.fillStyle = activePart ? "#1f3d26" : "#6b7d6e";
  ctx.font = "bold 14px Segoe UI, sans-serif";
  const targetText = activePart
    ? `Target: ${activePart.name} — ${activePart.widthMm} mm`
    : "Target: Waiting for specimen...";
  ctx.fillText(targetText, CANVAS_WIDTH / 2, 134);

  // Clickable "Measure & Sort (Space)" button on workbench
  ctx.fillStyle = "#3a5a40";
  ctx.strokeStyle = "#244229";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(320, 412, 160, 34, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px Segoe UI, sans-serif";
  ctx.fillText("Measure & Sort (Space)", CANVAS_WIDTH / 2, 434);

  // Spore contamination visual zone & warning indicator
  const contam = gameState.contamination;
  if (contam.active) {
    ctx.save();
    ctx.fillStyle = "rgba(155, 114, 170, 0.22)";
    ctx.beginPath();
    ctx.roundRect(165, 86, CANVAS_WIDTH - 330, CANVAS_HEIGHT - 150, 12);
    ctx.fill();

    ctx.fillStyle = "rgba(155, 114, 170, 0.65)";
    for (const s of contam.spores) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const leftSec = Math.ceil(contam.activeDuration - contam.timer);
    ctx.fillStyle = "#5a189a";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      `⚠ SPORE CONTAMINATION — Sorting Paused (${leftSec}s)`,
      CANVAS_WIDTH / 2,
      170
    );
    ctx.restore();
  } else if (contam.safeDuration - contam.timer <= 3) {
    const warnSec = Math.ceil(contam.safeDuration - contam.timer);
    ctx.fillStyle = "#b45309";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`⚠ Spore surge in ${warnSec}s...`, CANVAS_WIDTH / 2, 170);
  }

  // Feedback banner
  if (gameState.feedback.timer > 0) {
    const isSuccess = gameState.feedback.type === "success";
    ctx.fillStyle = isSuccess ? "#d8f3dc" : "#ffe5e5";
    ctx.strokeStyle = isSuccess ? "#2d6a4f" : "#c1121f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(190, 456, 420, 30, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isSuccess ? "#1b4332" : "#9b0000";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.fillText(gameState.feedback.text, CANVAS_WIDTH / 2, 475);
  }
}

/**
 * Draw the conveyor track and all incoming pressed botanical parts.
 */
function drawConveyorAndParts() {
  const conv = gameState.conveyor;
  const trackX = 165;
  const trackW = CANVAS_WIDTH - 330;
  const lanes =
    gameState.selectedLevel >= 2
      ? [
          { y: 290, h: 32, index: 0 },
          { y: 340, h: 32, index: 1 },
        ]
      : [{ y: 324, h: 36, index: 0 }];

  ctx.save();

  for (const lane of lanes) {
    const isActive = gameState.selectedLevel >= 2 && gameState.activeLane === lane.index;
    ctx.fillStyle = isActive ? "#dcebe0" : "#e3ded1";
    ctx.strokeStyle = isActive ? "#3a5a40" : "#8d998c";
    ctx.lineWidth = isActive ? 2.5 : 2;
    ctx.beginPath();
    ctx.roundRect(trackX, lane.y, trackW, lane.h, 6);
    ctx.fill();
    ctx.stroke();

    // Animated conveyor belt dashes
    ctx.strokeStyle = "#b8b2a3";
    ctx.lineWidth = 2;
    for (let x = trackX + conv.beltOffset; x < trackX + trackW - 8; x += 24) {
      ctx.beginPath();
      ctx.moveTo(x, lane.y + 6);
      ctx.lineTo(x + 8, lane.y + lane.h / 2);
      ctx.lineTo(x, lane.y + lane.h - 6);
      ctx.stroke();
    }
  }

  // Draw each incoming botanical part clipped to the sorting mat
  ctx.beginPath();
  ctx.rect(trackX, 275, trackW, 110);
  ctx.clip();

  for (const part of conv.parts) {
    drawBotanicalPart(part);
  }

  // Draw moving obstacles on Level 3
  if (gameState.selectedLevel === 3) {
    for (const obs of gameState.obstacles) {
      ctx.save();
      ctx.fillStyle = "#8c5a3c";
      ctx.strokeStyle = "#3b2c1e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#c97a4b";
      ctx.beginPath();
      ctx.arc(obs.x - 3, obs.y - 3, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();

  // Display defined width label below each unsorted part
  if (!part.sorted) {
    ctx.fillStyle = "#244229";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${part.widthMm} mm`, part.x, part.y + 32);
  } else {
    ctx.fillStyle = "#2d6a4f";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✓ Sorted", part.x, part.y + 32);
  }
}

/**
 * Draw the Accept and Reject sorting trays with arrival pulse feedback.
 */
function drawSortingTrays() {
  const trays = [
    {
      ...REJECT_TRAY,
      fill: "#fde8e8",
      stroke: "#c1121f",
      text: "#9b0000",
      pulse: gameState.trayPulse.reject,
    },
    {
      ...ACCEPT_TRAY,
      fill: "#d8f3dc",
      stroke: "#2d6a4f",
      text: "#1b4332",
      pulse: gameState.trayPulse.accept,
    },
  ];

  for (const tray of trays) {
    ctx.save();
    const expand = tray.pulse * 4;
    ctx.fillStyle = tray.fill;
    ctx.strokeStyle = tray.stroke;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(
      tray.x - expand / 2,
      tray.y - expand / 2,
      tray.w + expand,
      tray.h + expand,
      8
    );
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = tray.text;
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(tray.label, tray.x + tray.w / 2, tray.y + 28);
    ctx.restore();
  }
}

/**
 * Draw the complete top gameplay HUD bar (level, score, time, counts, accuracy, progress).
 */
function drawTopHUD() {
  const totalAttempts = gameState.correctCount + gameState.rejectedCount;
  const accuracy =
    totalAttempts === 0
      ? 100
      : Math.round((gameState.correctCount / totalAttempts) * 100);
  const progress = Math.min(1, gameState.correctCount / gameState.levelGoal);
  const secondsLeft = Math.ceil(gameState.timeRemaining);

  ctx.save();

  // HUD card background
  ctx.fillStyle = "rgba(251, 249, 242, 0.94)";
  ctx.strokeStyle = "#4a7c59";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(24, 12, CANVAS_WIDTH - 48, 56, 10);
  ctx.fill();
  ctx.stroke();

  // Row 1: Level, Score, Time, Correct, Incorrect, Accuracy
  ctx.fillStyle = "#1f3d26";
  ctx.font = "bold 13px Segoe UI, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`Level ${gameState.selectedLevel}`, 40, 34);
  ctx.fillText(`Score: ${gameState.score}`, 120, 34);

  ctx.fillStyle = secondsLeft <= 10 ? "#c1121f" : "#1f3d26";
  ctx.fillText(`Time: ${secondsLeft}s`, 225, 34);

  ctx.fillStyle = "#2d6a4f";
  ctx.fillText(`Correct: ${gameState.correctCount}`, 320, 34);

  ctx.fillStyle = "#c1121f";
  ctx.fillText(`Incorrect: ${gameState.rejectedCount}`, 425, 34);

  ctx.fillStyle = "#1f3d26";
  ctx.textAlign = "right";
  ctx.fillText(`Accuracy: ${accuracy}%`, CANVAS_WIDTH - 40, 34);

  // Row 2: Progress bar toward level goal
  const barX = 40;
  const barY = 44;
  const barW = CANVAS_WIDTH - 80;
  const barH = 12;

  ctx.fillStyle = "#e3ece4";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 6);
  ctx.fill();

  if (progress > 0) {
    ctx.fillStyle = "#3a5a40";
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(12, barW * progress), barH, 6);
    ctx.fill();
  }

  ctx.fillStyle = "#244229";
  ctx.font = "bold 10px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    `Goal Progress: ${gameState.correctCount} / ${gameState.levelGoal}`,
    CANVAS_WIDTH / 2,
    53
  );

  ctx.restore();
}

/**
 * Draw target width HUD, score, Measure & Sort button, and feedback banner.
 */
function drawMeasurementHUD() {
  drawTopHUD();
  drawSortingTrays();
  const activePart = getActivePart();

  // Tolerance & Spore / Tide badges on the sorting mat
  ctx.fillStyle = "#244229";
  ctx.font = "bold 12px Segoe UI, sans-serif";
  ctx.textAlign = "left";
  if (gameState.selectedLevel >= 2) {
    const isEbb = gameState.tide.phase === "ebb";
    ctx.fillStyle = isEbb ? "#1d6f72" : "#2b59c3";
    ctx.fillText(isEbb ? "Tide: EBB →" : "Tide: ← FLOOD", 182, 110);
  } else {
    ctx.fillText(`Spores: ${Math.round(gameState.sporeLevel)}%`, 182, 110);
  }

  ctx.textAlign = "right";
  ctx.fillText(`Tolerance: ±${gameState.toleranceMm} mm`, CANVAS_WIDTH - 182, 110);

  // Level 1 on-screen tutorial instruction or Level 2 lane instruction
  ctx.fillStyle = "#3a5a40";
  ctx.font = "11px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  if (gameState.selectedLevel === 1) {
    ctx.fillText(
      "Tutorial: Match the caliper to the Target mm, then press SPACE to sort!",
      CANVAS_WIDTH / 2,
      152
    );
  } else if (gameState.selectedLevel === 5) {
    ctx.fillStyle = "#9b0000";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.fillText(
      `★ MASTER CHALLENGE — Lane ${gameState.activeLane + 1} (↑ / ↓ to switch)`,
      CANVAS_WIDTH / 2,
      152
    );
  } else {
    ctx.fillText(
      `Active Lane: Lane ${gameState.activeLane + 1} (Press ↑ / ↓ or W / S to switch lanes)`,
      CANVAS_WIDTH / 2,
      152
    );
  }

  // Target width readout
  ctx.textAlign = "center";
  ctx.fillStyle = activePart ? "#1f3d26" : "#6b7d6e";
  ctx.font = "bold 14px Segoe UI, sans-serif";
  const targetText = activePart
    ? `Target: ${activePart.name} — ${activePart.widthMm} mm`
    : "Target: Waiting for specimen...";
  ctx.fillText(targetText, CANVAS_WIDTH / 2, 134);

  // Clickable "Measure & Sort (Space)" button on workbench
  ctx.fillStyle = "#3a5a40";
  ctx.strokeStyle = "#244229";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(320, 412, 160, 34, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px Segoe UI, sans-serif";
  ctx.fillText("Measure & Sort (Space)", CANVAS_WIDTH / 2, 434);

  // Spore contamination visual zone & warning indicator
  const contam = gameState.contamination;
  if (contam.active) {
    ctx.save();
    ctx.fillStyle = "rgba(155, 114, 170, 0.22)";
    ctx.beginPath();
    ctx.roundRect(165, 86, CANVAS_WIDTH - 330, CANVAS_HEIGHT - 150, 12);
    ctx.fill();

    ctx.fillStyle = "rgba(155, 114, 170, 0.65)";
    for (const s of contam.spores) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const leftSec = Math.ceil(contam.activeDuration - contam.timer);
    ctx.fillStyle = "#5a189a";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      `⚠ SPORE CONTAMINATION — Sorting Paused (${leftSec}s)`,
      CANVAS_WIDTH / 2,
      170
    );
    ctx.restore();
  } else if (contam.safeDuration - contam.timer <= 3) {
    const warnSec = Math.ceil(contam.safeDuration - contam.timer);
    ctx.fillStyle = "#b45309";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`⚠ Spore surge in ${warnSec}s...`, CANVAS_WIDTH / 2, 170);
  }

  // Feedback banner
  if (gameState.feedback.timer > 0) {
    const isSuccess = gameState.feedback.type === "success";
    ctx.fillStyle = isSuccess ? "#d8f3dc" : "#ffe5e5";
    ctx.strokeStyle = isSuccess ? "#2d6a4f" : "#c1121f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(190, 456, 420, 30, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isSuccess ? "#1b4332" : "#9b0000";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.fillText(gameState.feedback.text, CANVAS_WIDTH / 2, 475);
  }
}

/**
 * Draw a single pressed botanical part with clear visual distinction.
 */
function drawBotanicalPart(part) {
  const halfW = part.width / 2;
  ctx.save();
  ctx.translate(part.x, part.y);
  ctx.strokeStyle = "#244229";
  ctx.lineWidth = 2;
  ctx.fillStyle = part.color;

  if (part.shape === "needle") {
    ctx.beginPath();
    ctx.roundRect(-halfW, -5, part.width, 10, 5);
    ctx.fill();
    ctx.stroke();
  } else if (part.shape === "oval") {
    ctx.beginPath();
    ctx.ellipse(0, 0, halfW, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-halfW + 6, 0);
    ctx.lineTo(halfW - 6, 0);
    ctx.stroke();
  } else if (part.shape === "flower") {
    const petalRadius = Math.max(10, halfW * 0.45);
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.ellipse(
        Math.cos(angle) * (halfW - petalRadius * 0.6),
        Math.sin(angle) * 8,
        petalRadius * 0.65,
        8,
        angle,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = "#c97a4b";
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (part.shape === "fern") {
    ctx.beginPath();
    ctx.moveTo(-halfW, 0);
    ctx.lineTo(halfW, 0);
    ctx.stroke();
    for (let lx = -halfW + 14; lx <= halfW - 14; lx += 18) {
      ctx.beginPath();
      ctx.ellipse(lx, -7, 7, 10, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(lx, 7, 7, 10, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else {
    // Broad petal/leaf
    ctx.beginPath();
    ctx.ellipse(0, 0, halfW, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-halfW + 10, 0);
    ctx.lineTo(halfW - 10, 0);
    ctx.stroke();
  }

  ctx.restore();

  // Display defined width label below each unsorted part
  if (!part.sorted) {
    ctx.fillStyle = "#244229";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${part.widthMm} mm`, part.x, part.y + 32);
  } else {
    ctx.fillStyle = "#2d6a4f";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✓ Sorted", part.x, part.y + 32);
  }
}

/**
 * Draw the Accept and Reject sorting trays with arrival pulse feedback.
 */
function drawSortingTrays() {
  const trays = [
    {
      ...REJECT_TRAY,
      fill: "#fde8e8",
      stroke: "#c1121f",
      text: "#9b0000",
      pulse: gameState.trayPulse.reject,
    },
    {
      ...ACCEPT_TRAY,
      fill: "#d8f3dc",
      stroke: "#2d6a4f",
      text: "#1b4332",
      pulse: gameState.trayPulse.accept,
    },
  ];

  for (const tray of trays) {
    ctx.save();
    const expand = tray.pulse * 4;
    ctx.fillStyle = tray.fill;
    ctx.strokeStyle = tray.stroke;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(
      tray.x - expand / 2,
      tray.y - expand / 2,
      tray.w + expand,
      tray.h + expand,
      8
    );
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = tray.text;
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(tray.label, tray.x + tray.w / 2, tray.y + 28);
    ctx.restore();
  }
}

/**
 * Draw the complete top gameplay HUD bar (level, score, time, counts, accuracy, progress).
 */
function drawTopHUD() {
  const totalAttempts = gameState.correctCount + gameState.rejectedCount;
  const accuracy =
    totalAttempts === 0
      ? 100
      : Math.round((gameState.correctCount / totalAttempts) * 100);
  const progress = Math.min(1, gameState.correctCount / gameState.levelGoal);
  const secondsLeft = Math.ceil(gameState.timeRemaining);

  ctx.save();

  // HUD card background
  ctx.fillStyle = "rgba(251, 249, 242, 0.94)";
  ctx.strokeStyle = "#4a7c59";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(24, 12, CANVAS_WIDTH - 48, 56, 10);
  ctx.fill();
  ctx.stroke();

  // Row 1: Level, Score, Time, Correct, Incorrect, Accuracy
  ctx.fillStyle = "#1f3d26";
  ctx.font = "bold 13px Segoe UI, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`Level ${gameState.selectedLevel}`, 40, 34);
  ctx.fillText(`Score: ${gameState.score}`, 120, 34);

  ctx.fillStyle = secondsLeft <= 10 ? "#c1121f" : "#1f3d26";
  ctx.fillText(`Time: ${secondsLeft}s`, 225, 34);

  ctx.fillStyle = "#2d6a4f";
  ctx.fillText(`Correct: ${gameState.correctCount}`, 320, 34);

  ctx.fillStyle = "#c1121f";
  ctx.fillText(`Incorrect: ${gameState.rejectedCount}`, 425, 34);

  ctx.fillStyle = "#1f3d26";
  ctx.textAlign = "right";
  ctx.fillText(`Accuracy: ${accuracy}%`, CANVAS_WIDTH - 40, 34);

  // Row 2: Progress bar toward level goal
  const barX = 40;
  const barY = 44;
  const barW = CANVAS_WIDTH - 80;
  const barH = 12;

  ctx.fillStyle = "#e3ece4";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 6);
  ctx.fill();

  if (progress > 0) {
    ctx.fillStyle = "#3a5a40";
    ctx.beginPath();
    ctx.roundRect(barX, barY, Math.max(12, barW * progress), barH, 6);
    ctx.fill();
  }

  ctx.fillStyle = "#244229";
  ctx.font = "bold 10px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    `Goal Progress: ${gameState.correctCount} / ${gameState.levelGoal}`,
    CANVAS_WIDTH / 2,
    53
  );

  ctx.restore();
}

/**
 * Draw target width HUD, score, Measure & Sort button, and feedback banner.
 */
function drawMeasurementHUD() {
  drawTopHUD();
  drawSortingTrays();
  const activePart = getActivePart();

  // Tolerance & Spore / Tide badges on the sorting mat
  ctx.fillStyle = "#244229";
  ctx.font = "bold 12px Segoe UI, sans-serif";
  ctx.textAlign = "left";
  if (gameState.selectedLevel >= 2) {
    const isEbb = gameState.tide.phase === "ebb";
    ctx.fillStyle = isEbb ? "#1d6f72" : "#2b59c3";
    ctx.fillText(isEbb ? "Tide: EBB →" : "Tide: ← FLOOD", 182, 110);
  } else {
    ctx.fillText(`Spores: ${Math.round(gameState.sporeLevel)}%`, 182, 110);
  }

  ctx.textAlign = "right";
  ctx.fillText(`Tolerance: ±${gameState.toleranceMm} mm`, CANVAS_WIDTH - 182, 110);

  // Level 1 on-screen tutorial instruction or Level 2 lane instruction
  ctx.fillStyle = "#3a5a40";
  ctx.font = "11px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  if (gameState.selectedLevel === 1) {
    ctx.fillText(
      "Tutorial: Match the caliper to the Target mm, then press SPACE to sort!",
      CANVAS_WIDTH / 2,
      152
    );
  } else if (gameState.selectedLevel === 5) {
    ctx.fillStyle = "#9b0000";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.fillText(
      `★ MASTER CHALLENGE — Lane ${gameState.activeLane + 1} (↑ / ↓ to switch)`,
      CANVAS_WIDTH / 2,
      152
    );
  } else {
    ctx.fillText(
      `Active Lane: Lane ${gameState.activeLane + 1} (Press ↑ / ↓ or W / S to switch lanes)`,
      CANVAS_WIDTH / 2,
      152
    );
  }

  // Target width readout
  ctx.textAlign = "center";
  ctx.fillStyle = activePart ? "#1f3d26" : "#6b7d6e";
  ctx.font = "bold 14px Segoe UI, sans-serif";
  const targetText = activePart
    ? `Target: ${activePart.name} — ${activePart.widthMm} mm`
    : "Target: Waiting for specimen...";
  ctx.fillText(targetText, CANVAS_WIDTH / 2, 134);

  // Clickable "Measure & Sort (Space)" button on workbench
  ctx.fillStyle = "#3a5a40";
  ctx.strokeStyle = "#244229";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(320, 412, 160, 34, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px Segoe UI, sans-serif";
  ctx.fillText("Measure & Sort (Space)", CANVAS_WIDTH / 2, 434);

  // Spore contamination visual zone & warning indicator
  const contam = gameState.contamination;
  if (contam.active) {
    ctx.save();
    ctx.fillStyle = "rgba(155, 114, 170, 0.22)";
    ctx.beginPath();
    ctx.roundRect(165, 86, CANVAS_WIDTH - 330, CANVAS_HEIGHT - 150, 12);
    ctx.fill();

    ctx.fillStyle = "rgba(155, 114, 170, 0.65)";
    for (const s of contam.spores) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const leftSec = Math.ceil(contam.activeDuration - contam.timer);
    ctx.fillStyle = "#5a189a";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      `⚠ SPORE CONTAMINATION — Sorting Paused (${leftSec}s)`,
      CANVAS_WIDTH / 2,
      170
    );
    ctx.restore();
  } else if (contam.safeDuration - contam.timer <= 3) {
    const warnSec = Math.ceil(contam.safeDuration - contam.timer);
    ctx.fillStyle = "#b45309";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`⚠ Spore surge in ${warnSec}s...`, CANVAS_WIDTH / 2, 170);
  }

  // Feedback banner
  if (gameState.feedback.timer > 0) {
    const isSuccess = gameState.feedback.type === "success";
    ctx.fillStyle = isSuccess ? "#d8f3dc" : "#ffe5e5";
    ctx.strokeStyle = isSuccess ? "#2d6a4f" : "#c1121f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(190, 456, 420, 30, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isSuccess ? "#1b4332" : "#9b0000";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.fillText(gameState.feedback.text, CANVAS_WIDTH / 2, 475);
  }
}

/**
 * Draw the current frame onto the canvas.
 */
function draw() {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  drawBackground();

  if (gameState.currentScreen === "playing") {
    drawConveyorAndParts();
    drawCaliper();
    drawMeasurementHUD();
  } else {
    ctx.fillStyle = "#244229";
    ctx.font = "bold 28px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Herbarium Caliper", CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 15);

    ctx.fillStyle = "#556b57";
    ctx.font = "16px Segoe UI, sans-serif";
    ctx.fillText(
      "Canvas initialized and ready for development.",
      CANVAS_WIDTH / 2,
      CANVAS_HEIGHT / 2 + 20
    );
  }
}

// Start the game once the page finishes loading
window.addEventListener("load", init);
