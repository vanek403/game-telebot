const initData = window.Telegram?.WebApp?.initData || '';
window.Telegram?.WebApp?.ready();
window.Telegram?.WebApp?.expand();

const api = async (path, options = {}) => {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', 'X-Telegram-Init-Data': initData, ...options.headers },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || 'Не удалось выполнить запрос');
  return data;
};
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));
const errorBox = document.querySelector('#error');
const setError = message => { errorBox.textContent = message || ''; };

function renderStats(stats) {
  const items = [
    ['Игроки', stats.users, '👥', 'stat-purple'],
    ['Платежи', stats.payments, '🧾', 'stat-blue'],
    ['Выручка', `${stats.stars} ⭐`, '✦', 'stat-gold'],
    ['Сыграно игр', stats.games_played, '🎯', 'stat-pink'],
  ];
  document.querySelector('#stats').innerHTML = items.map(([label, value, icon, color]) => `
    <article class="admin-stat ${color}"><span class="admin-stat-icon">${icon}</span>
      <span class="admin-stat-label">${label}</span><strong>${value}</strong></article>`).join('');
}

function userCard(user) {
  const label = user.username ? `@${user.username}` : `Игрок ${user.telegram_id}`;
  const expires = user.expires_at ? new Date(user.expires_at).toLocaleDateString('ru-RU') : 'без срока';
  const limits = Object.entries(user.limits || {}).map(([key, value]) => `${key}: ${value}`).join(' · ') || 'Стандартные';
  return `<article class="admin-user-card" data-user="${user.telegram_id}">
    <div class="admin-user-top"><div class="admin-user-avatar">${esc(label.slice(1, 2).toUpperCase() || 'И')}</div>
      <div class="admin-user-identity"><strong>${esc(label)}</strong><span>ID ${user.telegram_id}</span></div>
      <span class="plan-pill plan-${esc(user.plan).toLowerCase()}">${esc(user.plan)}</span></div>
    <div class="admin-user-meta"><span>Подписка</span><b>до ${esc(expires)}</b></div>
    <div class="admin-user-meta"><span>Лимиты</span><b>${esc(limits)}</b></div>
    <details class="admin-edit"><summary>Изменить доступ и лимиты</summary>
      <div class="admin-edit-block"><label>Тариф<select class="input plan"><option>FREE</option><option>PRO</option><option>PREMIUM</option></select></label>
        <label>Срок в днях<input class="input days" type="number" min="0" placeholder="По тарифу"></label>
        <button class="action grant" type="button">Сохранить тариф</button></div>
      <div class="admin-edit-block"><label>Название лимита<input class="input key" placeholder="daily_games"></label>
        <label>Значение<input class="input value" placeholder="Например, 50"></label>
        <button class="secondary limit" type="button">Сохранить лимит</button></div>
    </details>
  </article>`;
}

function renderUsers(users) {
  document.querySelector('#userCount').textContent = users.length ? `${users.length} в списке` : '';
  const root = document.querySelector('#users');
  root.innerHTML = users.map(userCard).join('') || '<div class="admin-empty">Пользователи не найдены</div>';
  root.querySelectorAll('.admin-user-card').forEach(card => {
    const userId = card.dataset.user;
    card.querySelector('.plan').value = card.querySelector('.plan-pill').textContent;
    card.querySelector('.grant').onclick = async event => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        const days = card.querySelector('.days').value;
        await api(`/admin/users/${userId}/plan`, { method: 'PUT', body: JSON.stringify({
          plan_code: card.querySelector('.plan').value,
          duration_days: days === '' ? null : Number(days),
        }) });
        setError('Тариф обновлён');
        await load();
      } catch (error) { setError(error.message); button.disabled = false; }
    };
    card.querySelector('.limit').onclick = async event => {
      const button = event.currentTarget;
      const key = card.querySelector('.key').value.trim();
      const value = card.querySelector('.value').value.trim();
      if (!key || !value) { setError('Заполни название лимита и значение'); return; }
      button.disabled = true;
      try {
        await api(`/admin/users/${userId}/limits`, { method: 'PUT', body: JSON.stringify({ key, value }) });
        setError('Лимит обновлён');
        await load();
      } catch (error) { setError(error.message); button.disabled = false; }
    };
  });
}

function renderPayments(payments) {
  const root = document.querySelector('#payments');
  root.innerHTML = payments.map(payment => `<article class="admin-payment">
    <span class="payment-icon">✦</span><div class="payment-info"><strong>${esc(payment.plan)}</strong>
      <span>ID ${payment.telegram_id} · ${payment.created_at ? new Date(payment.created_at).toLocaleDateString('ru-RU') : 'дата не указана'}</span></div>
    <b>${payment.stars} ⭐</b></article>`).join('') || '<div class="admin-empty">Платежей пока нет</div>';
}

async function load() {
  try {
    const [stats, users, payments] = await Promise.all([
      api('/admin/overview'), api('/admin/users'), api('/admin/payments'),
    ]);
    renderStats(stats);
    renderUsers(users);
    renderPayments(payments);
    if (errorBox.textContent.includes('Telegram ID')) setError('');
  } catch (error) {
    setError(error.message.includes('403') || error.message.includes('Forbidden')
      ? 'Нет доступа. Открой панель из аккаунта администратора в Telegram.'
      : error.message);
    document.querySelector('#stats').innerHTML = '<div class="admin-empty">Не удалось загрузить статистику</div>';
    document.querySelector('#users').innerHTML = '<div class="admin-empty">Проверь подключение Telegram</div>';
  }
}

document.querySelector('#searchForm').addEventListener('submit', async event => {
  event.preventDefault();
  try { renderUsers(await api(`/admin/users?q=${encodeURIComponent(document.querySelector('#search').value.trim())}`)); setError(''); }
  catch (error) { setError(error.message); }
});
load();
