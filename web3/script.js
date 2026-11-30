const scoreElement = document.querySelector('#score');
const boardElement = document.querySelector('#board');

let score = 0;
const board = Array(16).fill(0);

board[0] = 2;

scoreElement.textContent = score;

function createBoard() {
  for (let index = 0; index < 16; index += 1) {
    const cell = document.createElement('div');
    cell.classList.add('cell');
    boardElement.append(cell);
  }
}

function renderBoard() {
  const cells = boardElement.querySelectorAll('.cell');

  cells.forEach((cell, index) => {
    const value = board[index];

    cell.textContent = value === 0 ? '' : value;
    cell.dataset.value = value;
  });
}

createBoard();
renderBoard();
