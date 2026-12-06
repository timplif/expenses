# 💸 Расходы

Личное PWA-приложение для учёта расходов. Ставится на iPhone с экрана «Домой» и работает как обычное приложение — без App Store, аккаунтов и регистрации.

## ✨ Возможности

- **Кольцо по категориям** — наглядно видно, куда уходят деньги за месяц
- **Навигация по месяцам** — ‹ / ›, итог месяца крупным шрифтом
- **История по категории** — тап по строке категории открывает все траты этой категории
- **Быстрое добавление** — сумма, категория, заметка, кнопки «Сегодня / Вчера / Позавчера»
- **Редактирование и удаление** любой записи
- **Тёмная тема** в стиле iOS, работает офлайн (service worker), данные в облаке

## 🛠 Стек

Без сборки и фреймворков — чистые HTML/CSS/JS:

| Часть | Технология |
|---|---|
| Клиент | Vanilla JS + CSS, manifest + service worker (PWA) |
| Прокси | Vercel Serverless Function (`/api/expenses`) |
| База | Supabase (PostgreSQL + REST) |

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

2. **Прокси** (`api/expenses.js`): впишите свой `SUPABASE_URL`.
3. **Клиент** (`app.js`): впишите свой publishable-ключ Supabase.
4. **Деплой**: `vercel deploy --prod` из папки проекта.
5. **iPhone**: откройте ссылку в Safari → «Поделиться» → «На экран "Домой"».

## 📄 Лицензия

Для личного использования.
