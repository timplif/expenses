/* ===== Конфигурация ===== */
// Данные лежат в Supabase, доступны через наш прокси /api (см. api/expenses.js, api/auth.js)
const SUPABASE_KEY = "sb_publishable_0qu9Lf_DChJYBMTeL8cEmA_LVzY4UxW";

const CATEGORIES = [
  { name: "Продукты",  emoji: "🛒" },
  { name: "Кафе и еда", emoji: "🍔" },
  { name: "Транспорт", emoji: "🚕" },
  { name: "Дом",       emoji: "🏠" },
  { name: "Здоровье",  emoji: "💊" },
  { name: "Развлечения", emoji: "🎬" },
  { name: "Алкоголь",  emoji: "🍷" },
  { name: "Одежда",    emoji: "👕" },
  { name: "Подарки",   emoji: "🎁" },
  { name: "Прочее",    emoji: "✨" },
];
const CAT_EMOJI = Object.fromEntries(CATEGORIES.map(c => [c.name, c.emoji]));
const CAT_COLORS = [
  "#4ade80", "#fb923c", "#60a5fa", "#f472b6", "#ef4444",
  "#818cf8", "#9333ea", "#22d3ee", "#fbbf24", "#e879f9",
];
const CAT_COLOR = Object.fromEntries(CATEGORIES.map((c, i) => [c.name, CAT_COLORS[i]]));

const MONTHS = ["январь","февраль","март","апрель","май","июнь","июль","август","сентябрь","октябрь","ноябрь","декабрь"];
const MONTHS_GEN = ["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];

/* ===== Аккаунты ===== */
// Сессия живёт в localStorage: {access_token, refresh_token, user_id, expires_at}
const SKEY = "expenses_session";
let session = null;
try { session = JSON.parse(localStorage.getItem(SKEY)); } catch {}

const authReq = (op, body) =>
  fetch("/api/auth", {
    method: "POST",
    cache: "no-store",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ op, ...body }),
  });

function setSession(j) {
  session = {
    access_token: j.access_token,
    refresh_token: j.refresh_token,
    user_id: j.user?.id,
    expires_at: Date.now() + (j.expires_in || 3600) * 1000 - 60000, // обновляем за минуту до конца
  };
  localStorage.setItem(SKEY, JSON.stringify(session));
}

function logout() {
  localStorage.removeItem(SKEY);
  location.reload();
}

async function refreshSession() {
  try {
    const r = await authReq("refresh", { refresh_token: session.refresh_token });
    if (!r.ok) throw 0;
    setSession(await r.json());
  } catch {
    logout(); // refresh-токен истёк — просим войти заново
  }
}

/* ===== Состояние ===== */
let viewMonth = new Date(); viewMonth.setDate(1);
let editingId = null;
let selectedCategory = null;
let openCat = null; // открытая категория (экран истории)
let cache = []; // все расходы, загруженные в последний раз

const api = async (path, opts = {}, retried = false) => {
  if (!session) throw new Error("Не выполнен вход");
  if (Date.now() >= session.expires_at) await refreshSession();
  if (!session) throw new Error("Не выполнен вход");
  const r = await fetch("/api/" + path, {
    ...opts,
    cache: "no-store", // standalone-PWA: iOS может отдавать закэшированные GET-ответы
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: "Bearer " + session.access_token,
      "Content-Type": "application/json",
      ...opts.headers,
    },
  });
  // JWT истёк — обновляем сессию и пробуем ещё раз (только один раз)
  if (r.status === 401 && !retried) {
    await refreshSession();
    return api(path, opts, true);
  }
  return r;
};

const fmt = n => n.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₽";
const $ = id => document.getElementById(id);
const iso = d =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const animate = (el, name, ms = 250) => {
  el.style.animation = "none";
  void el.offsetWidth; // перезапуск CSS-анимации
  el.style.animation = `${name} ${ms}ms ease`;
};

/* ===== Загрузка данных ===== */
// Снимок последних загруженных данных в localStorage — мгновенный старт без ожидания сети
const CKKEY = "expenses_cache";

function persistCache() {
  try { localStorage.setItem(CKKEY, JSON.stringify(cache)); } catch {}
}

function loadSnapshot() {
  try { return JSON.parse(localStorage.getItem(CKKEY)) || []; } catch { return []; }
}

async function loadAll() {
  const r = await api("expenses?select=*&order=spent_at.desc,id.desc&limit=500");
  if (!r.ok) throw new Error(await r.text());
  cache = await r.json();
  persistCache();
}

// save() возвращает сохранённую строку (Prefer return=representation) — для оптимистичного UI
async function save(expense) {
  const r = await api("expenses" + (expense.id ? "?id=eq." + expense.id : ""), {
    method: expense.id ? "PATCH" : "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({ amount: expense.amount, category: expense.category, note: expense.note, spent_at: expense.spent_at }),
  });
  if (!r.ok) throw new Error(await r.text());
  return (await r.json())[0];
}

async function remove(id) {
  const r = await api("expenses?id=eq." + id, { method: "DELETE" });
  if (!r.ok) throw new Error(await r.text());
}

/* ===== Отрисовка ===== */
function monthExpenses() {
  const y = viewMonth.getFullYear(), m = viewMonth.getMonth();
  return cache.filter(e => {
    const [yy, mm] = e.spent_at.split("-");
    return +yy === y && +mm - 1 === m;
  });
}

function render() {
  const list = monthExpenses();
  const total = list.reduce((s, e) => s + +e.amount, 0);

  // Шапка
  $("month-name").textContent = MONTHS[viewMonth.getMonth()] + " " + viewMonth.getFullYear();
  $("month-total").textContent = fmt(total);

  if (openCat) {
    // Экран истории категории
    $("donut-wrap").classList.add("hidden");
    $("cats").classList.add("hidden");
    $("cat-header").classList.remove("hidden");
    $("cat-title").textContent = (CAT_EMOJI[openCat] || "✨") + " " + openCat;
    $("logout").classList.add("hidden");
    renderList(list.filter(e => e.category === openCat), true);
    animate($("list"), "slideLeft", 220);
    animate($("cat-header"), "slideLeft", 220);
  } else {
    $("cat-header").classList.add("hidden");
    $("donut-wrap").classList.remove("hidden");
    $("cats").classList.remove("hidden");
    $("logout").classList.remove("hidden");
    renderDonut(list, total);
    renderList([], false);
  }
}

function renderList(list, showEmpty) {
  // Список по дням
  const byDay = new Map();
  for (const e of list) {
    if (!byDay.has(e.spent_at)) byDay.set(e.spent_at, []);
    byDay.get(e.spent_at).push(e);
  }
  const today = iso(new Date());
  const yest = iso(new Date(Date.now() - 864e5));
  const dayName = d => (d === today ? "Сегодня" : d === yest ? "Вчера" :
    +d.split("-")[2] + " " + MONTHS_GEN[+d.split("-")[1] - 1]);

  const listEl = $("list");
  if (!list.length) {
    listEl.innerHTML = showEmpty
      ? `<div class="empty"><span class="big">🪙</span>Нет расходов по этой категории.</div>`
      : "";
  } else {
    listEl.innerHTML = "";
    let i = 0;
    for (const [day, items] of byDay) {
      const daySum = items.reduce((s, e) => s + +e.amount, 0);
      const group = document.createElement("div");
      group.className = "day-group";
      group.innerHTML = `<div class="day-label"><span>${dayName(day)}</span><span>${fmt(daySum)}</span></div>
        <div class="day-items"></div>`;
      const box = group.querySelector(".day-items");
      for (const e of items) {
        const row = document.createElement("div");
        row.className = "expense";
        row.style.animationDelay = (i++ * 25) + "ms";
        row.innerHTML = `<div class="expense-icon">${CAT_EMOJI[e.category] || "✨"}</div>
          <div class="expense-main">
            <div class="expense-cat">${esc(e.category)}</div>
            ${e.note ? `<div class="expense-note">${esc(e.note)}</div>` : ""}
          </div>
          <div class="expense-amount">${fmt(+e.amount)}</div>`;
        row.onclick = () => openSheet(e);
        box.appendChild(row);
      }
      listEl.appendChild(group);
    }
  }
}

function renderDonut(list, total) {
  const wrap = $("donut-wrap");
  const catsEl = $("cats");

  if (!list.length) {
    wrap.innerHTML = `<div class="empty"><span class="big">🪙</span>Нет расходов за этот месяц.<br>Нажмите «+», чтобы добавить.</div>`;
    catsEl.innerHTML = "";
    return;
  }

  const byCat = new Map();
  for (const e of list) byCat.set(e.category, (byCat.get(e.category) || 0) + +e.amount);
  const cats = [...byCat.entries()].sort((a, b) => b[1] - a[1]);

  // Кольцо как SVG-дуги — чёткие края и ровные зазоры
  const R = 100, C = 2 * Math.PI * R;
  const gapPx = cats.length > 1 ? 4 : 0;
  let off = 0;
  const arcs = cats.map(([cat, sum]) => {
    const len = sum / total * C;
    const dash = Math.max(len - gapPx, 1);
    const arc = `<circle cx="130" cy="130" r="${R}" fill="none"
      stroke="${CAT_COLOR[cat] || "#f003fc"}" stroke-width="34"
      stroke-dasharray="${dash} ${C - dash}" stroke-dashoffset="${-(off + gapPx / 2)}"/>`;
    off += len;
    return arc;
  }).join("");
  const t = fmt(total);
  const fontSize = total >= 1000000 ? 20 : total >= 100000 ? 24 : 28;
  wrap.innerHTML = `
    <div class="donut">
      <svg viewBox="0 0 260 260"><g transform="rotate(-90 130 130)">${arcs}</g></svg>
      <div class="donut-center"><div class="donut-total" style="font-size:${fontSize}px">${t}</div></div>
    </div>`;

  // Строки категорий (каскадное появление)
  catsEl.innerHTML = `<div class="cat-card">` + cats.map(([cat, sum], i) => `
    <div class="cat-row" data-cat="${esc(cat)}" style="animation-delay:${i * 30}ms">
      <span class="cat-dot" style="background:${CAT_COLOR[cat] || "#f003fc"}"></span>
      <span class="cat-name">${CAT_EMOJI[cat] || "✨"} ${esc(cat)}</span>
      <span class="cat-pct">${Math.round(sum / total * 100)}%</span>
      <span class="cat-sum">${fmt(sum)}</span>
    </div>`).join("") + `</div>`;

  catsEl.querySelectorAll(".cat-row").forEach(row => {
    row.onclick = () => { openCat = row.dataset.cat; render(); };
  });
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* ===== Форма ===== */
function openSheet(expense) {
  editingId = expense ? expense.id : null;
  $("sheet-title").textContent = expense ? "Изменить расход" : "Новый расход";
  $("f-amount").value = expense ? String(+expense.amount) : "";
  $("f-note").value = expense?.note || "";
  $("f-date").value = expense?.spent_at || iso(new Date());
  selectedCategory = expense?.category || null;
  $("btn-delete").classList.toggle("hidden", !expense);
  renderChips();
  markQuickDate();
  $("sheet-backdrop").classList.remove("hidden");
  $("sheet").classList.remove("hidden");
  if (!expense) $("f-amount").focus();
}

function closeSheet() {
  const sheet = $("sheet"), backdrop = $("sheet-backdrop");
  editingId = null;
  sheet.classList.add("closing");
  backdrop.classList.add("closing");
  setTimeout(() => {
    sheet.classList.add("hidden");
    backdrop.classList.add("hidden");
    sheet.classList.remove("closing");
    backdrop.classList.remove("closing");
  }, 200);
}

function renderChips() {
  const box = $("f-categories");
  box.innerHTML = "";
  for (const c of CATEGORIES) {
    const b = document.createElement("button");
    b.className = "chip" + (selectedCategory === c.name ? " selected" : "");
    b.textContent = c.emoji + " " + c.name;
    b.onclick = () => { selectedCategory = c.name; renderChips(); };
    box.appendChild(b);
  }
}

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.add("hidden"), 2500);
}

/* ===== События ===== */
// Быстрый выбор даты
$("quick-dates").querySelectorAll("button").forEach(b => {
  b.onclick = () => {
    const d = new Date(Date.now() - +b.dataset.days * 864e5);
    $("f-date").value = iso(d);
    markQuickDate();
  };
});

function markQuickDate() {
  const val = $("f-date").value;
  $("quick-dates").querySelectorAll("button").forEach(b => {
    b.classList.toggle("active", val === iso(new Date(Date.now() - +b.dataset.days * 864e5)));
  });
}

function switchMonth(dir) {
  viewMonth.setMonth(viewMonth.getMonth() + dir);
  render();
  animate($("page"), dir > 0 ? "slideLeft" : "slideRight", 220);
}

$("prev-month").onclick = () => switchMonth(-1);
$("next-month").onclick = () => switchMonth(1);
$("back-btn").onclick = () => { openCat = null; render(); };
$("fab").onclick = () => openSheet(null);
$("btn-cancel").onclick = closeSheet;
$("sheet-backdrop").onclick = closeSheet;
$("logout").onclick = logout;

// Оптимистичное сохранение: расход появляется сразу, сеть догоняет в фоне
$("btn-save").onclick = async () => {
  const amount = parseFloat($("f-amount").value.replace(",", ".").replace(/\s/g, ""));
  if (!amount || amount <= 0) { toast("Введите сумму"); return; }
  if (!selectedCategory) { toast("Выберите категорию"); return; }
  const exp = { id: editingId, amount, category: selectedCategory, note: $("f-note").value.trim() || null, spent_at: $("f-date").value };
  const wasEditing = editingId;
  closeSheet();

  if (wasEditing) {
    const i = cache.findIndex(e => e.id === wasEditing);
    const old = cache[i];
    cache[i] = { ...old, ...exp };
    render();
    try {
      const saved = await save(exp);
      cache[i] = { ...cache[i], ...saved };
      persistCache();
      render();
      toast("Изменено");
    } catch (e) {
      cache[i] = old;
      render();
      toast("Ошибка сохранения");
      console.error(e);
    }
  } else {
    const temp = { ...exp, id: "tmp" + Date.now() };
    cache.push(temp);
    render();
    try {
      const saved = await save({ amount: exp.amount, category: exp.category, note: exp.note, spent_at: exp.spent_at });
      Object.assign(temp, saved);
      persistCache();
      render();
      toast("Добавлено");
    } catch (e) {
      cache = cache.filter(x => x !== temp);
      render();
      toast("Ошибка сохранения");
      console.error(e);
    }
  }
};

// Оптимистичное удаление
$("btn-delete").onclick = async () => {
  const id = editingId;
  const backup = cache;
  cache = cache.filter(e => e.id !== id);
  closeSheet();
  render();
  toast("Удалено");
  try {
    await remove(id);
    persistCache();
  } catch (e) {
    cache = backup;
    render();
    toast("Ошибка удаления");
    console.error(e);
  }
};

/* ===== Экран входа ===== */
let authMode = "login";

function syncAuthUI() {
  $("a-go").textContent = authMode === "login" ? "Войти" : "Создать аккаунт";
  $("a-mode").textContent = authMode === "login" ? "Создать аккаунт" : "У меня есть аккаунт";
  $("a-pass").setAttribute("autocomplete", authMode === "login" ? "current-password" : "new-password");
}

function showAuthError(msg) {
  const el = $("auth-error");
  el.textContent = msg;
  el.classList.remove("hidden");
}

async function enterApp() {
  $("auth").classList.add("hidden");
  // Мгновенный старт: сначала последний известный снимок данных, сеть догоняет фоном
  cache = loadSnapshot();
  if (cache.length) render();
  try {
    await loadAll();
    render();
  } catch (e) {
    console.error(e);
    if (!cache.length) toast("Нет связи с базой");
  }
}

$("a-mode").onclick = () => {
  authMode = authMode === "login" ? "register" : "login";
  $("auth-error").classList.add("hidden");
  syncAuthUI();
};

$("a-go").onclick = async () => {
  const login = $("a-email").value.trim(), pass = $("a-pass").value;
  if (!login || !pass) return showAuthError("Введите логин и пароль");
  if (login.includes("@") === false && login.length < 3) return showAuthError("Логин — минимум 3 символа");
  if (pass.length < 6) return showAuthError("Пароль — минимум 6 символов");
  // Supabase ждёт email: логин превращаем в фиктивный "логин@expenses-app.dev"; явный email тоже принимаем
  const email = login.includes("@") ? login : login.toLowerCase() + "@expenses-app.dev";
  const btn = $("a-go");
  btn.disabled = true;
  const label = btn.textContent;
  btn.textContent = "Секунду…";
  try {
    if (authMode === "login") {
      const r = await authReq("login", { email, password: pass });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error_description || "Неверная почта или пароль");
      setSession(j);
      await enterApp();
    } else {
      const r = await authReq("signup", { email, password: pass });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.msg || j.error_description || "Ошибка регистрации");
      if (j.access_token) {
        setSession(j);
        await enterApp();
      } else {
        authMode = "login";
        syncAuthUI();
        showAuthError("Подтвердите аккаунт по ссылке из письма (если указывали email), затем войдите");
      }
    }
  } catch (e) {
    showAuthError(e.message || "Ошибка соединения");
  }
  btn.disabled = false;
  btn.textContent = label;
};

/* ===== Старт ===== */
(async () => {
  if (!session) {
    $("auth").classList.remove("hidden");
    syncAuthUI();
    return;
  }
  await enterApp();
})();

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
