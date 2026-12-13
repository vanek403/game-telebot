import { saveScore } from '../app.js';
export function ticTacToe(show){
 let board=Array(9).fill(''),over=false;
 show(`<h2>Крестики-нолики</h2><p class="muted">Ты играешь за X, компьютер — за O</p><div class="board ttt"></div><p class="muted status">Твой ход</p><button class="secondary reset">Новая игра</button>`);
 const root=document.querySelector('.ttt'), status=document.querySelector('.status');
 const wins=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
 function winner(b){for(const line of wins)if(b[line[0]]&&line.every(i=>b[i]===b[line[0]]))return b[line[0]];return b.every(Boolean)?'draw':null;}
 function draw(){root.innerHTML='';board.forEach((v,i)=>{const b=document.createElement('button');b.textContent=v;b.onclick=()=>{if(over||v)return;board[i]='X';finishOrAI();};root.append(b);});}
 function finishOrAI(){let w=winner(board);if(w){end(w);return;}const empty=board.map((v,i)=>v?null:i).filter(v=>v!==null);if(empty.length){board[empty[Math.floor(Math.random()*empty.length)]]='O';}w=winner(board);if(w)end(w);else status.textContent='Твой ход';draw();}
 function end(w){over=true;status.textContent=w==='draw'?'Ничья':w==='X'?'Ты победил!':'Компьютер победил';if(w==='X')saveScore('tic-tac-toe',1);}
 document.querySelector('.reset').onclick=()=>{board=Array(9).fill('');over=false;status.textContent='Твой ход';draw();};draw();
}
