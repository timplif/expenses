# 💸 Расходы

Личное PWA-приложение для учёта расходов. Ставится на iPhone с экрана «Домой» и работает как обычное приложение — без App Store, аккаунтов и регистрации.

## ✨ Возможности

- **Аккаунты** — вход по email и паролю, данные видны только вам (RLS на уровне базы)
- **Кольцо по категориям** — наглядно видно, куда уходят деньги за месяц
- **Навигация по месяцам** — ‹ / ›, итог месяца крупным шрифтом
- **История по категории** — тап по строке категории открывает все траты этой категории
- **Быстрое добавление** — сумма, категория, заметка, кнопки «Сегодня / Вчера / Позавчера»
- **Оптимистичный UI** — расход появляется в списке мгновенно, сеть догоняет в фоне
- **Редактирование и удаление** любой записи
- **Тёмная тема** в стиле iOS, плавные анимации, работает офлайн (service worker), данные в облаке

## 🛠 Стек

Без сборки и фреймворков — чистые HTML/CSS/JS:

| Часть | Технология |
|---|---|
| Клиент | Vanilla JS + CSS, manifest + service worker (PWA) |
| Прокси | Vercel Serverless Functions (`/api/expenses`, `/api/auth`) |
| База и аккаунты | Supabase (PostgreSQL + REST + Auth, RLS) |

Прокси нужен потому, что российские провайдеры блокируют `supabase.co` напрямую, а `vercel.app` доступен: приложение ходит за данными через свой же домен.

## 📁 Структура

```
index.html            — один экран: кольцо, категории, форма добавления
app.js                — вся логика: загрузка, рендер, CRUD
styles.css            — тёмная тема, iOS-стиль
api/expenses.js       — serverless-прокси → Supabase REST
sw.js                 — service worker: офлайн-режим, кэш оболочки
manifest.webmanifest  — иконка и метаданные PWA
icons/                — иконки (источник — icon-src.html)
```

## 🚀 Запуск своего экземпляра

1. **Supabase**: создайте проект и выполните SQL:

   ```sql
   create table expenses (
     id bigint generated always as identity primary key,
     amount numeric(12,2) not null check (amount > 0),
     category text not null,
     note text,
     spent_at date not null default current_date,
     created_at timestamptz not null default now()
   );
   ```

2. **Аккаунты**: включите Supabase Auth (Email), отключите «Confirm email» для простоты.
3. **Прокси** (`api/expenses.js`, `api/auth.js`): впишите свой `SUPABASE_URL`.
4. **Клиент** (`app.js`): впишите свой publishable-ключ Supabase.
5. **Деплой**: `vercel deploy --prod` из папки проекта.
6. **iPhone**: откройте ссылку в Safari → «Поделиться» → «На экран "Домой"».

## 📄 Лицензия

Для личного использования.
