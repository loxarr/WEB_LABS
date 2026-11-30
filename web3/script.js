const scoreElement = document.querySelector('#score');
const boardElement = document.querySelector('#board');
const restartButton = document.querySelector('#restart-button');
const undoButton = document.querySelector('#undo-button');
const gameOverElement = document.querySelector('#game-over');
const scoreForm = document.querySelector('#score-form');
const playerNameInput = document.querySelector('#player-name');
const recordSavedElement = document.querySelector('#record-saved');
const leaderboardButton = document.querySelector('#leaderboard-button');
const leaderboardDialog = document.querySelector('#leaderboard-dialog');
const leaderboardBody = document.querySelector('#leaderboard-body');
const closeDialogButton = document.querySelector('#close-dialog-button');
const mobileControls = document.querySelector('#mobile-controls');
const directionButtons = document.querySelectorAll('[data-direction]');
const gameMenu = document.querySelector('#game-menu');
const gameOverRestartButton = document.querySelector(
  '#game-over-restart-button',
);

let score = 0;
let previousState = null;
let isGameOver = false;
let isScoreSaved = false;
let newTileIndexes = [];
let mergedTileIndexes = [];
let movedTileIndexes = [];
let lastMoveDirection = null;
const board = Array(16).fill(0);

scoreElement.textContent = score;

function createBoard() {
  for (let index = 0; index < 16; index += 1) {
    const cell = document.createElement('div');
    cell.classList.add('cell');
    boardElement.append(cell);
  }
}

function addRandomTile() {
  const emptyCellIndexes = [];

  board.forEach((value, index) => {
    if (value === 0) {
      emptyCellIndexes.push(index);
    }
  });

  if (emptyCellIndexes.length === 0) {
    return null;
  }

  const randomPosition = Math.floor(Math.random() * emptyCellIndexes.length);
  const randomCellIndex = emptyCellIndexes[randomPosition];

  board[randomCellIndex] = Math.random() < 0.9 ? 2 : 4;

  return randomCellIndex;
}

function hasAvailableMoves() {
  if (board.includes(0)) {
    return true;
  }

  for (let rowIndex = 0; rowIndex < 4; rowIndex += 1) {
    for (let columnIndex = 0; columnIndex < 4; columnIndex += 1) {
      const currentIndex = rowIndex * 4 + columnIndex;
      const currentValue = board[currentIndex];

      if (
        columnIndex < 3 &&
        currentValue === board[currentIndex + 1]
      ) {
        return true;
      }

      if (rowIndex < 3 && currentValue === board[currentIndex + 4]) {
        return true;
      }
    }
  }

  return false;
}

function updateScoreForm() {
  scoreForm.hidden = isScoreSaved;
  recordSavedElement.hidden = !isScoreSaved;
}

function updateMobileControls() {
  mobileControls.hidden = isGameOver || leaderboardDialog.open;
}

function updateGameStatus(keepSavedState = false) {
  const gameHasEnded = !hasAvailableMoves();

  if (gameHasEnded && !isGameOver && !keepSavedState) {
    isScoreSaved = false;
  }

  isGameOver = gameHasEnded;
  gameOverElement.hidden = !isGameOver;
  updateScoreForm();
  updateMobileControls();

  if (isGameOver) {
    undoButton.disabled = true;
  }
}

function isValidBoard(savedBoard) {
  return (
    Array.isArray(savedBoard) &&
    savedBoard.length === 16 &&
    savedBoard.every(
      (value) => Number.isInteger(value) && value >= 0,
    )
  );
}

function saveGame() {
  const gameState = {
    board,
    score,
    previousState,
    isScoreSaved,
  };

  localStorage.setItem('2048-game-state', JSON.stringify(gameState));
}

function loadGame() {
  const savedGame = localStorage.getItem('2048-game-state');

  if (savedGame === null) {
    return false;
  }

  try {
    const gameState = JSON.parse(savedGame);

    if (!isValidBoard(gameState.board) || !Number.isInteger(gameState.score)) {
      return false;
    }

    board.splice(0, board.length, ...gameState.board);
    score = gameState.score;
    isScoreSaved = gameState.isScoreSaved === true;
    newTileIndexes = [];
    mergedTileIndexes = [];
    movedTileIndexes = [];
    lastMoveDirection = null;

    if (
      gameState.previousState !== null &&
      isValidBoard(gameState.previousState?.board) &&
      Number.isInteger(gameState.previousState?.score)
    ) {
      previousState = gameState.previousState;
    } else {
      previousState = null;
    }

    scoreElement.textContent = score;
    undoButton.disabled = previousState === null;
    renderBoard();
    updateGameStatus(true);

    return true;
  } catch (error) {
    return false;
  }
}

function startNewGame() {
  gameMenu.open = false;
  board.fill(0);
  score = 0;
  previousState = null;
  isGameOver = false;
  isScoreSaved = false;
  scoreElement.textContent = score;
  undoButton.disabled = true;
  playerNameInput.value = '';

  newTileIndexes = [addRandomTile(), addRandomTile()].filter(
    (index) => index !== null,
  );
  mergedTileIndexes = [];
  movedTileIndexes = [];
  lastMoveDirection = null;
  renderBoard();
  updateGameStatus();
  saveGame();
}

function mergeRowLeft(row) {
  let tiles = row
    .filter((value) => value !== 0)
    .map((value) => ({ value, wasMerged: false }));
  let earnedScore = 0;
  let didMerge;

  do {
    didMerge = false;
    const nextTiles = [];

    for (let index = 0; index < tiles.length; index += 1) {
      if (tiles[index].value === tiles[index + 1]?.value) {
        const mergedValue = tiles[index].value * 2;

        nextTiles.push({ value: mergedValue, wasMerged: true });
        earnedScore += mergedValue;
        index += 1;
        didMerge = true;
      } else {
        nextTiles.push(tiles[index]);
      }
    }

    tiles = nextTiles;
  } while (didMerge);

  const mergedIndexes = [];
  const values = tiles.map((tile, index) => {
    if (tile.wasMerged) {
      mergedIndexes.push(index);
    }

    return tile.value;
  });

  while (values.length < 4) {
    values.push(0);
  }

  return {
    row: values,
    earnedScore,
    mergedIndexes,
  };
}

function mergeRowRight(row) {
  const reversedRow = [...row].reverse();
  const result = mergeRowLeft(reversedRow);

  return {
    row: result.row.reverse(),
    earnedScore: result.earnedScore,
    mergedIndexes: result.mergedIndexes.map((index) => 3 - index),
  };
}

function finishMove(
  previousBoard,
  earnedScore,
  nextMergedTileIndexes,
  direction,
) {
  const boardChanged = board.some(
    (value, index) => value !== previousBoard[index],
  );

  if (!boardChanged) {
    return;
  }

  previousState = {
    board: previousBoard,
    score,
  };
  undoButton.disabled = false;

  score += earnedScore;
  scoreElement.textContent = score;

  movedTileIndexes = board.reduce((indexes, value, index) => {
    if (value !== 0 && value !== previousBoard[index]) {
      indexes.push(index);
    }

    return indexes;
  }, []);
  lastMoveDirection = direction;

  const newTileIndex = addRandomTile();

  newTileIndexes = newTileIndex === null ? [] : [newTileIndex];
  mergedTileIndexes = nextMergedTileIndexes;
  renderBoard();
  updateGameStatus();
  saveGame();
}

function moveLeft() {
  const previousBoard = [...board];
  let earnedScore = 0;
  const nextMergedTileIndexes = [];

  for (let rowIndex = 0; rowIndex < 4; rowIndex += 1) {
    const rowStart = rowIndex * 4;
    const row = board.slice(rowStart, rowStart + 4);
    const result = mergeRowLeft(row);

    board.splice(rowStart, 4, ...result.row);
    earnedScore += result.earnedScore;
    result.mergedIndexes.forEach((index) => {
      nextMergedTileIndexes.push(rowStart + index);
    });
  }

  finishMove(previousBoard, earnedScore, nextMergedTileIndexes, 'left');
}

function moveRight() {
  const previousBoard = [...board];
  let earnedScore = 0;
  const nextMergedTileIndexes = [];

  for (let rowIndex = 0; rowIndex < 4; rowIndex += 1) {
    const rowStart = rowIndex * 4;
    const row = board.slice(rowStart, rowStart + 4);
    const result = mergeRowRight(row);

    board.splice(rowStart, 4, ...result.row);
    earnedScore += result.earnedScore;
    result.mergedIndexes.forEach((index) => {
      nextMergedTileIndexes.push(rowStart + index);
    });
  }

  finishMove(previousBoard, earnedScore, nextMergedTileIndexes, 'right');
}

function moveUp() {
  const previousBoard = [...board];
  let earnedScore = 0;
  const nextMergedTileIndexes = [];

  for (let columnIndex = 0; columnIndex < 4; columnIndex += 1) {
    const column = [];

    for (let rowIndex = 0; rowIndex < 4; rowIndex += 1) {
      column.push(board[rowIndex * 4 + columnIndex]);
    }

    const result = mergeRowLeft(column);

    for (let rowIndex = 0; rowIndex < 4; rowIndex += 1) {
      board[rowIndex * 4 + columnIndex] = result.row[rowIndex];
    }

    earnedScore += result.earnedScore;
    result.mergedIndexes.forEach((rowIndex) => {
      nextMergedTileIndexes.push(rowIndex * 4 + columnIndex);
    });
  }

  finishMove(previousBoard, earnedScore, nextMergedTileIndexes, 'up');
}

function moveDown() {
  const previousBoard = [...board];
  let earnedScore = 0;
  const nextMergedTileIndexes = [];

  for (let columnIndex = 0; columnIndex < 4; columnIndex += 1) {
    const column = [];

    for (let rowIndex = 0; rowIndex < 4; rowIndex += 1) {
      column.push(board[rowIndex * 4 + columnIndex]);
    }

    const result = mergeRowRight(column);

    for (let rowIndex = 0; rowIndex < 4; rowIndex += 1) {
      board[rowIndex * 4 + columnIndex] = result.row[rowIndex];
    }

    earnedScore += result.earnedScore;
    result.mergedIndexes.forEach((rowIndex) => {
      nextMergedTileIndexes.push(rowIndex * 4 + columnIndex);
    });
  }

  finishMove(previousBoard, earnedScore, nextMergedTileIndexes, 'down');
}

function undoLastMove() {
  if (previousState === null) {
    return;
  }

  board.splice(0, board.length, ...previousState.board);
  score = previousState.score;
  previousState = null;
  newTileIndexes = [];
  mergedTileIndexes = [];
  movedTileIndexes = [];
  lastMoveDirection = null;

  scoreElement.textContent = score;
  undoButton.disabled = true;
  renderBoard();
  updateGameStatus();
  saveGame();
}

function getLeaderboard() {
  const savedLeaderboard = localStorage.getItem('2048-leaderboard');

  if (savedLeaderboard === null) {
    return [];
  }

  try {
    const leaderboard = JSON.parse(savedLeaderboard);
    return Array.isArray(leaderboard) ? leaderboard : [];
  } catch (error) {
    return [];
  }
}

function saveScore(event) {
  event.preventDefault();

  const playerName = playerNameInput.value.trim();

  if (!isGameOver || isScoreSaved || playerName === '') {
    return;
  }

  const leaderboard = getLeaderboard();

  leaderboard.push({
    name: playerName,
    score,
    date: new Date().toISOString(),
  });

  leaderboard.sort((firstRecord, secondRecord) => {
    return secondRecord.score - firstRecord.score;
  });

  localStorage.setItem(
    '2048-leaderboard',
    JSON.stringify(leaderboard.slice(0, 10)),
  );

  isScoreSaved = true;
  updateScoreForm();
  saveGame();
}

function renderLeaderboard() {
  const leaderboard = getLeaderboard();

  leaderboardBody.replaceChildren();

  if (leaderboard.length === 0) {
    const emptyRow = document.createElement('tr');
    const emptyCell = document.createElement('td');

    emptyCell.colSpan = 3;
    emptyCell.textContent = 'Рекордов пока нет';
    emptyRow.append(emptyCell);
    leaderboardBody.append(emptyRow);
    return;
  }

  leaderboard.forEach((record) => {
    const row = document.createElement('tr');
    const nameCell = document.createElement('td');
    const scoreCell = document.createElement('td');
    const dateCell = document.createElement('td');
    const recordDate = new Date(record.date);

    nameCell.textContent = record.name;
    scoreCell.textContent = record.score;
    dateCell.textContent = Number.isNaN(recordDate.getTime())
      ? '—'
      : recordDate.toLocaleDateString('ru-RU');

    row.append(nameCell, scoreCell, dateCell);
    leaderboardBody.append(row);
  });
}

function openLeaderboard() {
  gameMenu.open = false;
  renderLeaderboard();
  leaderboardDialog.showModal();
  updateMobileControls();
}

function renderBoard() {
  const cells = boardElement.querySelectorAll('.cell');

  cells.forEach((cell, index) => {
    const value = board[index];

    cell.textContent = value === 0 ? '' : value;
    cell.dataset.value = value;
    cell.classList.toggle('cell--small-number', value >= 1024);
    cell.classList.toggle('cell--tiny-number', value >= 16384);
    cell.classList.remove(
      'cell--new',
      'cell--merged',
      'cell--move-left',
      'cell--move-right',
      'cell--move-up',
      'cell--move-down',
    );

    if (newTileIndexes.includes(index)) {
      void cell.offsetWidth;
      cell.classList.add('cell--new');
    }

    if (mergedTileIndexes.includes(index)) {
      void cell.offsetWidth;
      cell.classList.add('cell--merged');
    }

    if (
      movedTileIndexes.includes(index) &&
      !newTileIndexes.includes(index) &&
      !mergedTileIndexes.includes(index) &&
      lastMoveDirection !== null
    ) {
      void cell.offsetWidth;
      cell.classList.add(`cell--move-${lastMoveDirection}`);
    }
  });
}

document.addEventListener('keydown', (event) => {
  if (isGameOver || leaderboardDialog.open || gameMenu.open) {
    return;
  }

  if (event.key === 'ArrowLeft') {
    event.preventDefault();
    moveLeft();
  }

  if (event.key === 'ArrowRight') {
    event.preventDefault();
    moveRight();
  }

  if (event.key === 'ArrowUp') {
    event.preventDefault();
    moveUp();
  }

  if (event.key === 'ArrowDown') {
    event.preventDefault();
    moveDown();
  }
});

restartButton.addEventListener('click', startNewGame);
gameOverRestartButton.addEventListener('click', startNewGame);
undoButton.addEventListener('click', undoLastMove);
scoreForm.addEventListener('submit', saveScore);
leaderboardButton.addEventListener('click', openLeaderboard);
closeDialogButton.addEventListener('click', () => {
  leaderboardDialog.close();
});
leaderboardDialog.addEventListener('close', updateMobileControls);

directionButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const direction = button.dataset.direction;

    if (direction === 'left') {
      moveLeft();
    }

    if (direction === 'right') {
      moveRight();
    }

    if (direction === 'up') {
      moveUp();
    }

    if (direction === 'down') {
      moveDown();
    }
  });
});

document.addEventListener('click', (event) => {
  if (gameMenu.open && !gameMenu.contains(event.target)) {
    gameMenu.open = false;
  }
});

createBoard();

if (!loadGame()) {
  startNewGame();
}
