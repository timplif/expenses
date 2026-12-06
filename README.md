# 💸 Расходы

Личное PWA-приложение для учёта расходов. Ставится на iPhone с экрана «Домой» и работает как обычное приложение — без App Store. Есть вход по логину и паролю: данные видны только вам.

## ✨ Возможности

- **Аккаунты** — вход по логину (без email), пароль, сессия сохраняется; данные изолированы на уровне базы (RLS): каждый пользователь видит только свои записи
- **Кольцо по категориям** — SVG-донат показывает, куда уходят деньги за месяц; итог крупным шрифтом в центре
- **Навигация по месяцам** — стрелки ‹ / ›, у каждого месяца своя статистика
- **История по категории** — тап по строке категории открывает все траты этой категории по дням
- **Быстрое добавление** — сумма, чипы категорий, заметка, кнопки «Сегодня / Вчера / Позавчера»
- **Оптимистичный UI** — расход появляется мгновенно, сеть догоняет в фоне; при ошибке запись откатывается
- **Редактирование и удаление** любой записи (тап по строке в истории категории)
- **Тёмная тема** в стиле iOS, плавные анимации (шторка, каскадные списки, кольцо), работает офлайн (service worker), данные в облаке

## 🛠 Стек

Без сборки и фреймворков — чистые HTML/CSS/JS:

| Часть | Технология |
|---|---|
| Клиент | Vanilla JS + CSS, manifest + service worker (PWA) |
| Прокси | Vercel Serverless Functions: `/api/expenses` → Supabase REST, `/api/auth` → Supabase Auth |
| База и аккаунты | Supabase (PostgreSQL + Auth, RLS) |

Прокси нужен потому, что российские провайдеры блокируют `supabase.co` напрямую, а `vercel.app` доступен: приложение ходит за данными и авторизацией через свой же домен.

Логин хранится как `логин@expenses-app.dev` (фиктивный домен — Supabase внутри требует email; письма туда не ходят, подтверждение почты выключено). Явный email тоже принимается.

## 📁 Структура

```
index.html            — экран: шапка месяца, кольцо, категории, форма добавления, экран входа
app.js                — логика: сессия (localStorage + refresh), CRUD, рендер, анимации
styles.css            — тёмная тема, iOS-стиль, анимации
api/expenses.js       — прокси → Supabase REST (данные)
api/auth.js           — прокси → Supabase Auth (login / signup / refresh, операция в теле)
sw.js                 — service worker: сеть-первая, кэш только для успешных ответов, /api никогда не кэшируется
manifest.webmanifest  — иконка и метаданные PWA
icons/                — иконки (источник — icon-src.html)
```

Обновление версии: при каждом изменении поднимаются `?v=` у скрипта в `index.html`, `CACHE` в `sw.js` и метка в правом нижнем углу экрана.

## 🚀 Запуск своего экземпляра

1. **Supabase**: создайте проект, включите Email-провайдер в Auth и отключите «Confirm email». Затем SQL:

   ```sql
   create table expenses (
     id bigint generated always as identity primary key,
     amount numeric(12,2) not null check (amount > 0),
     category text not null,
     note text,
     spent_at date not null default current_date,
     created_at timestamptz not null default now(),
     user_id uuid default auth.uid()
   );

   grant select, insert, update, delete on expenses to authenticated;
   create policy "own rows" on expenses for all to authenticated
     using (user_id = auth.uid()) with check (user_id = auth.uid());
   revoke all on expenses from anon;
   ```

2. **Прокси** (`api/expenses.js`, `api/auth.js`): впишите свой `SUPABASE_URL`.
3. **Клиент** (`app.js`): впишите свой publishable-ключ Supabase.
4. **Деплой**: `vercel deploy --prod` из папки проекта.
5. **iPhone**: откройте ссылку в Safari → «Поделиться» → «На экран "Домой"» → зарегистрируйтесь («Создать аккаунт»: логин + пароль от 6 символов).

## 📄 Лицензия

Для личного использования.
