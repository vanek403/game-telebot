import { saveScore } from '../app.js';
export function simon(show){
 let seq=[],pos=0,locked=true,best=0;const colors=['#ed6689','#62c7ed','#9b7bf4','#5ed0a4'];
 show(`<h2>Повтори цвета</h2><p class="muted level">Уровень 0</p><div class="simon-grid">${colors.map((c,i)=>`<button data-i="${i}" style="background:${c}"></button>`).join('')}</div><button class="action start">Начать</button>`);
 const cells=[...document.querySelectorAll('.simon-grid button')], label=document.querySelector('.level');
 function flash(i){cells[i].classList.add('lit');setTimeout(()=>cells[i].classList.remove('lit'),330);}
 function play(){locked=true;let n=0;const timer=setInterval(()=>{if(n>=seq.length){clearInterval(timer);locked=false;return;}flash(seq[n++]);},570);}
 function next(){seq.push(Math.floor(Math.random()*4));pos=0;label.textContent=`Уровень ${seq.length}`;play();}
 cells.forEach((c,i)=>c.onclick=()=>{if(locked)return;flash(i);if(seq[pos]!==i){locked=true;best=Math.max(best,seq.length-1);label.textContent=`Ошибка! Пройдено уровней: ${best}`;saveScore('simon',best);return;}if(++pos===seq.length){locked=true;setTimeout(next,500);}});
 document.querySelector('.start').onclick=()=>{seq=[];best=0;next();};
}
