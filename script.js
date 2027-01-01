// Color Text Timer - first playable version

const GRID_SIZE = 25;
const STARTING_CELLS = 15;
const MAX_CELLS = 10;
const CELL_DURATION = 30_000;
const TIMER_UPDATE_MS = 50;
const GAME_DURATION = 25 * 1000;
const WAVE_INTERVAL = 4 * 1000;
// const GAME_DURATION = 40 * 1000;
// const WAVE_INTERVAL = 5 * 1000;
const CELL_TIMER_DURATION = 5 * 1000;

let gameStartTime = null;
let nextWaveAt = WAVE_INTERVAL;
let waveNumber = 0;

let emptyColorInterval = null;
let emptyCellBackgrounds = [];

const WORDS = [
  "RED",
  "BLUE",
  "GREEN",
  "YELLOW",
  "PURPLE",
  "WHITE",
  "ORANGE",
  "PINK",
];

const COLORS = {
  RED: "#FF0000",
  BLUE: "#0000FF",
  GREEN: "#00C853",
  YELLOW: "#FFE600",
  PURPLE: "#8B00FF",
  WHITE: "#FFFFFF",
  ORANGE: "#FF7000",
  PINK: "#FF00FF",
};

const BACKGROUNDS = [
  "#477FC4",
  "#B34F78",
  "#32966C",
  "#B28A27",
  "#8054B8",
  "#2996A8",
  "#B9683E",
  "#657D36",
  "#754A9C",
  "#A34A45",
];

const gridElement = document.getElementById("grid");
const scoreElement = document.getElementById("score");
const bestScoreElement = document.getElementById("best-score");
const cellsCountElement = document.getElementById("cells-count");
const gameStatusElement = document.getElementById("game-status");
const messageElement = document.getElementById("message");
const startButton = document.getElementById("start-button");
const restartButton = document.getElementById("restart-button");
const gameOverElement = document.getElementById("game-over");
const finalScoreElement = document.getElementById("final-score");
const mistakeDetailsElement = document.getElementById("mistake-details");
const mistakeCellElement = document.getElementById("mistake-cell");
const gameTimerElement = document.getElementById("gameTimer");

let cells = Array(GRID_SIZE).fill(null);
let score = 0;
// let bestScore = Number(localStorage.getItem("colorTextTimerBest") || 0);
let bestScore = Number(localStorage.getItem("colorTextTimerBestTaps") || 0);
let gameRunning = false;
let timerInterval = null;

bestScoreElement.textContent = bestScore;

function startGame() {
  stopGameLoop();
  emptyCellBackgrounds = Array(GRID_SIZE).fill(null);
  score = 0;
  // cells = Array(GRID_SIZE).fill(null);

  cells = Array.from({ length: GRID_SIZE }, () => generateCell());

  gameStartTime = Date.now();
  gameTimerElement.textContent = "25";
  nextWaveAt = WAVE_INTERVAL;
  waveNumber = 0;

  gameRunning = true;
  startButton.style.visibility = "visible";

  scoreElement.textContent = score;
  gameStatusElement.textContent = "PLAYING";
  messageElement.textContent =
    "Tap matching word and text-colour pairs. Avoid the false ones!";
  gameOverElement.classList.add("hidden");
  startButton.disabled = true;
  startButton.textContent = "PLAYING";
  gameTimerElement.textContent = "25";

  // Give 5 random cells timers immediately.
  startTimerWave();

  renderGrid();
  startGameLoop();
}

function updateGameCountdown() {
  const elapsed = Date.now() - gameStartTime;

  const remaining = Math.max(0, Math.ceil((GAME_DURATION - elapsed) / 1000));

  gameTimerElement.textContent = remaining;

  renderGrid();
  startGameLoop();
}

function generateCell() {
  const word = randomItem(WORDS);

  const shouldBeTrue = Math.random() < 0.7;
  let textColorName = word;

  if (!shouldBeTrue) {
    const differentColors = WORDS.filter((colorName) => colorName !== word);
    textColorName = randomItem(differentColors);
  }

  const backgroundColor = randomItem(BACKGROUNDS);

  //   console.log("GENERATED CELL:", {
  //     word,
  //     textColorName,
  //     isMatch: word === textColorName,
  //   });

  return {
    id: crypto.randomUUID(),
    word,
    textColorName,
    backgroundColor,
    timerExpiresAt: null,
  };
}

function isTrueCell(cell) {
  return cell.word === cell.textColorName;
}

function startGameLoop() {
  emptyColorInterval = setInterval(randomizeEmptyCellBackgrounds, 500);

  timerInterval = setInterval(() => {
    if (!gameRunning) return;

    updateGameCountdown();

    const eventsChanged = processGameEvents();

    if (!gameRunning) return;

    const cellsChanged = checkCellTimers();

    if (!gameRunning) return;

    if (cellsChanged || eventsChanged) {
      renderGrid();
    } else {
      updateCellDisplays();
    }
  }, TIMER_UPDATE_MS);
}

function stopGameLoop() {
  // if (timerInterval !== null) {
  //   clearInterval(timerInterval);
  //   timerInterval = null;
  // }

  if (emptyColorInterval !== null) {
    clearInterval(emptyColorInterval);
    emptyColorInterval = null;
  }
}

function processGameEvents() {
  const elapsed = Date.now() - gameStartTime;
  let eventsChanged = false;

  while (elapsed >= nextWaveAt && nextWaveAt < GAME_DURATION) {
    startTimerWave();
    spawnNewCells();

    nextWaveAt += WAVE_INTERVAL;
    eventsChanged = true;
  }

  if (elapsed >= GAME_DURATION) {
    winGame();
    return eventsChanged;
  }

  return eventsChanged;
}

function checkCellTimers() {
  const now = Date.now();
  let cellsChanged = false;

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];

    if (cell === null) continue;

    // Ignore cells without an active timer.
    if (cell.timerExpiresAt === null) continue;

    if (now >= cell.timerExpiresAt) {
      // MATCH cell expired = Game Over
      if (isTrueCell(cell)) {
        gameOver("You missed a MATCH cell!", cell, "missed");
        return false;
      }

      // MISMATCH cell expired = Remove it
      cells[i] = null;
      cellsChanged = true;
    }
  }

  return cellsChanged;
}

function startTimerWave() {
  waveNumber++;

  // const targetCount = waveNumber === 1 ? 2 : 4;
  const targetCount = 5;
  //   const targetCount = waveNumber === 1 ? 2 : 4;

  const quadrants = [[], [], [], []];

  cells.forEach((cell, index) => {
    if (cell === null || cell.timerExpiresAt !== null) return;

    const row = Math.floor(index / 5);
    const col = index % 5;

    const quadrant = (row >= 3 ? 2 : 0) + (col >= 3 ? 1 : 0);

    quadrants[quadrant].push(index);
  });

  const selected = [];

  // First, select from different parts of the grid.
  quadrants.forEach((group) => {
    if (group.length && selected.length < targetCount) {
      selected.push(randomItem(group));
    }
  });

  // If fewer than 4 were selected, fill from remaining cells.
  const remaining = cells
    .map((cell, index) => index)
    .filter(
      (index) =>
        cells[index] !== null &&
        cells[index].timerExpiresAt === null &&
        !selected.includes(index)
    );

  // while (selected.length < targetCount && remaining.length) {
  //   const randomIndex = Math.floor(Math.random() * remaining.length);
  //   selected.push(remaining.splice(randomIndex, 1)[0]);
  // }

  //   remaining.sort(() => Math.random() - 0.5);

  // while (selected.length < targetCount && remaining.length) {
  //   selected.push(remaining.pop());
  // }

  while (selected.length < targetCount && remaining.length) {
    const randomIndex = Math.floor(Math.random() * remaining.length);
    selected.push(remaining.splice(randomIndex, 1)[0]);
  }

  selected.forEach((index) => {
    cells[index].timerExpiresAt = Date.now() + CELL_TIMER_DURATION;
  });
}

function handleCellClick(index) {
  if (!gameRunning) return;

  const cell = cells[index];
  if (!cell) return;

  if (cell.timerExpiresAt !== null && Date.now() >= cell.timerExpiresAt) {
    checkCellTimers();
    return;
  }

  // FALSE cell clicked = Game Over
  if (!isTrueCell(cell)) {
    gameOver("You tapped a WRONG cell!", cell, "wrong");
    return;
  }

  // TRUE cell clicked = Remove it
  cells[index] = null;

  score += 1;
  scoreElement.textContent = score;

  renderGrid();
}

function winGame() {
  if (!gameRunning) return;

  gameRunning = false;
  stopGameLoop();

  gameStatusElement.textContent = "LEVEL CLEARED!";
  messageElement.textContent =
    "Congratulations! You survived the full 25 seconds!";
  gameStatusElement.textContent = "YOU WIN!";
  messageElement.textContent = "You survived for 40 seconds!";
  finalScoreElement.textContent = `CORRECT cells tapped: ${score}`;

  mistakeDetailsElement.classList.add("hidden");

  gameOverElement.classList.remove("hidden");

  startButton.disabled = false;
  startButton.style.visibility = "hidden";

  gameTimerElement.textContent = "0s";
}

function spawnNewCells() {
  for (let i = 0; i < 2; i++) {
    const chance = Math.random();

    let amount = 1;

    if (chance < 0.15) {
      amount = 0;
    } else if (chance < 0.3) {
      amount = 2;
    }

    for (let i = 0; i < amount; i++) {
      const emptyIndex = cells.indexOf(null);

      if (emptyIndex === -1) break;

      cells[emptyIndex] = generateCell();
    }
  }
}

// function updateUrgency(cell, remainingMs, cellElement) {
//   const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1000));

//   cellElement.classList.toggle(
//     "urgent",
//     remainingSeconds <= 3 && remainingSeconds > 1
//   );

//   cellElement.classList.toggle(
//     "critical",
//     remainingSeconds <= 1
//   );

//   return remainingSeconds;
// }

function updateUrgency(cell, remainingMs, cellElement) {
  const remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1000));

  // Yellow: 5s and 4s
  // Red: 3s, 2s, 1s and 0s
  cellElement.classList.toggle(
    "urgent",
    remainingSeconds <= 5 && remainingSeconds > 3
  );

  cellElement.classList.toggle("critical", remainingSeconds <= 3);

  return remainingSeconds;
}

function randomizeEmptyCellBackgrounds() {
  cells.forEach((cell, index) => {
    if (cell !== null) return;

    const newColor = randomItem(BACKGROUNDS);
    emptyCellBackgrounds[index] = newColor;

    const cellElement = gridElement.children[index];

    if (cellElement) {
      cellElement.style.background = newColor;
    }
  });
}

function renderGrid() {
  gridElement.innerHTML = "";

  cells.forEach((cell, index) => {
    const cellElement = document.createElement("button");
    cellElement.type = "button";
    cellElement.className = "cell";

    if (cell === null) {
      cellElement.classList.add("empty");
      cellElement.disabled = true;

      if (!emptyCellBackgrounds[index]) {
        emptyCellBackgrounds[index] = randomItem(BACKGROUNDS);
      }

      cellElement.style.background = emptyCellBackgrounds[index];
      cellElement.setAttribute("aria-label", "Empty cell");
    } else {
      emptyCellBackgrounds[index] = null;

      cellElement.style.background = cell.backgroundColor;

      let remainingSeconds = "";

      if (cell.timerExpiresAt !== null) {
        const remainingMs = cell.timerExpiresAt - Date.now();

        remainingSeconds = Math.max(0, Math.ceil(remainingMs / 1000));

        updateUrgency(cell, remainingMs, cellElement);
      }

      cellElement.setAttribute(
        "aria-label",
        `${cell.word}, ${
          remainingSeconds === "" ? "no timer" : remainingSeconds + " seconds"
        }`
      );

      const wordElement = document.createElement("span");
      wordElement.className = "word";
      wordElement.textContent = cell.word;
      wordElement.style.color = COLORS[cell.textColorName];

      const timerElement = document.createElement("span");
      timerElement.className = "timer";
      timerElement.textContent =
        remainingSeconds === "" ? "" : `${remainingSeconds}s`;

      cellElement.append(wordElement, timerElement);
    //   cellElement.addEventListener("click", () => handleCellClick(index));
    cellElement.addEventListener("click", () => {
        console.log("Clicked cell:", index);
        handleCellClick(index);
      });
    }

    gridElement.appendChild(cellElement);
  });

  cellsCountElement.textContent = `CELLS: ${countOccupiedCells()} / ${GRID_SIZE}`;
}

function updateCellDisplays() {
  const cellElements = gridElement.children;

  cells.forEach((cell, index) => {
    if (cell === null) return;

    const cellElement = cellElements[index];
    const timerElement = cellElement.querySelector(".timer");

    if (cell.timerExpiresAt === null) {
      timerElement.textContent = "";
      cellElement.classList.remove("urgent", "critical");
      return;
    }

    const remainingMs = cell.timerExpiresAt - Date.now();

    const remainingSeconds = updateUrgency(cell, remainingMs, cellElement);

    timerElement.textContent = `${remainingSeconds}s`;
  });
}

function renderScore() {
  scoreElement.textContent = score;
}

function gameOver(reason, mistakeCell = null, failureType = null) {
  if (!gameRunning) return;

  gameRunning = false;
  stopGameLoop();

  if (score > bestScore) {
    bestScore = score;
    // localStorage.setItem("colorTextTimerBest", String(bestScore));
    localStorage.setItem("colorTextTimerBestTaps", String(bestScore));
    bestScoreElement.textContent = bestScore;
  }

  // Clear every occupied cell
  cells = Array(GRID_SIZE).fill(null);
  renderGrid();

  gameStatusElement.textContent = "GAME OVER";
  messageElement.textContent = reason;
  finalScoreElement.textContent = `CORRECT cells tapped: ${score}`;

  mistakeDetailsElement.classList.add("hidden");

  // if (mistakeCell) {
  //     mistakeDetailsElement.classList.remove("hidden");

  //     const heading = failureType === "missed"
  //         ? "THE TRUE CELL YOU MISSED"
  //         : "THE FALSE CELL YOU TAPPED";

  //     mistakeDetailsElement.querySelector("h3").textContent = heading;

  //     mistakeCellElement.innerHTML = `
  //         <div class="mistake-preview"
  //              style="background: ${mistakeCell.backgroundColor}">
  //             <span style="color: ${COLORS[mistakeCell.textColorName]}">
  //                 ${mistakeCell.word}
  //             </span>
  //             <small>${failureType === "missed" ? "MISSED CORRECT" : "WRONG CELL"}</small>
  //         </div>
  //         <p>
  //             Word: ${mistakeCell.word}<br>
  //             Text colour: ${mistakeCell.textColorName}<br>
  //             Background: ${mistakeCell.backgroundColor}
  //         </p>
  //     `;
  // }

  if (mistakeCell) {
    mistakeDetailsElement.classList.remove("hidden");

    const heading =
      failureType === "missed"
        ? "THE MATCH YOU MISSED"
        : "THE MISMATCH YOU TAPPED";

    mistakeDetailsElement.querySelector("h3").textContent = heading;

    mistakeCellElement.innerHTML = `
    <div class="mistake-preview"
         style="background-color: ${mistakeCell.backgroundColor}">
      <span style="color: ${COLORS[mistakeCell.textColorName]}">
        ${mistakeCell.word}
      </span>
      <small>${
        mistakeCell.word === mistakeCell.textColorName ? "MATCH" : "MISMATCH"
      }</small>
    </div>

    <p>
      Word: ${mistakeCell.word}<br>
      Text colour: ${mistakeCell.textColorName}<br>
      Background: ${mistakeCell.backgroundColor}
    </p>
  `;
  }

  gameOverElement.classList.remove("hidden");

  startButton.disabled = false;
  startButton.style.visibility = "hidden";
}

function countOccupiedCells() {
  return cells.filter((cell) => cell !== null).length;
}

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);

// Draw an empty board before the first game starts.
renderGrid();


// How to play dialog

const rulesModal = document.getElementById("rulesModal");
const closeRules = document.getElementById("closeRules");
const playGameButton = document.getElementById("playGameButton");

// Close the rules dialog
closeRules.addEventListener("click", () => {
  rulesModal.classList.add("rules-hidden");
});

// Start game
playGameButton.addEventListener("click", () => {
  rulesModal.classList.add("rules-hidden");
  startGame();
});
