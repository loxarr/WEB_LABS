const scoreElement = document.querySelector('#score');
const boardElement = document.querySelector('#board');

let score = 0;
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
    return;
  }

  const randomPosition = Math.floor(Math.random() * emptyCellIndexes.length);
  const randomCellIndex = emptyCellIndexes[randomPosition];

  board[randomCellIndex] = Math.random() < 0.9 ? 2 : 4;
}

function mergeRowLeft(row) {
  let values = row.filter((value) => value !== 0);
  let earnedScore = 0;
  let merged;

  do {
    merged = false;
    const nextValues = [];

    for (let index = 0; index < values.length; index += 1) {
      if (values[index] === values[index + 1]) {
        const mergedValue = values[index] * 2;

        nextValues.push(mergedValue);
        earnedScore += mergedValue;
        index += 1;
        merged = true;
      } else {
        nextValues.push(values[index]);
      }
    }

    values = nextValues;
  } while (merged);

  while (values.length < 4) {
    values.push(0);
  }

  return {
    row: values,
    earnedScore,
  };
}

function mergeRowRight(row) {
  const reversedRow = [...row].reverse();
  const result = mergeRowLeft(reversedRow);

  return {
    row: result.row.reverse(),
    earnedScore: result.earnedScore,
  };
}

function moveLeft() {
  const previousBoard = [...board];
  let earnedScore = 0;

  for (let rowIndex = 0; rowIndex < 4; rowIndex += 1) {
    const rowStart = rowIndex * 4;
    const row = board.slice(rowStart, rowStart + 4);
    const result = mergeRowLeft(row);

    board.splice(rowStart, 4, ...result.row);
    earnedScore += result.earnedScore;
  }

  const boardChanged = board.some(
    (value, index) => value !== previousBoard[index],
  );

  if (!boardChanged) {
    return;
  }

  score += earnedScore;
  scoreElement.textContent = score;

  addRandomTile();
  renderBoard();
}

function moveRight() {
  const previousBoard = [...board];
  let earnedScore = 0;

  for (let rowIndex = 0; rowIndex < 4; rowIndex += 1) {
    const rowStart = rowIndex * 4;
    const row = board.slice(rowStart, rowStart + 4);
    const result = mergeRowRight(row);

    board.splice(rowStart, 4, ...result.row);
    earnedScore += result.earnedScore;
  }

  const boardChanged = board.some(
    (value, index) => value !== previousBoard[index],
  );

  if (!boardChanged) {
    return;
  }

  score += earnedScore;
  scoreElement.textContent = score;

  addRandomTile();
  renderBoard();
}

function moveUp() {
  const previousBoard = [...board];
  let earnedScore = 0;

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
  }

  const boardChanged = board.some(
    (value, index) => value !== previousBoard[index],
  );

  if (!boardChanged) {
    return;
  }

  score += earnedScore;
  scoreElement.textContent = score;

  addRandomTile();
  renderBoard();
}

function moveDown() {
  const previousBoard = [...board];
  let earnedScore = 0;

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
  }

  const boardChanged = board.some(
    (value, index) => value !== previousBoard[index],
  );

  if (!boardChanged) {
    return;
  }

  score += earnedScore;
  scoreElement.textContent = score;

  addRandomTile();
  renderBoard();
}

function renderBoard() {
  const cells = boardElement.querySelectorAll('.cell');

  cells.forEach((cell, index) => {
    const value = board[index];

    cell.textContent = value === 0 ? '' : value;
    cell.dataset.value = value;
  });
}

document.addEventListener('keydown', (event) => {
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

createBoard();
addRandomTile();
addRandomTile();
renderBoard();
