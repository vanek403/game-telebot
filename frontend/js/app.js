import { launchGame, stopActiveGame } from './games/index.js';
const tg = window.Telegram?.WebApp;
tg?.ready(); tg?.expand();
const initData = tg?.initData || '';
const api = async (path, options={}) => {
  const res = await fetch('/api'+path,{...options,headers:{'Content-Type':'application/json','X-Telegram-Init-Data':initData,...options.headers}});
  if(!res.ok) throw new Error((await res.json().catch(()=>({detail:'Ошибка'}))).detail||'Ошибка');
  return res.json();
};
let toastTimer;
export function showToast(message,failed=false){let el=document.querySelector('#appToast');if(!el){el=document.createElement('div');el.id='appToast';el.className='app-toast';document.body.append(el);}el.textContent=message;el.classList.toggle('failed',failed);el.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),2600);}
export async function downloadPng(dataUrl){
  const {url,file_name}=await api('/exports/png',{method:'POST',body:JSON.stringify({data_url:dataUrl})});
  const absoluteUrl=new URL(url,location.href).href;
  if(typeof tg?.downloadFile==='function'){
    try{return await new Promise((resolve,reject)=>{try{tg.downloadFile({url:absoluteUrl,file_name},accepted=>resolve(Boolean(accepted)));}catch(error){reject(error);}});}
    catch(error){console.warn('Telegram native download unavailable; using browser download',error);}
  }
  const response=await fetch(url);if(!response.ok)throw new Error('Не удалось подготовить PNG');
  const blob=await response.blob(),objectUrl=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=objectUrl;link.download=file_name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);return true;
}
export const saveScore = async (game_code,score) => {
  try {
    const result=await api('/scores',{method:'POST',body:JSON.stringify({game_code,score})});
    const el=document.querySelector(`#record-${CSS.escape(game_code)}`);if(el)el.textContent=`Рекорд: ${result.best}`;
    showToast(`Результат сохранён · рекорд ${result.best}`);return result;
  } catch(error) {
    console.error('Score save failed',game_code,score,error);
    showToast(error.message||'Не удалось сохранить результат',true);return null;
  }
};
const modal=document.querySelector('#modal'), content=document.querySelector('#modalContent');
export function showModal(html){content.innerHTML=html;modal.classList.remove('hidden');}
document.querySelector('#closeModal').onclick=()=>{stopActiveGame();modal.classList.add('hidden');};
modal.addEventListener('click',e=>{if(e.target===modal){stopActiveGame();modal.classList.add('hidden');}});
document.querySelectorAll('[data-game]').forEach(btn=>btn.onclick=()=>launchGame(btn.dataset.game,showModal,()=>modal.classList.add('hidden')));
async function loadProfile(){
  if(!initData){document.querySelector('#hello').innerHTML='Добро пожаловать<br>в Arcade';document.querySelector('#limitText').textContent='Открой Mini App через Telegram для профиля и сохранения рекордов';return;}
  try{const me=await api('/me');document.querySelector('#hello').innerHTML=`Привет, ${escapeHtml(me.first_name||'игрок')}!<br>Побей рекорд`;
    document.querySelector('#planName').textContent=me.plan;document.querySelector('#limitText').textContent=`Лимит игр в день: ${me.limits.daily_games<0?'∞':me.limits.daily_games}`;
    for(const [game,score] of Object.entries(me.records)) {const el=document.querySelector(`#record-${CSS.escape(game)}`);if(el)el.textContent=`Рекорд: ${score}`;}
  }catch{document.querySelector('#limitText').textContent='Не удалось загрузить профиль';}
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
document.querySelector('#plansButton').onclick=async()=>{
  try{const plans=await api('/plans');showModal(`<h2>Тарифы</h2>${plans.map(p=>`<div class="plan-card"><b>${p.title}</b><span style="float:right">${p.price_stars?`${p.price_stars} ⭐`:'Бесплатно'}</span><p class="muted">${p.duration_days?`${p.duration_days} дней`:'Навсегда'}</p><ul>${p.features.map(x=>`<li>${escapeHtml(x)}</li>`).join('')}</ul>${p.code==='FREE'?'':`<button class="action buy" data-plan="${p.code}">Купить за ⭐</button>`}</div>`).join('')}`);
    content.querySelectorAll('.buy').forEach(b=>b.onclick=async()=>{try{const {invoice_url}=await api('/payments/invoice',{method:'POST',body:JSON.stringify({plan_code:b.dataset.plan})});tg?.openInvoice(invoice_url, status=>{if(status==='paid'){modal.classList.add('hidden');loadProfile();}});if(!tg)window.open(invoice_url,'_blank');}catch(e){alert(e.message)}});
  }catch(e){showModal(`<h2>Тарифы</h2><p>${escapeHtml(e.message)}</p>`)}
};
const profile=async()=>{try{const me=await api('/me');showModal(`<h2>Профиль</h2><div class="profile-row"><span>Игрок</span><b>${escapeHtml(me.first_name||'Arcade')}</b></div><div class="profile-row"><span>Telegram ID</span><b>${me.telegram_id}</b></div><div class="profile-row"><span>Тариф</span><b>${me.plan_title}</b></div><div class="profile-row"><span>Действует до</span><b>${me.expires_at?new Date(me.expires_at).toLocaleDateString():'—'}</b></div>${me.is_admin?'<button id="openAdmin" class="action" style="width:100%;margin-top:16px">Админ-панель</button>':''}<h3>Рекорды</h3>${Object.entries(me.records).map(([k,v])=>`<div class="profile-row"><span>${k}</span><b>${v}</b></div>`).join('')||'<p class="muted">Пока нет рекордов</p>'}`);document.querySelector('#openAdmin')?.addEventListener('click',()=>{window.location.href='/admin';});}catch{showModal('<h2>Профиль</h2><p class="muted">Открой приложение через Telegram, чтобы войти в профиль.</p>')}};
document.querySelector('#profileButton').onclick=profile;document.querySelector('#navProfile').onclick=profile;
loadProfile();
