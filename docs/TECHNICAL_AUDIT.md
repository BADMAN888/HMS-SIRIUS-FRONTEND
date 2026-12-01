# Технічний аудит HMS Sirius Frontend

Дата: 2026-11-30  
Обсяг: аудит Phase 0 перед змінами коду. Backend переглядався лише як read-only джерело API контрактів.

## Архітектура та базовий стан

- Angular 22 standalone застосунок із маршрутизацією та lazy-loaded сторінками; вихідний код розділений на `core` (auth, guards, interceptors, API services, models), `features` і `shared`.
- У `src/app/core/services` є 25 сервісів; API base URL береться з `src/environments/environment.ts`. Frontend містить близько 162 TypeScript, 34 шаблони та 34 SCSS файли.
- Основні бізнес-області: reservations та reservation details, Hotel Grid, groups, guests, finance, housekeeping, pricing, reports і hotel administration.
- Критичні для бізнесу правила вже реалізовані у feature-компонентах. Подальші зміни мають зберігати ці правила й підтверджувати їх тестами.
- У Angular schematics для компонентів та інших типів увімкнено `skipTests: true`; файлів `*.spec.ts` не знайдено.
- Git working tree був чистим перед Phase 0. Після `npm ci` зміни коду не з’явилися.

## Базові команди

| Команда | Результат |
| --- | --- |
| `npm ci` | Успішно; встановлено 228 пакетів. npm повідомив про 5 advisories: 1 low, 1 moderate, 3 high. Детальний аудит advisories не виконувався на Phase 0. |
| `npm run build` | Неуспішно через перевищення production component-style budget 8 KB у 7 SCSS файлах. Перша спроба також не мала доступу до `fonts.googleapis.com`; повторний запуск із доступом до мережі пройшов компіляцію та показав реальні порушення бюджету. |
| `npm test` | Неуспішно: `Cannot determine project or target for command.` У `angular.json` відсутня конфігурація build/test target. |

### Компонентні стилі, виміряні production build

| Файл | Розмір | Ліміт помилки |
| --- | ---: | ---: |
| `src/app/features/hotel-grid/booking-calculator/booking-calculator.scss` | 10.12 KB | 8 KB |
| `src/app/features/reservation-details/tabs/profiles-tab/profiles-tab.scss` | 11.55 KB | 8 KB |
| `src/app/features/reservation-details/tabs/reservation-tab/reservation-tab.scss` | 15.86 KB | 8 KB |
| `src/app/features/groups/tabs/group-card-tab/group-card-tab.scss` | 9.70 KB | 8 KB |
| `src/app/features/hotel-grid/hotel-grid.scss` | 10.64 KB | 8 KB |
| `src/app/features/reservation-details/tabs/accrual-tab/accrual-tab.scss` | 17.86 KB | 8 KB |
| `src/app/features/groups/tabs/bill-tab/bill-tab.scss` | 9.76 KB | 8 KB |

Build також показав warning budget 4 KB для кількох стилів, включно з main layout (4.04 KB), finance (5.43 KB), reports (5.41 KB) та housekeeping (7.13 KB). Production build має initial bundle 319.87 KB при ліміті 500 KB; initial budget не перевищено.

## Висновки

### A-01 — Production API адресується на localhost

- **Severity:** Critical для deployed production.
- **Файл:** `src/environments/environment.prod.ts:3`.
- **Проблема:** `apiUrl` має значення `http://localhost:8080`, тому браузер користувача звертатиметься до його власної машини замість сервера API. Це також недозволений production fallback за умовами завдання.
- **Підтвердження:** сервіси будують URL від `environment.apiUrl`; наприклад, `src/app/core/services/reservation.service.ts` і `hotel-grid.service.ts`.
- **Рекомендація:** Phase 1 запровадити runtime або build-time API URL без вигаданого production домену, з окремою dev конфігурацією та інструкціями для local/staging/production.

### A-02 — Активний готель не є спільним контекстом застосунку

- **Severity:** High.
- **Файли:** `src/app/shared/main-layout/main-layout.ts`, `src/app/features/reservations/in-house/in-house.ts`, API services під `src/app/core/services`.
- **Проблема:** layout тримає `selectedHotelId` і `selected_hotel_id` локально. Сервіси та сторінки не отримують єдиного реактивного джерела вибору; In House запитує глобальні списки статусу, folio та accrual без параметра готелю. Зміна вибору готелю не дає системної інвалідації/перезавантаження залежних даних.
- **Backend контракт:** `HotelGridController#getGrid` приймає лише `startDate` і `endDate`; `ReservationController#getByStatus` приймає лише `status`. Отже, додавання `hotelId` у frontend без зміни backend контракту не забезпечить фільтрацію.
- **Виконання:** Phase 2 реалізувала спільний `HotelContextService`, перевірку збереженого готелю за доступним списком та оновлення залежних екранів. Backend зміни винесені в `docs/BACKEND_CONTRACT_CHANGES.md`; backend не змінювався.

### A-03 — In House завантажує повні фінансові колекції

- **Severity:** High.
- **Файл:** `src/app/features/reservations/in-house/in-house.ts`.
- **Проблема:** `loadGuests()` через `forkJoin` завантажує всі folio та accrual записи для розрахунку підсумків активних проживань. Помилка кожного з цих запитів замінюється на порожній список, хоча `amountError` виставляється; `getReservationTotal()` при відсутності значення повертає 0. Це може показати нульовий баланс, коли фінансові дані не завантажилися.
- **Виконання:** Phase 4 In House використовує hotel-scoped folios і unassigned accruals; сума на бронювання — баланс OPEN folio плюс активні ненараховані accruals (вже прив'язані accruals вдруге не додаються). Якщо будь-який фінансовий запит не вдався, показуються прочерк і помітне повідомлення, а не нуль чи частковий результат. Потрібний серверний summary описаний у `docs/BACKEND_CONTRACT_CHANGES.md`; frontend його не викликає.

### A-04 — Logout локальний, refresh зберігається в localStorage

- **Severity:** High.
- **Файли:** `src/app/core/auth/auth.service.ts`, `src/app/core/interceptors/auth-interceptor.ts`, `src/app/core/guards/auth-guard.ts`.
- **Проблема:** access і refresh tokens читаються/записуються у `localStorage`; `logout()` лише очищає локальний стан і навігує на login, не відкликаючи refresh token через API. Interceptor об’єднує паралельний refresh через `shareReplay`, але повторний запит, що знову повернув 401, не має явного маркера проти повторного refresh циклу.
- **Backend контракт:** read-only огляд `AuthController` підтвердив `POST /auth/refresh` і `POST /auth/logout`, обидва приймають `RefreshTokenRequest` у JSON body. Cookie-based refresh не підтримується поточним контрактом.
- **Виконання:** Phase 3 logout надсилає refresh token до підтвердженого `POST /auth/logout`, негайно очищає локальні токени та завершує навігацію незалежно від успіху запиту. Спільний refresh у `AuthService` об'єднує паралельні виклики; повтор запиту після refresh виконується один раз. Cookie flow не додавався. Автоматизованих auth тестів наразі немає через відсутній Angular test target.

### A-05 — Після входу та у навігації використовуються відсутні маршрути

- **Severity:** Medium.
- **Файли:** `src/app/features/auth/login/login.ts`, `src/app/shared/main-layout/main-layout.ts`, `src/app/app.routes.ts`.
- **Проблема:** успішний login навігує на `/dashboard`, якого немає. Sidebar має `/settings`, якого також немає. Wildcard redirect веде до `/in-house`, що захищений guard; гостьовий перехід на невідомий URL може спершу створити некоректний маршрутний потік.
- **Виконання:** Phase 3 після login використовується `/in-house`; wildcard повертає до кореневого захищеного маршруту, який перенаправляє на `/in-house`; пункт `/settings` без реалізованої сторінки прибрано з меню.

### A-06 — Production build блокувався розміром component styles

- **Severity:** High (блокує production збірку).
- **Файли:** сім SCSS файлів у таблиці вимірювань вище.
- **Проблема на старті аудиту:** Angular production configuration має `anyComponentStyle` warning 4 KB та error 8 KB. Початкові виміри показали сім стилів вище error limit; найбільші — accrual tab 17.86 KB і reservation tab 15.86 KB.
- **Виконання Phase 1:** невикористаний CSS прибрано, повторні календарі замінено спільним компонентом, а календар Hotel Grid, платіжний діалог і окремі секції профайлу, бронювання та нарахувань винесено в standalone компоненти. Budget-и не підвищувалися, стилі не переносилися в global CSS. Повторний production build проходить; усі component styles нижче error limit 8 KB. Деякі файли лишаються вище попереджувального limit 4 KB.

### A-07 — Немає виконуваної тестової інфраструктури

- **Severity:** High для подальшого безпечного рефакторингу.
- **Файли:** `angular.json`, `package.json`, `tsconfig.spec.json`, schematics у `angular.json`.
- **Проблема:** `npm test` існує, але Angular target `test` відсутній; специфікацій немає; генератори пропускають тести.
- **Рекомендація:** Phase 10 перевірити сумісний із встановленим Angular CLI 22 runner/builder, додати осмислені unit тести та CI. Раніше додавати вузькі тести там, де це потрібно для конкретної фази, після узгодження test runner у фазі 10.

### A-08 — Великі компоненти ускладнюють безпечні зміни

- **Severity:** Medium.
- **Файли:** `reservation-tab.ts` (1319 рядків), `profiles-tab.ts` (886), `accrual-tab.ts` (866), `group-card-tab.ts` (846), `hotel-grid.ts` (413), `housekeeping.ts` (307), `reports.ts` (257).
- **Проблема:** ключові сторінки поєднують orchestration, форми, бізнес-операції та UI. Великі парні SCSS файли посилюють ризик регресій при змінах.
- **Виконання:** Phase 5 виділено календар і редактор часу проживання з Group Card як окремий standalone `StayPeriodPicker`. Групова форма лишається власником дат, а компонент видає зміни через явні outputs; широкий поділ reservation details відкладено до появи тестового runner і мапи залежностей.

### A-09 — TypeScript strictness налаштовано частково

- **Severity:** Medium.
- **Файли:** `tsconfig.json`, `tsconfig.app.json`.
- **Проблема:** увімкнено окремі прапорці (`noImplicitReturns`, `noImplicitOverride` тощо), але відсутні `strict: true`, `strictTemplates: true` і `strictNullChecks` як явні налаштування.
- **Виконання:** Phase 6 в `tsconfig.json` увімкнено `strict: true` та Angular `strictTemplates: true`. Dev build проходить без compiler errors і template diagnostics; три зайві null-safe оператори, виявлені шаблонним аналізом, прибрані після перевірки моделей. Обхідні `any` не додавалися.

### A-10 — Потрібен аудит життєвого циклу підписок і станів запитів

- **Severity:** Medium.
- **Файли:** зокрема `src/app/features/finance/finance.ts`, `src/app/shared/main-layout/main-layout.ts` та feature-компоненти з вкладеними підписками.
- **Проблема:** первинний пошук показав вкладені subscriptions і розрізнене керування запитами; потрібен адресний перегляд довготривалих streams, зміни hotel/route selection та stale responses. Не кожен одноразовий HttpClient запит потребує lifecycle обгортки.
- **Виконання:** Phase 7 усі довготривалі `ActivatedRoute.paramMap` subscriptions прив'язані до `DestroyRef`; route-based reservations, profiles, accrual і history відкидають застарілі відповіді. Hotel/date pages перевіряють request version і при `finalize`/financial errors, щоб старий запит не змінював новий loading/error стан.

## Backend залежності

- `POST /auth/refresh` і `POST /auth/logout` зараз очікують JSON `RefreshTokenRequest`; cookie-based refresh потребуватиме backend контракту, отже frontend самостійно його не впроваджує.
- Hotel Grid приймає лише дати; status reservations приймає лише статус. Якщо потрібен фільтр за вибраним готелем, backend має надати контракт і enforce-ити доступ.
- In House summary endpoint відсутній серед переглянутих controller/API контрактів. Його потрібно лише запропонувати окремим документом до будь-якого використання frontend.
- Backend репозиторій не змінювався.

## Обмеження Phase 0

Це вихідний аудит за файлами, оглядом ключових API контрактів і наявними командами. Повний сценарний аудит усіх UI потоків та детальне простеження кожного endpoint виконуватимуться у відповідних фазах до зміни цих областей.

## Оновлення Phase 1

- Додано runtime API конфігурацію через `public/runtime-config.js`; production не має localhost fallback. Локальне середовище лишилося окремим.
- Усі переглянуті auth/API сервіси вже використовували спільне джерело `environment.apiUrl`; їхні URL побудови не потребували змін.
- `npm run build -- --configuration development` проходить. Production build успішно компілює TypeScript та стилі, але завершується помилкою семи `anyComponentStyle` бюджетів, наведених вище. Ліміти не підвищувалися, компонентні стилі не переносилися в глобальні стилі.

## Оновлення Phase 2

- Додано `HotelContextService` як спільне реактивне джерело списку та вибраного готелю. Збережений `selected_hotel_id` приймається лише тоді, коли він є у переліку доступних готелів; інакше вибирається перший доступний готель або очищається вибір.
- Layout, finance, housekeeping, pricing, hotel administration, group bookings, reports, Hotel Grid, In House, check-in/out, guests і search тепер читають/оновлюють спільний контекст. При зміні готелю залежні дані очищуються/перезавантажуються, а відповіді старого запиту відкидаються там, де це потрібно.
- Використані підтверджені hotel-scoped API там, де вони є; для існуючих глобальних/датових API збережено сумісні запити та локальну фільтрацію за відомим `hotelId`/переліком номерів. Нові backend вимоги описані в `docs/BACKEND_CONTRACT_CHANGES.md`; запропоновані маршрути frontend не викликає.
- Backend-код не змінювався. Автоматизовані тести не запускалися: у базовому аудиті зафіксовано, що Angular test target не налаштований.
- `npm run build -- --configuration development` проходить після змін Phase 2. `git diff --check` проходить; Git показує лише попередження про нормалізацію LF/CRLF у змінених файлах.
- На момент завершення Phase 2 production build ще мав перевищення component-style budgets; вони усунуті в наступному продовженні Phase 1, описаному в A-06.

## Оновлення Phase 3

- `AuthService.refresh()` тепер об'єднує одночасні виклики через один replayable observable. Interceptor використовує цей спільний механізм і не запускає другий refresh у відповідь на помилку повтореного запиту.
- `logout()` спочатку очищає локальні токени, надсилає збережений refresh token до `POST /auth/logout`, а після успіху чи помилки очищає стан повторно та переходить на `/login`. Backend endpoint і JSON request body були перевірені read-only.
- Login після успіху веде на `/in-house`; wildcard переадресовує до захищеного кореня; неіснуюче `/settings` посилання прибране.
- `npm run build -- --configuration development` проходить; `git diff --check` проходить із попередженнями Git лише про LF/CRLF.
- Auth поведінкові тести не запускалися на той момент через відсутність Angular test target (A-07). Test target додано у Phase 10; CSS budgets усунуті в продовженні Phase 1 (A-06).

## Оновлення Phase 4

- In House завантажує тільки folios та ненараховані accruals вибраного готелю через підтверджені hotel-scoped endpoint-и; глобальний список accruals більше не завантажується.
- Підрахунок зберігає ledger семантику: OPEN folio balance вже враховує прикріплені нарахування мінус оплати; додаються лише активні accruals без folio, прив'язані до reservation. Суми округлюються до двох знаків.
- При помилці одного фінансового запиту показуються прочерк та пояснення для всіх сум; часткова сума не подається як правильний підсумок. Для відсутнього hotel selection показано окремий стан.
- Застарілий запит більше не може вимкнути індикатор завантаження нового запиту після перемикання готелю.
- Відсутній серверний financial summary endpoint ідентифіковано як майбутню оптимізацію та задокументовано в `docs/BACKEND_CONTRACT_CHANGES.md`. Backend не змінювався.
- `npm run build -- --configuration development` проходить; `git diff --check` проходить із Git попередженнями лише про LF/CRLF у змінених файлах. Backend не змінювався. Тести не запускалися через відсутній Angular test target (A-07).

## Оновлення Phase 5

- Календарний UI для дат заїзду/виїзду, вибір годин/хвилин, навігація місяцями та правила послідовності дат винесені у standalone `StayPeriodPicker` під `src/app/shared/stay-period-picker/`.
- `GroupCardTab` передає значення дат через inputs і приймає зміни через outputs. Він далі володіє формою групи, датами та логікою створення бронювань; компонент календаря лише редагує переданий період.
- Вигляд, години за замовчуванням, перевірка дат, скидання виїзду після вибору нового заїзду та двокрокове обрання дат збережені.
- `npm run build -- --configuration development` проходить; `git diff --check` проходить із Git попередженнями лише про LF/CRLF. Тести не запускалися, бо Angular test target ще відсутній (A-07).
- Це вибіркова декомпозиція однієї чіткої відповідальності; найбільші reservation-details компоненти залишаються кандидатами на наступні адресні зміни після налагодження тестової основи.

## Оновлення Phase 6

- Увімкнено `strict: true` для TypeScript та `strictTemplates: true` для Angular у базовому `tsconfig.json`, отже перевірки застосовуються до application build без окремих локальних послаблень.
- Строга компіляція проходить. Angular спершу повідомив про три зайві null-safe оператори в Search та Profiles шаблонах; після перевірки моделей прибрано `?.` для обов'язкових room/rate і `?? []` для обов'язкового `guestDocuments`.
- Фінальна `npm run build -- --configuration development` завершується успішно без TypeScript errors, template errors або extended diagnostic warnings. `git diff --check` проходить з LF/CRLF попередженнями Git.
- Нових `any`/type assertions як обходів не додано. Тести не запускалися, бо Angular test target відсутній (A-07).

## Оновлення Phase 7

- Чотири довготривалі `paramMap` subscriptions у reservation details, Reservation, Profiles і Accrual вкладках використовують `takeUntilDestroyed(DestroyRef)`; one-shot HTTP subscriptions не обгорталися зайвим lifecycle boilerplate.
- Route-driven завантаження отримали request generation checks. Пізніша відповідь чи `finalize` для попереднього reservation ID більше не перезаписує актуальний reservation/profile/folio/history/loading стан.
- Search, Check-In та Check-Out інвалідують запити при зміні готелю; `finalize` і фінансові error callbacks перевіряють request version, щоб старий запит не ховав spinner або не виставляв помилку для нового hotel context.
- `npm run build -- --configuration development` проходить без помилок та Angular diagnostics. `git diff --check` проходить з попередженнями Git лише про LF/CRLF. Тести недоступні через відсутній Angular test target (A-07).

## Оновлення Phase 8

- Hotel Grid `rooms`, `days` і `calendarMonth` тепер Signals; `roomGroups`, `calculatorHotels`, `calendarDays` та `numberOfDays` — `computed`. Сортування/групування номерів і побудова 42 календарних дат повторюються лише при зміні залежних даних.
- CANCELLED/NO_SHOW бронювання фільтруються один раз при нормалізації grid response, а `getReservationsForRoom` повертає готовий масив без повторного `filter()` під час кожного change detection проходу.
- Під час drag selection change detection запускається лише коли pointer переходить у нову клітинку, а не на кожному pointermove всередині тієї самої клітинки.
- Збережені зміна готелю й періоду, календар, calculator hotel list, вибір клітинок, drag переміщення бронювання, room status menu та відкриття reservation.
- `npm run build -- --configuration development` проходить без помилок та Angular diagnostics. `git diff --check` проходить з Git попередженнями лише про LF/CRLF. Тести не запускалися, бо Angular test target відсутній (A-07).

## Оновлення Phase 9

- Перевірені 26 API-сервісів: JSON endpoints мають явні model/DTO generic та `Observable<T>` return types; binary report/document endpoints повертають `Observable<Blob>`, а текстові delete endpoints зберігають текстові типи. Всі базові URL походять зі спільного `environment.apiUrl`; backend URL/DTO контрактів не змінено.
- Додано `core/utils/api-error-message.ts`: зберігає backend `message`, для status 0 показує зрозумілу помилку з’єднання, в інших випадках використовує операційний fallback. Застосовано в hotel context, Hotel Grid, search, check-in/out, In House, finance, housekeeping, hotel/pricing admin, group card і reports.
- Прибрано кілька локальних `any`/type assertions у fail handlers, не вводячи нових обходів типізації. Спеціальна blob error обробка підтверджень/реєстраційних документів лишилася окремою, бо її відповідь асинхронно читається як Blob.
- `npm run build -- --configuration development` проходить без compiler errors і Angular diagnostics. `git diff --check` перевірено; залишилися тільки Git LF/CRLF попередження. Тести не запускалися через відсутній Angular test target (A-07).

## Оновлення Phase 10

- Додано `@angular/build:unit-test` target із Vitest та jsdom; `npm test` запускає одноразовий прогін без watch mode.
- Додано 12 тестів у 8 файлах: спільний refresh/logout cleanup, вибір і валідація готелю, In House фільтрація та фінансові суми, Hotel Grid групування/сортування, підрахунок check-in бронювань, групова пагінація/мітки, фінансова валідація сум і перетворення API помилок.
- Додано GitHub Actions workflow з `npm ci`, development build і `npm test`. Development конфігурація в CI обрана, бо production build залишається заблокованим сімома CSS budgets, відомими з Phase 1; зміни цих стилів не входили до поточної фази.
- `npm test` проходить: 8 test files, 12 tests. `npm run build -- --configuration development` запускається в CI; фінальна перевірка та diff hygiene виконані окремо.

## Оновлення Phase 11

- Hotel Grid: вибір статусу номера тепер доступний кнопкою з keyboard activation, назвою та `aria-expanded`/`aria-controls`; menu має accessible name і закривається через Escape. Дати календаря мають повні українські accessible labels і стан вибору; бронювання відкриваються клавішею Enter та мають описові labels. Видимий підпис `ROOM` локалізовано як «Номер».
- In House: збережено клікабельність рядка мишею та додано явне посилання до картки бронювання з accessible name для клавіатури/screen reader. Loading, фінансові стани, помилки та зайнятість області оголошуються семантично; внутрішній статус `IN_HOUSE` замінено зрозумілим українським текстом.
- Finance: три модальні діалоги мають focus trap з автоматичним початковим фокусом і поверненням фокуса після закриття; помилки та успішні повідомлення оголошуються assistive technology. Кнопка створення каси блокується під час активного запиту.
- Login error повідомляється через alert/live region; навігаційний label вкладок груп локалізовано українською.
- `npm test` проходить (8 files, 12 tests), development build проходить без Angular/template errors, `git diff --check` проходить із попередженнями Git лише про LF/CRLF. Це адресний кодовий аудит ключових потоків; ручна перевірка screen reader і повний WCAG аудит залишаються поза автоматичною перевіркою.

## Оновлення Phase 12

- Пошук усіх імпортів і використань підтвердив дев'ять orphan model-файлів без споживачів: застарілий дубль `HotelGridRoom`, дубльовані/невикористані `GuestRequest`, а також неімпортовані `Role`, `AccrualType`, `FolioStatusHistoryResponse`, `GuestDocument`, `ReservationComment` і `InHouse`. Видалено лише ці файли.
- Перевірені core API services: усі мають використання; невикористаних npm dependencies для вилучення не підтверджено. Жодної залежності, URL або поведінки застосунку не змінено.
- `npm test` проходить (8 files, 12 tests), `npm run build -- --configuration development` проходить, `git diff --check` проходить із Git попередженнями лише про LF/CRLF.

## Оновлення Phase 13 — фінальна перевірка

- `npm test`: успішно, 8 test files / 12 tests.
- `npm run build -- --configuration development`: успішно; strict TypeScript та Angular template compilation проходять.
- Звичайний `npm run build -- --configuration production` спершу зупинився на недоступному `fonts.googleapis.com` у sandbox. Повторний запуск із доступом до мережі завершив компіляцію та підтвердив, що initial bundle вкладається в budget: 321.22 KB / 500 KB. Build усе ж завершується з помилкою шести `anyComponentStyle` budgets понад 8 KB: Hotel Grid (10.83 KB), Group Bill tab (9.76 KB), Profiles tab (11.55 KB), Accrual tab (17.86 KB), Booking Calculator (10.12 KB) та Reservation tab (15.86 KB). Бюджети/ліміти не змінювались; їх виправлення лишається невирішеним пунктом Phase 1.
- `git diff --check`: проходить; Git виводить лише line-ending попередження LF/CRLF для наявних змінених файлів.
- CI workflow `.github/workflows/ci.yml` перевірений: checkout, Node 24, `npm ci`, development build, `npm test`. GitHub-hosted run не запускався з цього локального проходу.
- Backend код не змінювався. Залишкові контрактні пропозиції — hotel-scoped filters для частини reservation/check-in/out запитів, hotel-wide accrual retrieval та server-side In House summary — залишаються в `docs/BACKEND_CONTRACT_CHANGES.md`; frontend поки використовує підтверджені endpoint-и й сумісну фільтрацію.

## Продовження Phase 1 — production CSS budgets

- Винесені календар Hotel Grid, платіжний діалог та історія платежів, профайл документи/історія/балансові рахунки, секції гостей/коментарів/скасування бронювання й таблиці нарахувань/рахунків у standalone компоненти з локальними стилями.
- Спільний `StayPeriodPicker` використано в калькуляторі та вкладці бронювання; у Hotel Grid і калькуляторі прибрано підтверджені невикористані правила стилів.
- Перевірки: `npm test` — 8 файлів / 12 тестів; development build — успішно; production build — успішно, initial bundle 321.22 KB / 500 KB. Жоден component style не перевищує error budget 8 KB; попередження для окремих стилів понад 4 KB залишаються.
- Фінальні виміри, KB: Hotel Grid 7.76; Group Bill 7.78; Profiles 7.72; Accrual 7.46 (billing panels 7.67); Reservation 7.69 (guest sections 5.24); Booking Calculator 5.22.
- `git diff --check` пройшов без помилок whitespace; Git повідомляє лише про нормалізацію LF/CRLF.
