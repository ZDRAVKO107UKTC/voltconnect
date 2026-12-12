# База данни

Схемата и данните се управляват **само чрез Flyway** при стартиране на backend-а — няма ръчни SQL
стъпки. Файловете са в backend модула, за да се пакетират в jar-а:

| Път | Съдържание |
|-----|-----------|
| `backend/src/main/resources/db/migration/V1__initial_schema.sql` | таблици, индекси, ограничения |
| `backend/src/main/resources/db/migration/V2__reference_data.sql` | роли, типове конектори, настройки |
| `backend/src/main/resources/db/demo/V100__demo_data.sql` | демо данни (само профил `demo`) |

Описание и ER диаграма: [docs/02-baza-danni.md](../docs/02-baza-danni.md).

## Резервно копие и възстановяване (Docker Compose)

```bash
docker compose exec -T postgres pg_dump -U voltconnect -Fc voltconnect > voltconnect.dump
docker compose exec -T postgres pg_restore -U voltconnect -d voltconnect --clean < voltconnect.dump
```

## Нулиране на демо средата

```bash
docker compose down -v   # изтрива volume-а pgdata
docker compose up --build
```
