# Дашборд «Проекты / Юрлица → Оплаты → Этапы → Статусы актов»

Full‑stack прототип дашборда: чтение предзаполненных сид‑данных, единственная операция
записи — отметки по акту (отправлен / подписан). Статус акта **вычисляется на чтении**
(не хранится), UI на русском, валюта ₽, формат `ru-RU`.

## Стек

- **Next.js 16** (App Router, TypeScript, React 19) — UI + REST (Route Handlers)
- **Prisma 7** (driver‑adapter / queryCompiler) + **PostgreSQL** через **`@prisma/adapter-pg`**
  для любого `postgres://` / `postgresql://` URL (локальный `prisma dev`, Neon **pooled**, Supabase).
  `prisma+postgres://` не поддерживается — нужен стандартный URL (см. [`lib/prisma.ts`](lib/prisma.ts)).
- **Tailwind v4** + **shadcn/ui** (Radix) — компоненты UI
- **TanStack Table v8** — таблица оплат (сортировка)
- **TanStack Query v5** — фетч + оптимистичные мутации с откатом
- **Zod 4** — валидация query/body
- **Vitest** — юнит‑тесты доменной логики

## Требования

- Node.js 20+ (проверено на 24), npm
- Зависимости устанавливаются с `legacy-peer-deps=true` (см. [`.npmrc`](.npmrc)) — нужно для shadcn под React 19.

## Быстрый старт (локально)

> ⚠️ **Важно:** локальная БД — это отдельный процесс `npx prisma dev`. Его нужно запустить
> **до** `prisma db push` / `db seed` / `npm run dev`. Если приложение отвечает `500` с
> `EACCES` — почти всегда сервер БД не запущен (`npx prisma dev ls` покажет `not_running`).

```bash
# 1. зависимости
npm install

# 2. поднять локальный Postgres (держите этот терминал открытым, либо `npx prisma dev` без -d)
npx prisma dev

# 3. в другом терминале: применить схему и наполнить данными
npm run db:push      # prisma db push (без shadow DB — см. «Заметки»)
npm run db:seed      # детерминированный сид, покрывает все 4 статуса

# 4. запустить приложение
npm run dev          # http://localhost:3000
```

Если порт локального сервера БД изменился, посмотрите актуальный TCP‑URL в
`npx prisma dev ls` и обновите `DATABASE_URL`/`DIRECT_URL` в `.env` (см. [`.env.example`](.env.example)).

## Скрипты

| Скрипт | Действие |
|---|---|
| `npm run dev` | Next.js dev (Turbopack) |
| `npm run build` | `prisma generate && next build` |
| `npm run test` | Vitest (доменная логика статусов) |
| `npm run db:push` | Синхронизировать схему с БД |
| `npm run db:seed` | Перезалить сид‑данные |
| `npm run db:studio` | Prisma Studio |
| `npm run db:reset` | `db push --force-reset` + сид |

## Логика статуса акта

`ATTENTION_DAYS = 10` (см. [`lib/acts.ts`](lib/acts.ts)). Приоритет — у `NEEDS_ATTENTION`:

```
needsAttention = (!isSent && прошло > 10 дней с оплаты) || projectId == null || stageId == null
NEEDS_ATTENTION  → «Требует внимания»  (красный)
иначе CLOSED      → «Закрыт»            (зелёный)   если подписан
иначе AWAITING    → «Ожидает подписи»   (янтарный)  если отправлен
иначе NOT_SENT    → «Не отправлен»      (серый)
```

Сид вычисляет даты **относительно текущего дня**, поэтому корзины статусов остаются
валидными при любом запуске (см. [`prisma/seed.ts`](prisma/seed.ts)).

## REST API

| Метод | Endpoint | Назначение |
|---|---|---|
| GET | `/api/summary` | KPI‑сводка (с фильтрами) |
| GET | `/api/payments` | Оплаты + вычисленный статус акта |
| GET | `/api/projects` | Проекты с агрегатами + статус документооборота |
| GET | `/api/projects/[id]` | Проект: этапы + оплаты |
| GET | `/api/options` | Списки для фильтров (юрлица, проекты) |
| PATCH | `/api/acts/[id]` | Отметки `{ isSent?, isSigned? }` — **единственная запись** |

Общие фильтры (query): `projectId, clientId, serviceType, actStatus, dateFrom, dateTo, q`.
`actStatus` фильтруется в памяти после вычисления (объём сид‑данных мал).

## Деплой (Vercel)

> ⚠️ Прод‑БД **обязательно облачная**. Локальный `npx prisma dev` живёт только на вашей машине —
> серверы Vercel до `localhost` не достучатся. И Vercel при сборке **не создаёт таблицы и не сидит**
> (только `prisma generate`) — схему и данные нужно залить вручную **один раз**.

1. `git init`, коммит, репозиторий на GitHub, push.
2. **Создать облачную Postgres** — рекомендуется **Neon** (free). Взять **pooled** URL
   (`...-pooler...neon.tech`) и **direct** URL. Подойдёт и Supabase / любой `postgres://`.
3. На Vercel импортировать репозиторий, в **Settings → Environment Variables** (Production):
   `DATABASE_URL` = **pooled**, `DIRECT_URL` = **direct**. Передеплоить (сборка сама запускает
   `prisma generate` через `postinstall` + `build`).
4. **Залить схему и сид в облачную БД один раз — с локальной машины.** Временно пропишите в `.env`
   Neon **direct** URL и выполните:
   ```bash
   npx prisma db push     # создаёт таблицы
   npx prisma db seed     # заливает 30 демо‑оплат
   ```
   Затем верните `.env` к локальным значениям. (Сид подключается к Neon по TCP через `adapter-pg`.)
   PowerShell‑альтернатива без правки `.env`:
   `$env:DATABASE_URL="postgresql://...direct...neon.tech/...?sslmode=require"; npx prisma db push; npx prisma db seed`
5. Открыть `https://<деплой>/api/summary` — должно быть `paymentsCount: 30` и ненулевые суммы.

## Заметки

- **Миграции локально.** Встроенный сервер `prisma dev` не поддерживает shadow‑DB, поэтому
  `prisma migrate dev` падает с `P1017`. Используем `prisma db push` (для прототипа это
  достаточно; на Neon можно перейти на полноценные миграции).
- **Сериализация.** `Decimal` отдаётся строкой (точность денег), `Date` — ISO; клиент
  парсит число только для форматирования/сортировки (см. [`lib/serialize.ts`](lib/serialize.ts)).
- **Отложено** (структура заложена): импорт PDF‑выписок (`Payment.source`,
  `statementDate`), интеграции CRM/бухгалтерии, авторизация, ручное добавление, экспорт.
