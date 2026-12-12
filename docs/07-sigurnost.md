# 9. Сигурност

| Изискване | Реализация |
|-----------|-----------|
| JWT Access Tokens | HS384, валидност 15 мин. (`JWT_ACCESS_TTL_MINUTES`), съдържа id, имейл, роли, оператор |
| Refresh Token Rotation | Непрозрачен токен в `HttpOnly; SameSite=Strict` бисквитка `vc_refresh`, в базата само SHA-256 хеш; всяко ползване издава нов токен; повторно ползване на стар токен отменя цялото „семейство“ |
| Пароли | BCrypt; политика ≥ 8 символа, буква и цифра |
| Role-Based Authorization | `SecurityFilterChain` + `@PreAuthorize` по роли CUSTOMER / OPERATOR / TECHNICIAN / ADMIN |
| Object-Level Authorization | Всяка заявка за сесия, превозно средство, резервация, плащане, фактура проверява собственика; операторите виждат само своите станции |
| Rate Limiting | Вход/регистрация/забравена парола: `AUTH_RATE_LIMIT_PER_MINUTE` на IP (refresh/logout не се броят); Nginx `limit_req` за целия API |
| CORS | Само произходи от `CORS_ALLOWED_ORIGINS` |
| CSRF | API е без състояние (Bearer токен); единствената бисквитка (refresh) е `SameSite=Strict` и `/auth/refresh` изисква заглавие `X-Requested-With: XMLHttpRequest` |
| Input Validation | Bean Validation в DTO-тата + Zod схеми във frontend-а; единен формат за грешки с полета |
| XSS | React екранира изхода; CSP заглавие в Nginx; без `dangerouslySetInnerHTML` |
| SQL Injection | Само JPA/параметризирани заявки; LIKE шаблоните се екранират |
| CSV Injection | Клетки, започващи с `= + - @`, се префиксират при експорт |
| Secure HTTP Headers | Spring Security (HSTS при HTTPS, X-Content-Type-Options, X-Frame-Options) + Nginx (CSP, Referrer-Policy, Permissions-Policy) |
| Audit Logging | `audit_logs`: вход, неуспешен вход, промени на потребители, станции, тарифи, настройки, команди към станции, възстановяване на плащания |
| Защита на WebSocket | `/ws/events` изисква валиден JWT; потребителят получава само своите събития, персоналът — оперативни събития |
| Удостоверяване на станции | OCPP Basic auth (Security Profile 1), BCrypt хеш на паролата на станцията |
| Тайни | Само в environment variables (`.env`, виж `.env.example`); приложението отказва да стартира без `JWT_SECRET` |

## Производствена среда

1. Терминирайте TLS в Nginx (`listen 443 ssl`, пренасочване от HTTP) — браузърите ползват HTTPS/WSS,
   станциите `wss://<host>/ocpp/<id>`.
2. `REFRESH_COOKIE_SECURE=true`.
3. Профил без `demo` (`SPRING_PROFILES_ACTIVE=prod` или празен) — няма демо акаунти и демо данни.
4. Генерирайте силни тайни: `openssl rand -base64 48`.
5. Затворете портовете на PostgreSQL и backend-а към външния свят (оставете само Nginx).
