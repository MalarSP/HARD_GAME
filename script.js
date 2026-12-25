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
