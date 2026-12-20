<p align="center"><img src="extension/icons/128.png" width="84" alt=""></p>
<h1 align="center">Ember</h1>
<p align="center">Чат Twitch и Kick для Chromium, Zen и Firefox</p>
<p align="center"><a href="https://github.com/0xDive/ember-chat/actions/workflows/ci.yml"><img src="https://github.com/0xDive/ember-chat/actions/workflows/ci.yml/badge.svg" alt="CI"></a> · <a href="https://github.com/0xDive/ember-chat/releases">Релизы</a> · <a href="docs/release.md">Сборка и подпись</a> · <a href="CHANGELOG.md">История версий</a></p>

Ember позволяет настроить ширину чата, плавность прокрутки, подсветку упоминаний и действия модератора. Настройки доступны на русском и английском языках.

![Настройки чата в Zen](docs/settings.png)

## Возможности

- Смайлики 7TV, BetterTTV и FrankerFaceZ, оформление имён и значки.
- Карточки зрителей, фильтры сообщений и быстрые действия модерации на Twitch.
- Параметры плеера, подсветка Ambilight и поддержка Kick по выбору.
- Экспорт и импорт настроек в разделе **Основное**.

## Установка

### Chromium, Chrome, Edge и Brave

1. Распакуйте `ember-X.Y.Z-chromium.zip` в постоянную папку. При локальной сборке готовая папка находится в `dist/chromium`.
2. Откройте `chrome://extensions` или `edge://extensions` и включите **Режим разработчика**.
3. Нажмите **Загрузить распакованное расширение** и выберите папку с файлом manifest.json. Обновите открытые вкладки Twitch.

Для обновления замените файлы в той же папке и нажмите кнопку перезагрузки на карточке Ember. Сборку можно скачать из раздела Artifacts успешного [запуска CI](https://github.com/0xDive/ember-chat/actions/workflows/ci.yml). Внутри архива GitHub лежат ZIP расширения и контрольная сумма.

### Firefox и Zen

Для постоянной установки скачайте подписанный файл `ember-X.Y.Z.xpi` из [релизов](https://github.com/0xDive/ember-chat/releases). В менеджере дополнений откройте меню с шестерёнкой и выберите **Установить дополнение из файла**. До первой подписи доступна временная установка.

Для временной установки откройте `about:debugging#/runtime/this-firefox`, нажмите **Загрузить временное дополнение** и выберите [manifest.json](extension/manifest.json) из локальной копии. Оно действует до перезапуска браузера. Отключите другие сборки, которые одновременно меняют чат.

## Разработка

Используйте Node.js 24 LTS от 24.15 и npm. Команды выполняются из корня проекта.

```sh
npm ci --ignore-scripts
npm run check
npm run build
```

Команда `npm run build` собирает оба варианта. Для одной платформы используйте `npm run build:chromium` или `npm run build:firefox`. Сборщик сверяет содержимое пакетов с файлами соответствующей платформы и сохраняет контрольные суммы SHA-256 в `dist/`.

Команда `npm start` открывает временный профиль Firefox. Для проверки Chromium после сборки выполните `npx playwright install --no-shell chromium` и `npm run test:chromium`. Тест использует отдельный временный профиль. Можно указать путь к установленному Chromium через переменную окружения `CHROMIUM_PATH`.

## Данные и разрешения

Настройки сохраняются в профиле браузера. Для работы чата расширение обращается к Twitch и внешним сервисам смайликов и значков. При использовании истории сообщений запросы могут уходить на внешние серверы логов. Доступ к Kick и roles.tv выдаётся отдельно. При включении поиска ролей сервис получает Twitch ID профиля и видит IP-адрес запроса.

Разрешения и политика соединений перечислены в [манифесте](extension/manifest.json). [Список адресов в тестах](tests/hosts.json) проверяет статические URL в коде и включает тестовые адреса.

## Компоненты

[Inter](extension/fonts/Inter-LICENSE.txt) · [emoji-data](extension/emoji-data-LICENSE.txt)
