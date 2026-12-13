import { saveScore } from '../app.js';

export function flappy(show){
  show(`<h2>Flappy Bird</h2><p class="muted flappy-score">Нажми на экран, чтобы взлететь</p><canvas class="game-canvas flappy-canvas" width="420" height="600" aria-label="Игра Flappy Bird"></canvas><div class="control-row"><button class="action flap-restart">Начать заново</button></div>`);
  const canvas=document.querySelector('.flappy-canvas'),ctx=canvas.getContext('2d');
  const label=document.querySelector('.flappy-score'),restart=document.querySelector('.flap-restart');
  let birdY=270,velocity=0,pipes=[],score=0,live=false,submitted=false,raf=0,tick=0;
  const clouds=[{x:60,y:95,s:1},{x:280,y:165,s:.75},{x:365,y:60,s:.55}];

  function cloud(x,y,s){ctx.fillStyle='#ffffffa8';ctx.beginPath();ctx.ellipse(x,y,25*s,11*s,0,0,Math.PI*2);ctx.ellipse(x+16*s,y-7*s,18*s,13*s,0,0,Math.PI*2);ctx.ellipse(x-15*s,y-4*s,14*s,9*s,0,0,Math.PI*2);ctx.fill();}
  function pipe(p){
    const bottom=p.top+p.gap;
    const body=(y,h)=>{ctx.fillStyle='#52bd68';ctx.fillRect(p.x,y,58,h);ctx.fillStyle='#82dc77';ctx.fillRect(p.x+8,y,9,h);ctx.fillStyle='#348e58';ctx.fillRect(p.x+51,y,7,h);};
    body(0,p.top-20);body(bottom+20,550-bottom-20);
    ctx.fillStyle='#4aaa60';ctx.fillRect(p.x-5,p.top-20,68,20);ctx.fillRect(p.x-5,bottom,68,20);
    ctx.fillStyle='#91df78';ctx.fillRect(p.x+3,p.top-17,7,14);ctx.fillRect(p.x+3,bottom+3,7,14);
  }
  function bird(){
    const tilt=Math.max(-.42,Math.min(.65,velocity*.055));
    ctx.save();ctx.translate(88,birdY);ctx.rotate(tilt);
    // Tail feathers
    ctx.fillStyle='#f6b72d';ctx.beginPath();ctx.moveTo(-17,-2);ctx.lineTo(-29,-10);ctx.lineTo(-25,1);ctx.lineTo(-31,8);ctx.lineTo(-14,7);ctx.fill();
    // Body and wing
    ctx.fillStyle='#ffd84e';ctx.beginPath();ctx.ellipse(0,0,21,16,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f2b92f';ctx.beginPath();ctx.ellipse(-5,5,10,6,-.25,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#e7a927';ctx.lineWidth=1.5;ctx.stroke();
    // Beak
    ctx.fillStyle='#f18c32';ctx.beginPath();ctx.moveTo(15,-2);ctx.lineTo(31,2);ctx.lineTo(16,7);ctx.closePath();ctx.fill();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(8,-8,7.3,8.5,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#27243a';ctx.beginPath();ctx.arc(10,-7,3.2,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(11,-8,1,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  function draw(){
    const sky=ctx.createLinearGradient(0,0,0,600);sky.addColorStop(0,'#83d8f3');sky.addColorStop(1,'#c7eff4');ctx.fillStyle=sky;ctx.fillRect(0,0,420,600);
    clouds.forEach((c,i)=>cloud((c.x-(tick*(.22+i*.035))%(470))< -40?460+(c.x%(80)):c.x-(tick*(.22+i*.035))%470,c.y,c.s));
    ctx.fillStyle='#b9e8c1';ctx.beginPath();ctx.moveTo(0,475);ctx.quadraticCurveTo(100,410,205,475);ctx.quadraticCurveTo(320,400,420,463);ctx.lineTo(420,550);ctx.lineTo(0,550);ctx.fill();
    if(live){
      velocity+=.34;birdY+=velocity;
      if(!pipes.length||pipes[pipes.length-1].x<240){const gap=158,top=78+Math.random()*245;pipes.push({x:440,top,gap,passed:false});}
      for(const p of pipes){p.x-=2.7;pipe(p);if(!p.passed&&p.x+58<88){p.passed=true;score++;label.textContent=`Счёт: ${score}`;}
        if(75<p.x+58&&101>p.x&&(birdY-12<p.top||birdY+12>p.top+p.gap))live=false;}
      pipes=pipes.filter(p=>p.x>-70);
      if(birdY>530||birdY<8)live=false;
      if(!live&&!submitted){submitted=true;label.textContent=`Игра окончена · ${score} очк.`;saveScore('flappy',score);}
    }else pipes.forEach(pipe);
    // Scrolling ground with simple grass detail
    ctx.fillStyle='#c8a86a';ctx.fillRect(0,550,420,50);ctx.fillStyle='#73c96b';ctx.fillRect(0,550,420,11);
    ctx.fillStyle='#e0c47e';for(let i=0;i<18;i++)ctx.fillRect((i*31-(tick*2)%31),565+(i%2)*13,13,4);
    bird();
    if(!live){ctx.fillStyle='#142238d9';ctx.fillRect(44,250,332,70);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.font='700 18px system-ui';ctx.fillText(submitted?'Нажми «Начать заново»':'Коснись экрана, чтобы лететь',210,292);}
    tick++;raf=requestAnimationFrame(draw);
  }
  function reset(){cancelAnimationFrame(raf);birdY=270;velocity=0;pipes=[];score=0;submitted=false;live=true;label.textContent='Нажми на экран, чтобы взлететь';draw();}
  function jump(){if(live)velocity=-6.5;else if(!submitted)reset();}
  canvas.addEventListener('pointerdown',jump);restart.addEventListener('click',reset);reset();
  return ()=>{live=false;cancelAnimationFrame(raf);canvas.removeEventListener('pointerdown',jump);restart.removeEventListener('click',reset);};
}
