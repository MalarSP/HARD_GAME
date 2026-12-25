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
  currentScreen: "menu", // "menu" | "playing"
  selectedLevel: 1,
  soundEnabled: true,
  // Ambient floating particles for subtle greenhouse atmosphere
  particles: Array.from({ length: 14 }, (_, i) => ({
    x: (i * 67) % CANVAS_WIDTH,
    y: (i * 43) % CANVAS_HEIGHT,
    radius: 1.5 + (i % 3),
    speedY: 8 + (i % 4) * 3,
    driftOffset: i * 0.8,
  })),
};

// Menu & UI elements
const mainMenu = document.getElementById("mainMenu");
const playBtn = document.getElementById("playBtn");
const instructionsBtn = document.getElementById("instructionsBtn");
const soundToggleBtn = document.getElementById("soundToggleBtn");
const instructionsModal = document.getElementById("instructionsModal");
const closeInstructionsBtn = document.getElementById("closeInstructionsBtn");
const backToMenuBtn = document.getElementById("backToMenuBtn");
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

/**
 * Set up all main menu, level selection, and modal button events.
 */
function setupMenuEvents() {
  levelButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      levelButtons.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      gameState.selectedLevel = Number(btn.dataset.level);
      playClickSound();
    });
  });

  playBtn.addEventListener("click", () => {
    playClickSound();
    gameState.currentScreen = "playing";
    mainMenu.classList.add("hidden");
    backToMenuBtn.classList.remove("hidden");
    statusText.textContent = `Playing - Level ${gameState.selectedLevel}`;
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
 * Initialize the game, configure the canvas, and start the main loop.
 */
function init() {
  setupCanvasDimensions();
  gameState.isRunning = true;
  gameState.lastTime = performance.now();
  statusText.textContent = "Main Menu";
  setupMenuEvents();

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
}

/**
 * Render the herbarium sheet & greenhouse background.
 */
function drawBackground() {
  // Soft parchment base
  ctx.fillStyle = "#fffdf7";
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Subtle botanical measurement grid
  ctx.strokeStyle = "rgba(58, 90, 64, 0.08)";
  ctx.lineWidth = 1;
  const gridSize = 40;

  for (let x = gridSize; x < CANVAS_WIDTH; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 20);
    ctx.lineTo(x, CANVAS_HEIGHT - 20);
    ctx.stroke();
  }

  for (let y = gridSize; y < CANVAS_HEIGHT; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(CANVAS_WIDTH - 20, y);
    ctx.stroke();
  }

  // Herbarium specimen frame border
  ctx.strokeStyle = "#c9d4c5";
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, CANVAS_WIDTH - 40, CANVAS_HEIGHT - 40);

  // Ambient greenhouse particles
  ctx.fillStyle = "rgba(74, 124, 89, 0.18)";
  for (const p of gameState.particles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draw the current frame onto the canvas.
 */
function draw() {
  ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  drawBackground();

  // Draw active screen content
  ctx.fillStyle = "#244229";
  ctx.font = "bold 28px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Herbarium Caliper", CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 15);

  ctx.fillStyle = "#556b57";
  ctx.font = "16px Segoe UI, sans-serif";
  const subtitle =
    gameState.currentScreen === "playing"
      ? `Level ${gameState.selectedLevel} active — ready for gameplay.`
      : "Canvas initialized and ready for development.";
  ctx.fillText(subtitle, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 20);
}

// Start the game once the page finishes loading
window.addEventListener("load", init);
