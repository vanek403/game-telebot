import { flappy } from './flappy.js';
import { ticTacToe } from './tictactoe.js';
import { simon } from './simon.js';
import { minesweeper } from './minesweeper.js';
import { paint } from './paint.js';
const games={'flappy':flappy,'tic-tac-toe':ticTacToe,'simon':simon,'minesweeper':minesweeper,'paint':paint};
let activeCleanup=null;
export function stopActiveGame(){if(activeCleanup){activeCleanup();activeCleanup=null;}}
export function launchGame(id,show,close){
  stopActiveGame();
  const returnToMenu=()=>{stopActiveGame();close();};
  activeCleanup=games[id]?.((html)=>{
    show(`<div class="game-menu-row"><button type="button" class="game-menu-button">← В главное меню</button></div>${html}`);
    document.querySelector('.game-menu-button')?.addEventListener('click',returnToMenu,{once:true});
  },returnToMenu)||null;
}
