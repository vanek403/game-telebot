import { saveScore } from '../app.js';
export function flappy(show){
 show(`<h2>Flappy Bird</h2><p class="muted flappy-score">Нажми на экран, чтобы взлететь</p><canvas class="game-canvas flappy-canvas" width="420" height="600"></canvas><div class="control-row"><button class="action flap-restart">Начать / заново</button></div>`);
 const c=document.querySelector('.flappy-canvas'),x=c.getContext('2d'),label=document.querySelector('.flappy-score');let birdY=270,vel=0,pipes=[],score=0,live=false,raf;
 function reset(){cancelAnimationFrame(raf);birdY=270;vel=0;pipes=[];score=0;live=true;label.textContent='Счёт: 0';frame();}
 function jump(){if(live)vel=-6.7;else reset();}c.onpointerdown=jump;document.querySelector('.flap-restart').onclick=reset;
 function frame(){x.fillStyle='#9ddcf3';x.fillRect(0,0,c.width,c.height);x.fillStyle='#7ed08c';x.fillRect(0,550,c.width,50);if(live){vel+=.32;birdY+=vel;if(!pipes.length||pipes[pipes.length-1].x<240){let gap=150,top=70+Math.random()*270;pipes.push({x:440,top,gap,passed:false});}pipes.forEach(p=>{p.x-=2.7;x.fillStyle='#4dae70';x.fillRect(p.x,0,58,p.top);x.fillRect(p.x,p.top+p.gap,58,550-p.top-p.gap);if(!p.passed&&p.x+58<72){p.passed=true;score++;label.textContent='Счёт: '+score;}if(62<p.x+58&&100>p.x&&(birdY-14<p.top||birdY+14>p.top+p.gap))live=false;});if(birdY>536||birdY<0)live=false;}
 x.fillStyle='#ffc84b';x.beginPath();x.arc(82,birdY,15,0,Math.PI*2);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(87,birdY-5,4,0,Math.PI*2);x.fill();
 if(!live&&score>0){x.fillStyle='#172033';x.font='bold 22px system-ui';x.textAlign='center';x.fillText('Игра окончена · '+score,210,310);saveScore('flappy',score);score=0;}raf=requestAnimationFrame(frame);}
 reset();
}
