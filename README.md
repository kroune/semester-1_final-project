# Рядом

Учебный сервис экологических акций: каталог, поиск, бронирование 1–5 мест и отмена. Node.js хранит данные в JSON.

[ТЗ](docs/ТЗ.md) · [Проверки](docs/Проверки.md)

![Каталог](pages/screenshots/catalog.png)
![Заявка](pages/screenshots/booking.png)

## Запуск

Нужны Node.js 22.22.2 и npm 10+.

```bash
nvm install && nvm use
npm ci
npm run dev
```

Vite: `http://127.0.0.1:5173`, API: `http://127.0.0.1:3000`.

```bash
npm run build
npm start        # готовое приложение на :3000
npm run preview  # dist и API на :4173
npm test
npm run check    # типы, lint, формат, тесты, build
```

Для сброса остановите сервер и выполните `npm run seed`.

## Данные

| Переменная | По умолчанию | Назначение |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Адрес сервера |
| `PORT` | `3000` | Порт |
| `DATA_FILE` | `.runtime/data.json` | Рабочие данные |
| `API_ORIGIN` | `http://127.0.0.1:3000` | API для dev/preview |

Значения можно задать в `.env` по примеру `.env.example`.

`data/seed.json` содержит каталог и пустой список заявок. Рабочий файл создаётся из seed один раз. Повреждённый файл не перезаписывается: API возвращает `STORAGE_ERROR`. Запись идёт через временный файл и `rename`.

`localStorage` хранит черновик между запусками браузера, `sessionStorage` — фильтры только в текущей вкладке. Черновик не бронирует места.

## Docker

```bash
docker compose up --build
# http://localhost:3000
docker compose logs -f app
docker compose down
```

Заявки сохраняются в volume `bookings-data` (`/app/data-runtime`). Для другого порта: `PORT=8080 docker compose up --build`.

Сброс данных:

```bash
docker compose stop
docker compose run --rm --no-deps app npm run seed
docker compose start
```

## CI и выпуск

Actions запускает `npm ci` и `npm run check` для PR и `master`. После push образ публикуется в GHCR, а `pages/` — на GitHub Pages.

```bash
docker pull ghcr.io/hse-drip-web-2026-2027/semester-1_final-project:latest
docker run --rm -p 3000:3000 -v ryadom-data:/app/data-runtime \
  ghcr.io/hse-drip-web-2026-2027/semester-1_final-project:latest
```

Страница проекта: `https://hse-drip-web-2026-2027.github.io/semester-1_final-project/`. Теги образа: `latest`, `sha-<commit>` и `vX.Y.Z` для соответствующего Git-тега.

## Код

- `src/domain` — расчёт остатка и проверка формы.
- `src/api` — HTTP и проверка ответов. `request<T>` получает функцию разбора и возвращает `Promise<T>`.
- `item-card` — Custom Element: вход `item`, событие `item-select` с `{ id }`.
- `server` — HTTP API и файлы без фреймворков.
- Поле `quantity`: форма → `FormData` → POST → проверка сервера → JSON → обновлённые каталог и заявки.

JSON хранит вложенные объекты без сторонних библиотек. CSV подошёл бы для плоской таблицы, но требует отдельного экранирования запятых, кавычек и переносов строк.

Ограничения: один Node.js-процесс, последовательные записи, общие заявки без аккаунтов, вымышленные акции без календаря.

Собственная часть: тексты, оформление, клиент, API, тесты и конфигурация. Иконка: [Tree park, SVG Repo](https://www.svgrepo.com/svg/267606/tree-park/), лицензия SVG Repo.
