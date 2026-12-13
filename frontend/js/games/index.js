import { flappy } from './flappy.js';
import { ticTacToe } from './tictactoe.js';
import { simon } from './simon.js';
import { minesweeper } from './minesweeper.js';
import { paint } from './paint.js';
const games={'flappy':flappy,'tic-tac-toe':ticTacToe,'simon':simon,'minesweeper':minesweeper,'paint':paint};
export function launchGame(id,show,close){games[id]?.(show,close);}
