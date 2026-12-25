// Herbarium Caliper - Basic Game Initialization

// 1. Get the canvas element and its 2D drawing context
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const statusText = document.getElementById("statusText");

// 2. Basic game state
const gameState = {
  isRunning: false,
  lastTime: 0,
  currentScreen: "menu",
  selectedLevel: 1,
  soundEnabled: true,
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
 * Initialize the game and start the main loop.
 */
function init() {
  gameState.isRunning = true;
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

  // Calculate time elapsed since the last frame (in seconds)
  const deltaTime = (timestamp - gameState.lastTime) / 1000;
  gameState.lastTime = timestamp;

  update(deltaTime);
  draw();

  requestAnimationFrame(gameLoop);
}

/**
 * Update game logic.
 * @param {number} deltaTime - Time since last frame in seconds.
 */
function update(deltaTime) {
  // Game logic updates will go here
}

/**
 * Draw the current frame onto the canvas.
 */
function draw() {
  // Clear the canvas
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Draw a subtle herbarium sheet background
  ctx.fillStyle = "#fffdf7";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Draw a simple border inside the canvas
  ctx.strokeStyle = "#d8d2c5";
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);

  // Draw placeholder welcome text
  ctx.fillStyle = "#244229";
  ctx.font = "bold 28px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Herbarium Caliper", canvas.width / 2, canvas.height / 2 - 15);

  ctx.fillStyle = "#556b57";
  ctx.font = "16px Segoe UI, sans-serif";
  const subtitle =
    gameState.currentScreen === "playing"
      ? `Level ${gameState.selectedLevel} active — ready for gameplay.`
      : "Canvas initialized and ready for development.";
  ctx.fillText(subtitle, canvas.width / 2, canvas.height / 2 + 20);
}

// Start the game once the page finishes loading
window.addEventListener("load", init);
