# План виправлень HMS Sirius Frontend

План випливає з `docs/TECHNICAL_AUDIT.md` та фаз завдання. Реалізація йде послідовно: одна фаза за раз, із перевіркою після кожної. Бізнес-поведінка зберігається; backend-код не змінюється.

## Порядок робіт

| Фаза | Обсяг | Ключові результати та критерії завершення |
| --- | --- | --- |
| 0. Audit and baseline | Виконано в цій ітерації | `TECHNICAL_AUDIT.md`, цей план, знімок build/test baseline. |
| 1. Production configuration | Виконано в цій ітерації | Production не має localhost fallback; є інструкція local/staging/prod; API services використовують спільний config; component styles приведені нижче error budget без підвищення лімітів; production build проходить. |
| 2. Centralized Hotel Context | Спільний вибір готелю й інтеграція у залежні features | `HotelContextService` із Signals та перевіркою доступності вибору; залежні екрани скидають/оновлюють дані; поведінка backend обмежень описана в `BACKEND_CONTRACT_CHANGES.md`; невідомі API параметри не вигадуються. |
| 3. Authentication and security | Виконано в цій ітерації | Logout спробує відкликати refresh token і завжди очистить локальний стан; refresh concurrency/retry обмежені; login та wildcard ведуть до зареєстрованого маршруту; недоступний Settings прибрано з меню; cookie flow не додавався. |
| 4. In House performance and financial calculations | Виконано в цій ітерації | Відсутність summary endpoint задокументована; frontend використовує hotel-scoped сумісні endpoint-и; фінансовий error не маскується нульовою сумою; обраний hotel context застосовується. |
| 5. Angular architecture | Виконано в цій ітерації | Календар і вибір часу проживання винесені з Group Card у standalone компонент із явним input/output контрактом; дані групового бронювання залишилися у feature-компоненті. |
| 6. TypeScript and Angular quality | Виконано в цій ітерації | `strict` і `strictTemplates` увімкнено; dev build проходить без compiler errors і Angular template diagnostics; обходів через новий `any` не додано. |
| 7. RxJS and lifecycle | Виконано в цій ітерації | Route `paramMap` subscriptions завершуються разом із компонентами; route/hotel запити відкидають застарілі результати й `finalize`; одноразові HTTP запити не загорталися без потреби. |
| 8. State and performance | Виконано в цій ітерації | Похідні дані Hotel Grid обчислюються через Signals/computed і кешуються між змінами, фільтрація відпрацьовує при оновленні grid, а pointer selection перевіряє change detection лише при переході в іншу клітинку; взаємодії grid збережені. |
| 9. API services and error handling | Виконано в цій ітерації | Перевірені API service return types/URL base; додано спільне витягування backend errors і network fallback у ключових екранах без зміни контрактів. |
| 10. Testing infrastructure | Виконано в цій ітерації | `npm test` працює на Angular unit-test builder із Vitest; додані пріоритетні auth, hotel context, In House, Hotel Grid, reservations, groups і finance тести; CI встановлює залежності та запускає development build і тести. |
| 11. UI and accessibility | Виконано в цій ітерації | Покращено labels, keyboard/focus, оголошення loading/error та disabled-стани на ключових екранних діях; українська локалізація цих елементів збережена. |
| 12. Cleanup | Виконано в цій ітерації | Видалені лише підтверджено невикористані дубльовані/застарілі моделі; залежності та застосункові контракти не змінювалися. |
| 13. Final verification | Виконано в цій ітерації | Локальні тести та development build пройшли; production blockers і backend залежності підсумовані; CI workflow звірений, remote CI run не виконувався. |

## Послідовність у кожній фазі

1. Перевірити вихідні файли та залежності, пов’язані саме з фазою.
2. Внести мінімальну логічну зміну, що зберігає бізнес-поведінку.
3. Запустити build і доступні релевантні перевірки. Якщо перевірки залежать від мережі або середовища, зафіксувати точну причину.
4. Оновити документацію фази й перелік backend контрактів, якщо потрібно.
5. Зупинитися після фази та чекати на `+` перед переходом далі.

## Порядок пріоритетів

1. Production configuration та build blocker стилів.
2. Централізований hotel context з явним описом backend контрактів.
3. Безпечний logout/auth refresh та маршрути.
4. Коректні фінансові стани In House.
5. Після цього — тестова основа й поступові архітектурні, типізаційні, lifecycle та UX покращення.

Перестановка або об’єднання фаз допускається лише для вузької залежності, потрібної поточній фазі; незалежний рефакторинг не змішується в одному наборі змін.
