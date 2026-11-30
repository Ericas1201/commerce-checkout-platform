---
description: "Lista de tareas ejecutables y verificables para la funcionalidad 001-checkout-platform"
---

# Tareas de desarrollo: Plataforma de comercio electrónico y checkout (`001-checkout-platform`)

**Entradas**: Documentos de diseño en `specs/001-checkout-platform/` (`spec.md`, `plan.md`, `research.md`, `data-model.md`, `quickstart.md`, `contracts/http-api.md`, `contracts/wompi-webhook.md`) y `.specify/memory/constitution.md`.

**Convención de formato**: `- [ ] TXXX [P?] [US-XX?] Descripción con rutas exactas, resultado esperado y verificación.`

- **[P]**: Ejecutable en paralelo (archivos independientes, sin dependencias pendientes).
- **[US-XX]**: Historia de usuario asociada en `spec.md` (`US-01` a `US-16`).
- **Alcance**: Monolito modular NestJS (`backend/`) + SPA Vue 3 (`frontend/`) + PostgreSQL/Docker Compose. Quedan fuera de alcance el panel administrativo, CRUD de catálogo, envíos/cargos base, cupones, reembolsos automáticos y vinculación automática de compras de invitado por correo.

---

## Fase 1. Preparación del proyecto

**Propósito**: Inicializar la estructura del monorepo, toolchains de backend y frontend, calidad de código, Docker y variables de entorno.

- [x] T001 Crear la estructura inicial del monorepo (`backend/`, `frontend/`, `docker-compose.yml`, `.gitignore`, `.env.example`) según `plan.md`.
  - **Resultado esperado**: Directorios raíz de ambos proyectos y archivos base de control de versiones sin secretos reales.
  - **Verificación**: Comprobar el árbol de directorios y que `.gitignore` excluya `.env`, `node_modules/` y `dist/`.

- [x] T002 [P] Inicializar el proyecto backend NestJS con TypeScript estricto, prefijo global `/api`, `ValidationPipe`, Swagger base en `/api/docs` y endpoint `GET /api/health` en `backend/package.json`, `backend/tsconfig.json`, `backend/src/main.ts` y `backend/src/app.module.ts`.
  - **Resultado esperado**: Aplicación NestJS compilable con Swagger habilitado y health check básico activo.
  - **Verificación**: Ejecutar `cd backend && npm run build` y validar respuesta `200` en `GET /api/health` y carga de `/api/docs`.

- [x] T003 [P] Inicializar la SPA frontend Vue 3 con TypeScript, Vue Router, Vuex 4, PrimeVue 4, Tailwind CSS, SCSS SMACSS (`frontend/src/shared/styles/{base,layout,module,state,theme}/`) y Axios en `frontend/package.json`, `frontend/tsconfig.json`, `frontend/vite.config.ts` y `frontend/src/main.ts`.
  - **Resultado esperado**: Aplicación SPA compilable sin Nuxt ni Pinia, con estructura SMACSS y PrimeVue 4 configurados.
  - **Verificación**: Ejecutar `cd frontend && npm run build` sin errores de tipos ni estilos.

- [x] T004 [P] Configurar ESLint, Prettier y Jest con umbral de cobertura superior al 80 % en `backend/jest.config.ts`, `frontend/jest.config.ts`, `.eslintrc.*` y `.prettierrc` (incluyendo transformadores `@vue/vue3-jest`, `ts-jest` y `jest-environment-jsdom` para Vue 3 + Vite).
  - **Resultado esperado**: Reglas de formato, linting y configuración de cobertura `> 80 %` operativa en ambos proyectos.
  - **Verificación**: Ejecutar scripts `npm run lint` y `npm test -- --coverage` en `backend/` y `frontend/` comprobando que el runner valide el umbral sin errores de transformación.

- [x] T005 [P] Configurar Docker Compose local para PostgreSQL y los contenedores de aplicación en `docker-compose.yml`, `backend/Dockerfile` y `frontend/Dockerfile`.
  - **Resultado esperado**: Servicio `postgres` saludable con volumen persistente y Dockerfiles reproducibles para backend y SPA.
  - **Verificación**: Ejecutar `docker compose up -d postgres` y confirmar estado `healthy` con `docker compose ps`.

- [x] T006 Implementar el módulo tipado de configuración y plantillas de entorno en `backend/src/shared/config/env.validation.ts`, `backend/.env.example` y `frontend/.env.example` (depende de T002, T003).
  - **Resultado esperado**: Validación al arranque de `DATABASE_URL`, `JWT_SECRET`, `GUEST_SESSION_DAYS=7`, `GUEST_ORDER_LINK_DAYS=30`, `RESERVATION_MINUTES=30`, `PAYMENT_WAIT_MINUTES=5`, `SEED_PRODUCTS_URL=https://dummyjson.com/products?limit=30`, `SEED_PRICE_MULTIPLIER_COP`, `WOMPI_PUBLIC_KEY`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET`, `WOMPI_REDIRECT_URL`, `CORS_ORIGIN`; el frontend solo recibe la URL del API.
  - **Verificación**: Probar arranque del backend sin variables obligatorias (debe fallar en arranque) y verificar que `frontend/.env.example` no contenga secretos de Wompi ni JWT.

---

## Fase 2. Base de datos y arquitectura backend

**Propósito**: Establecer PostgreSQL + TypeORM, todas las entidades relacionales, migraciones, Clean Architecture, ROP y manejo centralizado de errores.

**⚠️ CRÍTICO**: Ninguna funcionalidad de dominio puede implementarse antes de completar esta fase.

- [x] T007 Configurar TypeORM en NestJS (`synchronize: false`) y `DataSource` CLI para migraciones y seeders en `backend/src/shared/database/typeorm.config.ts` y `backend/src/shared/database/data-source.ts` (depende de T005, T006).
  - **Resultado esperado**: Conexión PostgreSQL administrada por migraciones y scripts `migration:run` / `migration:revert` / `migration:generate`.
  - **Verificación**: Ejecutar `cd backend && npm run typeorm -- query "SELECT 1"` contra PostgreSQL en Docker.

- [x] T008 [P] Crear el esqueleto de Clean Architecture y Hexagonal (`domain/`, `application/`, `infrastructure/`, `presentation/`) para los módulos `catalog`, `identity`, `cart`, `orders`, `inventory`, `payments` y `deliveries` en `backend/src/modules/`, junto con `ClockPort` en `backend/src/shared/time/clock.port.ts`.
  - **Resultado esperado**: Módulos NestJS aislados por capas con dependencias apuntando al dominio y reloj desacoplado para pruebas temporales.
  - **Verificación**: Verificar que ningún archivo bajo `*/domain/*` importe `@nestjs/*`, `typeorm` o paquetes HTTP mediante regla de linting o inspección de imports.

- [x] T009 [P] Implementar la librería interna de Railway Oriented Programming (`Result<T, E>`, `ok`, `err`, `isOk`, `isErr`, `map`, `andThen`) en `backend/src/shared/result/result.ts` y sus pruebas unitarias en `backend/src/shared/result/result.spec.ts`.
  - **Resultado esperado**: Primitivas tipadas de composición ROP sin lanzar excepciones para errores de negocio.
  - **Verificación**: Ejecutar `npm test` sobre `result.spec.ts` comprobando encadenamiento exitoso y corto-circuito ante `err`.

- [x] T010 [P] Implementar catálogo de errores tipados `AppError`, mapper `Result` → HTTP (`{ code, message, details }`), `GlobalExceptionFilter` (sin stack ni secretos) e interceptor de `correlationId` sin datos sensibles en `backend/src/shared/errors/` y `backend/src/shared/logging/`.
  - **Resultado esperado**: Respuestas homogéneas para errores de negocio (`401`, `403`, `404`, `409`, `422`) y manejo seguro de fallos técnicos `500`.
  - **Verificación**: Pruebas unitarias de `GlobalExceptionFilter` y mapper HTTP verificando que no filtren stack traces ni tokens/secretos.

- [x] T011 [P] Definir entidades TypeORM de identidad (`users`, `guest_sessions`, `identity_permissions`, `customers`) en `backend/src/modules/identity/infrastructure/persistence/` según `data-model.md`.
  - **Resultado esperado**: Tablas con `email` único en minúsculas, `token_version`, `expires_at`, `closed_at`, tabla de permisos por `identity_type` (`GUEST` / `USER`) con único `(identity_type, permission_code)` y `customers` con constraint `CHECK` (exactamente uno de `user_id` o `guest_session_id`).
  - **Verificación**: Revisar metadatos TypeORM y constraints `CHECK`/FK frente a `data-model.md`.

- [x] T012 [P] Definir entidades TypeORM de catálogo e inventario (`products`, `product_images`, `inventory`) en `backend/src/modules/catalog/infrastructure/persistence/` y `backend/src/modules/inventory/infrastructure/persistence/`.
  - **Resultado esperado**: `products` con `sku` único (`^[A-Z0-9][A-Z0-9-]{2,31}$`) y `price_cents > 0`; `product_images` con `ON DELETE CASCADE` e índice único parcial `is_primary = true` por `product_id`; `inventory` con `CHECK (on_hand >= reserved)`.
  - **Verificación**: Validar generación de DDL TypeORM incluyendo el índice único parcial y los constraints `CHECK`.

- [x] T013 [P] Definir entidades TypeORM de carrito (`carts`, `cart_items`) en `backend/src/modules/cart/infrastructure/persistence/`.
  - **Resultado esperado**: `carts` con `status` en (`ACTIVE`, `CHECKOUT`, `REPLACED`), `CHECK` de dueño único, índices únicos parciales (`UNIQUE (user_id) WHERE status = 'ACTIVE'` y `UNIQUE (guest_session_id) WHERE status = 'ACTIVE'`) para permitir múltiples carritos históricos y solo uno `ACTIVE`, y `cart_items` con único `(cart_id, product_id)`, `quantity >= 1` y `reference_price_cents > 0`.
  - **Verificación**: Validar que el DDL impida dos carritos `ACTIVE` simultáneos para la misma identidad y permita crear un nuevo carrito `ACTIVE` tras pasar el anterior a `CHECKOUT` o `REPLACED`.

- [x] T014 [P] Definir entidades TypeORM de compras, pagos, reservas y entregas (`orders`, `order_items`, `payment_transactions`, `webhook_receipts`, `inventory_reservations`, `inventory_reservation_items`, `deliveries`) en `backend/src/modules/{orders,payments,inventory,deliveries}/infrastructure/persistence/`.
  - **Resultado esperado**: `orders` con snapshot de contacto y dirección de despacho (`customer_full_name`, `customer_email`, `customer_phone`, `shipping_address_line`, `shipping_city`, `shipping_region`, `shipping_notes`); `order_items` con snapshot inmutable (`sku`, `product_name`, `product_description`, `product_main_image_url`, `quantity`, `unit_price_cents`); `payment_transactions` con `last_verified_at`, único `(order_id, attempt_number)` en `1..3`, único `reference` y único parcial `wompi_transaction_id`; `webhook_receipts` con `dedup_key` único; e índices adicionales de `data-model.md`.
  - **Verificación**: Validar concordancia exacta de columnas, restricciones e índices con `data-model.md`.

- [x] T015 Generar y ejecutar la migración inicial TypeORM para todo el esquema relacional y seed inicial de `identity_permissions` en `backend/src/shared/database/migrations/` (depende de T007, T011, T012, T013, T014).
  - **Resultado esperado**: Todas las tablas, constraints `CHECK`, índices únicos parciales, FKs y catálogo base de permisos por `identity_type` creados de forma limpia y reversible en PostgreSQL.
  - **Verificación**: Ejecutar `npm run migration:run`, inspeccionar tablas/índices/permisos en `psql`, ejecutar `npm run migration:revert` y volver a aplicar `npm run migration:run`.

---

## Fase 3. Autenticación y clientes

**Propósito**: Habilitar identidades `GUEST` y `USER`, emisión/renovación/revocación de JWT, perfil del usuario y guards de autorización en backend.

- [x] T016 [US-04] [US-05] Definir entidades de dominio (`UserAccount`, `GuestSession`, `Customer`, `IdentityPermission`) y puertos (`UserRepositoryPort`, `GuestSessionRepositoryPort`, `CustomerRepositoryPort`, `PermissionRepositoryPort`, `PasswordHasherPort`, `TokenServicePort`) en `backend/src/modules/identity/domain/` y `backend/src/modules/identity/application/ports/` (depende de T008, T009).
  - **Resultado esperado**: Contratos puros de identidad sin dependencias de framework, definiendo payload JWT `{ sub, aud, tokenType, tokenVersion }` sin transportar permisos dentro del JWT.
  - **Verificación**: Compilación TypeScript exitosa y validación de ausencia de imports de infraestructura en `domain/` y `application/`.

- [x] T017 [P] [US-04] [US-05] Implementar adaptadores de identidad (`TypeOrmUserRepository`, `TypeOrmGuestSessionRepository`, `TypeOrmCustomerRepository`, `TypeOrmPermissionRepository`, `Argon2PasswordHasher` con Argon2id y `JwtTokenService`) en `backend/src/modules/identity/infrastructure/` (depende de T011, T015, T016).
  - **Resultado esperado**: Persistencia de usuarios, sesiones de invitado, clientes y permisos por `identity_type` desde BD; hashing Argon2id con memoria `65536 KiB`, iteraciones `3`, paralelismo `1`, salt `16` bytes y hash `32` bytes; y firma/verificación de JWT con `JWT_SECRET`, `issuer`, `audience`, allowlist de algoritmo y `tokenVersion`.
  - **Verificación**: Pruebas de adaptador verificando consulta de permisos en BD, prefijo `$argon2id$`, verificación de hash, normalización de email a minúsculas y rechazo de JWT con issuer/audience/algoritmo incorrectos.

- [x] T018 [P] [US-05] Implementar casos de uso ROP `RegisterUserUseCase`, `LoginUserUseCase` y `LogoutUserUseCase` en `backend/src/modules/identity/application/use-cases/` (depende de T016).
  - **Resultado esperado**: Registro con email único y emisión de JWT `USER`, login con verificación de hash, y logout que incrementa `token_version` conservando el carrito del usuario.
  - **Verificación**: Pruebas unitarias cubriendo email duplicado, credenciales inválidas e incremento de `tokenVersion` en logout.

- [x] T019 [P] [US-04] Implementar caso de uso `CreateOrRecoverGuestSessionUseCase` y el interceptor/mecanismo de renovación `GuestTokenRenewalInterceptor` en `backend/src/modules/identity/` (depende de T016, T017).
  - **Resultado esperado**: Emisión de JWT `GUEST` vigente `GUEST_SESSION_DAYS` (7 días); en peticiones autenticadas con sesión vigente y no cerrada, extensión a +7 días y emisión del nuevo JWT en la cabecera `X-Renewed-Access-Token`; rechazo si expiró o fue cerrada.
  - **Verificación**: Pruebas verificando emisión de `X-Renewed-Access-Token` antes de 7 días y rechazo de JWT vencido sin recuperar datos.

- [x] T020 [P] [US-04] [US-05] Implementar guard unificado basado en permisos de BD (`JwtPermissionsGuard`), decorador `@RequirePermissions(...)` y `@CurrentActor()` en `backend/src/modules/identity/presentation/guards/` (depende de T017).
  - **Resultado esperado**: Verificación única de JWT, lectura de `tokenType` (`GUEST` / `USER`), `sub`/`userId` y `tokenVersion` vigente en BD, y validación de permisos de la ruta consultando `identity_permissions`; rechazo `403 FORBIDDEN` cuando el tipo de identidad no posee el permiso en BD y `401` si expiró o fue revocado.
  - **Verificación**: Pruebas unitarias del guard comprobando autorización por permisos en tabla (`GUEST` permitido en `ORDER_READ_OWN` y rechazado en `ORDER_LIST_OWN`/`PROFILE_READ`) y rechazo de tokens con `tokenVersion` obsoleta.

- [x] T021 [P] [US-05] Implementar casos de uso ROP `GetUserProfileUseCase` y `UpdateUserProfileUseCase` en `backend/src/modules/identity/application/use-cases/` (depende de T016).
  - **Resultado esperado**: Consulta y actualización de nombre y teléfono propios del usuario autenticado (`USER`).
  - **Verificación**: Pruebas unitarias validando lectura y actualización del perfil propio y error ante usuario inexistente.

- [x] T022 [US-04] [US-05] Implementar controladores HTTP y DTOs (`POST /api/auth/guest`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/me`, `PATCH /api/me`) con `@RequirePermissions` sobre `JwtPermissionsGuard` y anotaciones Swagger Bearer JWT en `backend/src/modules/identity/presentation/` (depende de T018, T019, T020, T021).
  - **Resultado esperado**: Endpoints expuestos conforme a `contracts/http-api.md` traduciendo `Result` a HTTP, validando permisos desde BD y ocultando hashes/secretos.
  - **Verificación**: Pruebas de controlador/E2E de NestJS verificando códigos HTTP, permisos en `identity_permissions`, Swagger `/api/docs` y `X-Renewed-Access-Token`.

- [x] T023 [US-04] [US-05] Escribir suite de pruebas unitarias y de autorización de identidad en `backend/src/modules/identity/**/*.spec.ts` (depende de T022).
  - **Resultado esperado**: Cobertura de creación/renovación/expiración de invitado, registro, login, logout con invalidación de token, autorización por tabla `identity_permissions` y ausencia de permisos en el payload del JWT.
  - **Verificación**: Ejecutar `cd backend && npm test -- identity` con 100 % de casos pasando.

---

## Fase 4. Catálogo e inventario

**Propósito**: Exponer consulta pública de catálogo y detalle con SKU obligatorio/único, imágenes (principal, galería hasta 5 y regla sin imágenes), disponibilidad real y seeder idempotente.

- [x] T024 [P] [US-01] [US-02] [US-03] Implementar modelos de dominio `Product`, `ProductImage`, Value Object `Sku` (obligatorio, único, patrón `^[A-Z0-9][A-Z0-9-]{2,31}$`) y `CatalogRepositoryPort` en `backend/src/modules/catalog/domain/` y `backend/src/modules/catalog/application/ports/` (depende de T008, T009).
  - **Resultado esperado**: Reglas de validación de SKU, máximo 5 imágenes por producto, selección de imagen principal y manejo explícito de productos sin imágenes.
  - **Verificación**: Pruebas unitarias del VO `Sku` y entidad `Product` rechazando SKU vacío/inválido o más de 5 imágenes.

- [x] T025 [P] [US-01] [US-11] Implementar entidad de dominio `Inventory` (`available = on_hand - reserved`) y `InventoryRepositoryPort` con su adaptador básico de lectura `TypeOrmInventoryRepository` en `backend/src/modules/inventory/` (depende de T008, T012, T015).
  - **Resultado esperado**: Lectura consistente de existencias disponibles por `product_id` y lista de productos.
  - **Verificación**: Pruebas de repositorio verificando cálculo de `available` y consistencia `on_hand >= reserved`.

- [x] T026 [US-01] [US-02] [US-03] Implementar `TypeOrmCatalogRepository` y casos de uso ROP `ListCatalogProductsUseCase` y `GetProductDetailBySkuUseCase` en `backend/src/modules/catalog/` (depende de T012, T015, T024, T025).
  - **Resultado esperado**: Listado con nombre, descripción, precio en centavos, disponibilidad (`availableUnits`, `isAvailable`), SKU e imagen principal (o `null` para fallback predeterminado); detalle por SKU con galería ordenada y error `404` si el SKU no existe.
  - **Verificación**: Pruebas unitarias cubriendo catálogo con ítems, catálogo vacío, producto agotado, producto con múltiples imágenes y producto sin imágenes.

- [x] T027 [US-01] [US-02] [US-03] Implementar controlador público `CatalogController` (`GET /api/catalog/products`, `GET /api/catalog/products/{sku}`) y DTOs Swagger en `backend/src/modules/catalog/presentation/` (depende de T026).
  - **Resultado esperado**: Endpoints públicos sin requerir autenticación, retornando DTOs conforme a `contracts/http-api.md`.
  - **Verificación**: Verificar respuesta `200` en listado/detalle y `404` ante SKU inexistente en pruebas HTTP y Swagger.

- [x] T028 [US-01] [US-02] [US-03] Implementar seeder idempotente de catálogo e inventario desde `https://dummyjson.com/products?limit=30` (`backend/src/shared/database/seeds/catalog.seed.ts`, adaptador/cliente HTTP con respaldo local para pruebas offline, generador determinista de SKU y generador automático de stock) y script `npm run seed` en `backend/package.json` (depende de T015, T024, T025).
  - **Resultado esperado**: Consumo de `SEED_PRODUCTS_URL` (30 productos de DummyJSON), generación automática determinista de `sku` válido (`^[A-Z0-9][A-Z0-9-]{2,31}$`) y de stock inicial en `inventory` (`on_hand >= 0`, `reserved = 0` sin pisar reservas existentes), conversión a `price_cents` COP enteros, carga de hasta 5 imágenes por producto (`is_primary = true` en la primera) garantizando al menos un producto multi-imagen y al menos un producto sin imágenes para validar el fallback, y upsert idempotente validado por `Sku`.
  - **Verificación**: Ejecutar `npm run seed` dos veces seguidas y comprobar en PostgreSQL que existan los productos importados sin duplicar productos, SKU ni imágenes.

- [x] T029 [P] [US-01] [US-02] [US-03] Escribir pruebas unitarias y de validación para catálogo, generador determinista de SKU/stock desde DummyJSON, SKU obligatorio/único, reglas de imágenes y seeder idempotente en `backend/src/modules/catalog/**/*.spec.ts` y `backend/src/shared/database/seeds/*.spec.ts` (depende de T027, T028).
  - **Resultado esperado**: Verificación automática (con respuesta DummyJSON mockeada y sin depender de red externa) de generación determinista de SKU y stock, rechazo por SKU faltante/duplicado en dominio/persistencia, tope de 5 imágenes, presencia de producto sin imágenes y reejecución idempotente del seeder.
  - **Verificación**: Ejecutar `cd backend && npm test -- catalog` pasando todos los escenarios.

---

## Fase 5. Carrito de compras

**Propósito**: Implementar carrito multiproducto persistido en PostgreSQL, cálculos en backend, aislamiento por dueño y transferencia controlada de invitado a usuario al iniciar sesión.

- [x] T030 [US-06] [US-07] Implementar entidades de dominio `Cart`, `CartItem`, puerto `CartRepositoryPort` y adaptador `TypeOrmCartRepository` en `backend/src/modules/cart/` (depende de T008, T013, T015).
  - **Resultado esperado**: Persistencia en PostgreSQL de múltiples carritos históricos (`CHECKOUT`, `REPLACED`) y un único carrito `ACTIVE` por `user_id` o `guest_session_id`, transición `ACTIVE → CHECKOUT` o `REPLACED`, consolidación de líneas equivalentes y borrado físico exclusivo en `cart_items`.
  - **Verificación**: Pruebas de repositorio comprobando aislamiento entre identidades, unicidad `(cart_id, product_id)` y creación de un nuevo carrito `ACTIVE` tras cerrar uno como `CHECKOUT`.

- [x] T031 [US-06] [US-07] Implementar casos de uso ROP `GetCartUseCase` (recalculando precios vigentes, disponibilidad y `subtotalCents` en backend sin envío ni cargos base) y `MarkCartAsCheckoutUseCase` en `backend/src/modules/cart/application/` (depende de T025, T026, T030).
  - **Resultado esperado**: Recuperación o creación del carrito `ACTIVE` vigente con precios actualizados desde `products`, validación contra `inventory`, cálculo autoritativo del subtotal y transición del carrito a `CHECKOUT` cuando se confirma el checkout.
  - **Verificación**: Pruebas unitarias validando recálculo ante cambios de precio, ausencia de envío/cargo base y transición a `CHECKOUT`.

- [x] T032 [P] [US-06] Implementar casos de uso ROP `AddCartItemUseCase`, `UpdateCartItemQuantityUseCase` y `RemoveCartItemUseCase` en `backend/src/modules/cart/application/` (depende de T025, T026, T030).
  - **Resultado esperado**: Validación de producto existente/disponible, cantidad `>= 1` y `<= available`, suma de cantidad al agregar un producto equivalente existente, eliminación de línea y garantía de no reservar ni descontar inventario.
  - **Verificación**: Pruebas unitarias probando producto agotado, cantidad cero/negativa, exceso de stock, suma de duplicados y verificación de que `inventory.reserved` no cambia.

- [x] T033 [US-08] Implementar caso de uso transaccional `TransferGuestCartToUserUseCase` en `backend/src/modules/cart/application/use-cases/transfer-guest-cart.use-case.ts` (depende de T017, T030, T031).
  - **Resultado esperado**: Extrae y valida el JWT `GUEST` recibido vía `Authorization: Bearer` junto al usuario autenticado/registrado; si el carrito de invitado está vacío o vencido conserva el carrito `ACTIVE` del usuario; si tiene productos, pasa el carrito `ACTIVE` previo del usuario a `REPLACED` en una transacción sin confirmación visual previa, suma duplicados internos hasta el disponible, retira e informa líneas no disponibles/agotadas, cierra la `guest_session` (`closed_at`) y nunca transfiere órdenes ni historiales.
  - **Verificación**: Pruebas unitarias cubriendo carrito invitado vacío, reemplazo pasando el previo a `REPLACED`, líneas no disponibles informadas, duplicados combinados y cierre de sesión de invitado.

- [x] T034 [US-06] [US-07] [US-08] Implementar `CartController` (`GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/{productId}`, `DELETE /api/cart/items/{productId}`) protegido por `JwtPermissionsGuard` (`CART_READ`, `CART_WRITE`) e integrar `TransferGuestCartToUserUseCase` en `POST /api/auth/login` y `POST /api/auth/register` cuando llegue `Authorization: Bearer <guestJwt>` en `backend/src/modules/cart/presentation/` y `backend/src/modules/identity/presentation/` (depende de T020, T022, T031, T032, T033).
  - **Resultado esperado**: Endpoints de carrito protegidos por permisos en BD y propiedad del dueño (`403`/`404` ante otro actor), y respuestas de `login`/`register` informando `transferredItems` y `omittedItems` cuando llega JWT `GUEST` vigente.
  - **Verificación**: Pruebas HTTP verificando CRUD de carrito con `GUEST` y `USER`, bloqueo entre actores distintos y transferencia vía `Authorization: Bearer` durante login y registro.

- [x] T035 [P] [US-06] [US-07] [US-08] Escribir suite de pruebas unitarias y de integración de carrito y transferencia en `backend/src/modules/cart/**/*.spec.ts` (depende de T034).
  - **Resultado esperado**: Cobertura completa de persistencia, recarga con JWT válido vs JWT vencido, rechazo de totales manipulados y todos los casos de transferencia.
  - **Verificación**: Ejecutar `cd backend && npm test -- cart` con todos los casos pasando.

---

## Fase 6. Compras y checkout

**Propósito**: Implementar cotización con detección de cambios de precio, creación de compra multiproducto con snapshot, reservas atómicas pesimistas de inventario, expiración a 30 minutos y recuperación de estado.

- [x] T036 [US-11] Implementar dominio de reservas (`InventoryReservation`, `InventoryReservationItem`) y casos de uso transaccionales `ReserveInventoryUseCase`, `ReleaseInventoryReservationUseCase` y `ConfirmOrDeductInventoryUseCase` con bloqueo pesimista `SELECT ... FOR UPDATE` ordenado por `product_id` en `backend/src/modules/inventory/` (depende de T014, T015, T025).
  - **Resultado esperado**: Reserva atómica todo-o-nada de múltiples productos (`ACTIVE`, `expires_at = now + RESERVATION_MINUTES`), liberación de `reserved` (`RELEASED`) y descuento único de `on_hand` evitando sobreventa y confirmaciones parciales.
  - **Verificación**: Pruebas unitarias y de repositorio verificando ordenamiento estable por `product_id`, rollback completo si falla el último producto y transición `ACTIVE → RELEASED/CONFIRMED`.

- [x] T037 [US-10] [US-14] Implementar modelos de dominio (`Order`, `OrderItem`, `OrderStatus`), puertos (`OrderRepositoryPort`, puertos hacia `Inventory`, `Payments`, `Cart`, `Identity`) y `TypeOrmOrderRepository` en `backend/src/modules/orders/` (depende de T008, T014, T015).
  - **Resultado esperado**: Persistencia de compras con código único base de referencia, snapshot de contacto y dirección de entrega en la propia orden (`customerFullName`, `customerEmail`, `customerPhone`, `shippingAddressLine`, `shippingCity`, `shippingRegion`, `shippingNotes`), snapshot inmutable de `order_items` (`sku`, `productName`, `productDescription`, `productMainImageUrl`, `quantity`, `unitPriceCents`) y `unavailable_skus`.
  - **Verificación**: Pruebas de repositorio comprobando persistencia del snapshot de orden/ítems y que cambios posteriores en `products` o `users` no alteran `orders` ni `order_items`.

- [x] T038 [US-09] Implementar caso de uso ROP `CreateCheckoutQuoteUseCase` (`POST /api/checkout/quotes`) en `backend/src/modules/orders/application/` (depende de T025, T031, T037).
  - **Resultado esperado**: Recupera carrito; si está vacío devuelve `err(CART_EMPTY)` (`422`); recalcula `subtotalCents` vigente en backend, detecta diferencias contra `reference_price_cents` (`priceChanged`) y reporta `blockedSkus` con productos agotados o no disponibles sin crear orden ni reservar inventario.
  - **Verificación**: Pruebas unitarias para carrito vacío, cambio de precio (`priceChanged: true`) y producto sin stock suficiente (`blockedSkus`).

- [x] T039 [US-09] [US-10] [US-11] Implementar caso de uso ROP `CreateOrderFromCartUseCase` (`POST /api/checkout/orders`) en `backend/src/modules/orders/application/` (depende de T017, T031, T036, T037, T038).
  - **Resultado esperado**: Valida datos de contacto y entrega; rechaza carrito vacío (`422`); si cambió el precio y `confirmPrice !== true`, devuelve `409 PRICE_CONFIRMATION_REQUIRED` con total actualizado sin crear orden; dentro de transacción bloquea y reserva inventario (`422 PRODUCT_UNAVAILABLE` si falta stock), crea registro inmutable en `customers`, pasa el carrito `ACTIVE` a `CHECKOUT`, crea `Order` (`PENDING_PAYMENT`, `subtotal_cents`, `currency = COP`, `reservation_expires_at` y snapshot de contacto/dirección) + `OrderItem` snapshot (incluyendo `productDescription` y `productMainImageUrl`), solicita creación del intento `-1` vía puerto de pagos y genera enlace/token firmado de invitado (`GUEST_ORDER_LINK_DAYS = 30`).
  - **Verificación**: Pruebas unitarias validando `409` sin `confirmPrice`, `422` sin stock sin crear orden ni reserva ni pasar carrito a `CHECKOUT`, y creación exitosa de orden + snapshot completo + carrito en `CHECKOUT` + intento `-1` + token de invitado.

- [x] T040 [US-11] [US-14] Implementar caso de uso `ExpireReservationsUseCase` y scheduler `ExpireReservationsScheduler` en `backend/src/modules/orders/` (depende de T008, T036, T037).
  - **Resultado esperado**: Proceso periódico que localiza órdenes `PENDING_PAYMENT` con `reservation_expires_at <= clock.now()`, bloquea fila de orden e inventario, libera la reserva (`RELEASED`) y marca la orden como `ABANDONED` sin descontar `on_hand`.
  - **Verificación**: Pruebas unitarias simulando reloj a +30 minutos verificando liberación de `reserved` y estado `ABANDONED`, y omitiendo órdenes ya `ACCEPTED` o no vencidas.

- [x] T041 [US-14] Implementar caso de uso `GetOrderStatusUseCase` (`GET /api/orders/{orderId}`) en `backend/src/modules/orders/application/` (depende de T037).
  - **Resultado esperado**: Valida propiedad del actor (`user_id` o `guest_session_id`, denegando con `403`/`404` a otros actores) y devuelve estado independiente de compra, intentos/transacciones, reserva, entrega y `unavailableSkus`, sin confirmar pagos pendientes.
  - **Verificación**: Pruebas unitarias validando acceso del dueño, rechazo de otro dueño y preservación del estado `PENDING_PAYMENT` / `ABANDONED`.

- [x] T042 [US-09] [US-10] [US-14] Implementar `CheckoutController` y `OrdersController` (`POST /api/checkout/quotes`, `POST /api/checkout/orders`, `GET /api/orders/{orderId}`) con DTOs `class-validator`, `@RequirePermissions` (`CHECKOUT_CREATE`, `ORDER_READ_OWN`) sobre `JwtPermissionsGuard` y Swagger en `backend/src/modules/orders/presentation/` (depende de T020, T038, T039, T041).
  - **Resultado esperado**: Endpoints protegidos por permisos en BD y propiedad del recurso (tanto `GUEST` dueño como `USER` dueño pueden consultar `GET /api/orders/{orderId}` incluyendo entrega si aplica), respuestas tipadas sin secretos de Wompi y mapeo exacto de códigos de error (`422`, `409`, `403`, `404`).
  - **Verificación**: Pruebas de controlador HTTP validando DTOs inválidos de contacto/entrega, acceso `GUEST` y `USER` a su orden propia y respuestas `409`/`422`/`201`.

- [x] T043 [P] [US-09] [US-10] [US-11] Escribir pruebas unitarias de cotización, checkout, snapshot histórico y expiración de reservas en `backend/src/modules/orders/**/*.spec.ts` y `backend/src/modules/inventory/**/*.spec.ts` (depende de T039, T040, T042).
  - **Resultado esperado**: Verificación automatizada de rechazo por carrito vacío, `409` sin `confirmPrice`, snapshot ante cambio posterior de catálogo, rollback ante falta de stock y expiración de reserva.
  - **Verificación**: Ejecutar `cd backend && npm test -- orders inventory` pasando todos los casos.

---

## Fase 7. Integración de pagos Wompi

**Propósito**: Integrar Wompi Sandbox (parámetros y firma SHA-256 del widget), manejo de hasta 3 intentos y cierre del widget, y procesamiento seguro e idempotente de webhooks incluyendo pagos tardíos.

- [x] T044 [US-12] [US-13] Implementar modelos de dominio (`PaymentTransaction`, `WebhookReceipt`, estados `PENDING|APPROVED|REJECTED|CANCELLED`), puertos (`PaymentGatewayPort`, `PaymentTransactionRepositoryPort`, `WebhookReceiptRepositoryPort`) y adaptadores TypeORM en `backend/src/modules/payments/` (depende de T008, T014, T015).
  - **Resultado esperado**: Persistencia transaccional de intentos (`1..3`) con referencia única `{code}-{attempt_number}` y registro de recibos por `dedup_key`.
  - **Verificación**: Pruebas de repositorio comprobando unicidad de `(order_id, attempt_number)` y `dedup_key`.

- [x] T045 [P] [US-12] [US-13] Implementar `WompiSandboxAdapter` en `backend/src/modules/payments/infrastructure/wompi-sandbox.adapter.ts` (depende de T006, T044).
  - **Resultado esperado**: Generación de parámetros del widget (`publicKey`, `currency: 'COP'`, `amountInCents`, `reference`, `signature.integrity` = SHA-256 de `reference + amountInCents + COP + WOMPI_INTEGRITY_SECRET`, `redirectUrl`) sin exponer secretos; validación en tiempo constante del checksum de webhook (`signature.properties` en orden sobre `data` + `timestamp` + `WOMPI_EVENTS_SECRET`); y método `getTransactionStatus(wompiTransactionId | reference)` para consulta directa a Wompi Sandbox API como respaldo del webhook.
  - **Verificación**: Pruebas unitarias con vectores conocidos de SHA-256 para firma de integridad, checksum de eventos Wompi (válido e inválido) y mock HTTP de consulta directa de transacción.

- [x] T046 [US-12] Implementar casos de uso `CreateInitialPaymentAttemptUseCase` y `RetryPaymentAttemptUseCase` (`POST /api/orders/{orderId}/attempts`) en `backend/src/modules/payments/application/` (depende de T036, T037, T044, T045).
  - **Resultado esperado**: Conecta el puerto usado por `CreateOrderFromCartUseCase` para intento `-1`; para intentos `2` y `3`, verifica dueño, bloquea si la orden está `ABANDONED`/`CANCELLED`/`ACCEPTED` (`409 ORDER_NOT_REOPENABLE`), si la reserva venció (`409 RESERVATION_EXPIRED`), si existe un intento `PENDING` (`409 ATTEMPT_STILL_PENDING`) o si ya hubo 3 intentos (`409 ATTEMPT_LIMIT_REACHED`); revalida stock antes de insertar intento `2` o `3` y si falta stock informa disponibilidad por SKU sin crear transacción ni consumir intento.
  - **Verificación**: Pruebas unitarias cubriendo todos los códigos `409`, revalidación fallida sin consumir intento y generación correcta de `-1`, `-2` y `-3`.

- [x] T047 [US-12] Implementar casos de uso `ClosePaymentAttemptUseCase` (`POST /api/orders/{orderId}/attempts/{attemptNumber}/close`) y `VerifyPaymentStatusUseCase` (`POST /api/orders/{orderId}/attempts/{attemptNumber}/verify`) en `backend/src/modules/payments/application/` (depende de T036, T044, T045, T046).
  - **Resultado esperado**: `ClosePaymentAttemptUseCase` valida dueño; si la transacción sigue `PENDING`, la marca `REJECTED` con `closed_by_customer = true` habilitando el siguiente intento de inmediato sin esperar 5 minutos (o cancelando la orden y liberando reserva si fue el intento `3`). `VerifyPaymentStatusUseCase` consulta a Wompi Sandbox por `wompiTransactionId` (o referencia) cuando el pago fue enviado y el webhook demora hasta `PAYMENT_WAIT_MINUTES = 5`, aplicando la misma transición idempotente de estado y actualizando `last_verified_at`.
  - **Verificación**: Pruebas unitarias de cierre inmediato en intento 1, cancelación en intento 3, y verificación manual contra Wompi mockeado devolviendo `APPROVED`/`DECLINED`/`PENDING` sin duplicar descuentos.

- [x] T048 [US-11] [US-13] Implementar caso de uso transaccional `ProcessWompiWebhookUseCase` (`POST /api/payments/wompi/webhook`) reutilizando el procesador idempotente compartido de resultados de pago en `backend/src/modules/payments/application/` (depende de T036, T037, T044, T045).
  - **Resultado esperado**:
    1. Valida checksum (`401 INVALID_WEBHOOK` sin modificar nada).
    2. Si la referencia no existe, registra recibo seguro y retorna `200` sin afectar otras compras.
    3. Verifica idempotencia con `webhook_receipts.dedup_key` (`wompiTransactionId + status + timestamp`); si existe retorna `200` sin efectos.
    4. Bloquea `order` e `inventory` por orden estable: `PENDING` sin cambio de compra; `DECLINED`/`ERROR` marca intento `REJECTED` (al 3er rechazo orden `CANCELLED` y reserva `RELEASED`); `VOIDED` marca intento y orden `CANCELLED` y libera reserva; `APPROVED` (si `inventory_deducted_at` es nulo y orden en `PENDING_PAYMENT` o `ABANDONED`) pasa orden a `ACCEPTED`, revalida stock contra `on_hand - reserved` de otras órdenes (sin contar reserva propia si ya expiró), descuenta `on_hand` una sola vez (`inventory_deducted_at`), pasa reserva `ACTIVE` a `CONFIRMED` y crea entrega en `PREPARING` solo si todos alcanzan —o guarda `unavailable_skus` sin descontar ni crear entrega automática si alguno falta—. No toca carritos `ACTIVE` posteriores porque el carrito ya pasó a `CHECKOUT` al crearse la orden. Nunca llama a reembolso automático.
  - **Verificación**: Pruebas unitarias de todos los estados Wompi, webhook duplicado, doble `APPROVED` en distintos intentos, convivencia idempotente con `VerifyPaymentStatusUseCase` y pago tardío sobre orden `ABANDONED` con y sin stock.

- [x] T049 [US-12] [US-13] Implementar `PaymentsController` y `WompiWebhookController` (`POST /api/orders/{orderId}/attempts`, `POST /api/orders/{orderId}/attempts/{attemptNumber}/close`, `POST /api/orders/{orderId}/attempts/{attemptNumber}/verify`, `POST /api/payments/wompi/webhook`) con `@RequirePermissions` (`PAYMENT_RETRY`, `PAYMENT_CLOSE`, `ORDER_VERIFY_PAYMENT`) sobre `JwtPermissionsGuard`, DTOs y Swagger en `backend/src/modules/payments/presentation/` (depende de T020, T046, T047, T048).
  - **Resultado esperado**: Rutas de intentos/verificación protegidas por permisos en BD, ruta webhook pública validada exclusivamente por checksum Wompi sin JWT, y respuestas alineadas a `contracts/http-api.md` y `contracts/wompi-webhook.md`.
  - **Verificación**: Pruebas de controlador HTTP validando `401` ante firma inválida de webhook, `200` ante duplicado/desconocido, verificación manual y parámetros de widget sin secretos.

- [x] T050 [P] [US-11] [US-12] [US-13] Escribir suite de pruebas unitarias y de contrato de pagos, intentos, verificación manual y webhooks en `backend/src/modules/payments/**/*.spec.ts` (depende de T049).
  - **Resultado esperado**: Cobertura verificada de firma SHA-256, máximo 3 intentos, referencias únicas, cierre inmediato del widget sin espera de 5 min, verificación directa contra Wompi tras espera, rechazo de reapertura de `ABANDONED`, `VOIDED`, webhook duplicado e inválido `401`, y pago tardío con y sin stock (sin entrega automática).
  - **Verificación**: Ejecutar `cd backend && npm test -- payments` con 100 % de casos en verde.

---

## Fase 8. Entregas e historial de compras

**Propósito**: Registrar y avanzar entregas automáticas de compras aceptadas, exponer historial privado de usuario y habilitar la consulta segura de compras de invitado mediante token firmado HMAC.

- [x] T051 [US-15] Implementar modelo de dominio `Delivery` (`PREPARING|SHIPPED|DELIVERED`), `DeliveryRepositoryPort`, `TypeOrmDeliveryRepository` y caso de uso `CreateDeliveryUseCase` (y conectarlo al puerto invocado al pasar a `ACCEPTED` con inventario descontado) en `backend/src/modules/deliveries/` (depende de T008, T014, T015, T048).
  - **Resultado esperado**: Toda compra que pasa a `ACCEPTED` con `inventory_deducted_at` válido (`unavailable_skus` vacío) crea una única entrega (`order_id` único) en `PREPARING` copiando datos del snapshot de la orden y programando `next_transition_at = now + 30 minutos`; si hubo `unavailable_skus` sin stock descontado, no crea entrega automática.
  - **Verificación**: Pruebas unitarias comprobando creación idempotente de entrega solo para órdenes `ACCEPTED` con stock descontado y omisión cuando existan `unavailable_skus`.

- [x] T052 [US-15] Implementar caso de uso `AdvanceDeliveriesUseCase` y scheduler `AdvanceDeliveriesScheduler` (ejecución cada minuto) en `backend/src/modules/deliveries/` (depende de T051).
  - **Resultado esperado**: Avanza entregas con `next_transition_at <= clock.now()` de `PREPARING` → `SHIPPED` (+30 min) y `SHIPPED` → `DELIVERED` (`next_transition_at = null`), sin integración de transportadoras.
  - **Verificación**: Pruebas unitarias simulando el reloj a +30 y +60 minutos comprobando las dos transiciones y ausencia de cambio antes de 30 minutos.

- [x] T053 [P] [US-15] Implementar caso de uso `ListUserOrdersUseCase` y el endpoint `GET /api/orders` protegido por `JwtPermissionsGuard` (`ORDER_LIST_OWN` exclusivo `USER`) en `backend/src/modules/orders/` (depende de T020, T037, T042, T051).
  - **Resultado esperado**: Listado exclusivo de compras del `user_id` autenticado (devolviendo `[]` si no hay compras), junto al detalle en `GET /api/orders/{orderId}` (`ORDER_READ_OWN`) con snapshot completo de contacto/dirección, ítems (SKU, nombre, descripción, imagen principal, precios) y entrega, bloqueando con `403` tokens `GUEST` en `/api/orders` y con `403`/`404` compras ajenas.
  - **Verificación**: Pruebas HTTP verificando aislamiento entre usuarios, rechazo de `GUEST` en listado `GET /api/orders` y listado vacío sin errores.

- [x] T054 [P] [US-16] Implementar `GuestOrderTokenService` (firma y verificación HMAC en tiempo constante de `order.id` + `guest_access_expires_at` configurable `GUEST_ORDER_LINK_DAYS = 30`), caso de uso `GetGuestOrderByTokenUseCase` y endpoint público `GET /api/guest-orders/{token}` en `backend/src/modules/orders/` (depende de T006, T037, T051).
  - **Resultado esperado**: Generación del enlace/token independiente del JWT de invitado; consulta válida muestra solo esa compra y su entrega sin revelar datos ante tokens manipulados o expirados (`401`/`403`/`404`) y sin vincular compras a cuentas por correo.
  - **Verificación**: Pruebas verificando token válido, token expirado (>30 días), token alterado y que un registro posterior con el mismo email no asocia la compra al usuario.

- [x] T055 [P] [US-15] [US-16] Escribir pruebas unitarias de entregas, historial de usuario y consulta segura de invitado en `backend/src/modules/deliveries/**/*.spec.ts` y `backend/src/modules/orders/**/*.spec.ts` (depende de T052, T053, T054).
  - **Resultado esperado**: Cobertura de progresión de entrega cada 30 min, acceso exclusivo a historial propio y verificación estricta del token HMAC de invitado.
  - **Verificación**: Ejecutar `cd backend && npm test -- deliveries orders` pasando todos los casos.

---

## Fase 9. Frontend e integración

**Propósito**: Construir la SPA Vue 3 (Vuex 4, PrimeVue 4, Tailwind, SCSS SMACSS, Axios) integrada contra los contratos estables del backend, incluyendo recuperación de estado tras recargar y el Widget Checkout Web oficial de Wompi.

- [x] T056 Configurar cliente Axios (`frontend/src/shared/api/http-client.ts`) con interceptor de petición (`Authorization: Bearer`) e interceptor de respuesta (`X-Renewed-Access-Token` y normalización de `{ code, message, details }`) (depende de T003, T022).
  - **Resultado esperado**: Renovación automática y transparente del token de invitado desde la cabecera `X-Renewed-Access-Token` y errores tipados uniformes para vistas/stores.
  - **Verificación**: Pruebas unitarias con mock de Axios verificando inyección de Bearer, reemplazo de token ante `X-Renewed-Access-Token` y manejo de `401`/`409`/`422`.

- [x] T057 [P] Implementar los módulos de store Vuex 4 (`session`, `cartView`, `checkoutView` en `frontend/src/store/`) con almacenamiento seguro del token/tipo de sesión: `USER` en memoria/`sessionStorage`, `GUEST` en `localStorage` con expiración, y CSP estricta (depende de T003, T056).
  - **Resultado esperado**: Vuex gestiona solo estado visual y token vigente; no calcula totales ni inventa disponibilidad ni almacena `PAN`/`CVV`; al recargar rehidrata la sesión y consulta al backend. El token `USER` no se persiste en `localStorage`; ningún token viaja en la URL ni en logs.
  - **Verificación**: Pruebas unitarias de stores verificando mutaciones/acciones, almacenamiento seguro por tipo de sesión, expiración del token `GUEST`, ausencia de lógica de precios o datos de tarjeta y ausencia de tokens en URL/logs.

- [x] T058 [P] Configurar Vue Router (`frontend/src/app/router.ts`) con rutas para catálogo, detalle por SKU, carrito, checkout, resultado de pago, login, registro, perfil, historial, detalle de compra y consulta de invitado por token, con navigation guards para rutas `USER` (depende de T003, T057).
  - **Resultado esperado**: Navegación SPA completa bloqueando vistas privadas sin sesión `USER` válida.
  - **Verificación**: Pruebas de navegación comprobando redirección a login cuando un visitante o `GUEST` intenta acceder a `/orders` o `/profile`.

- [x] T059 [P] Implementar layout responsive, estilos SCSS SMACSS, asset local predeterminado (`frontend/src/assets/default-product.svg`) y componentes compartidos PrimeVue 4 (`AppHeader`, `ProductImageFallback`, `EmptyState`, `LoadingOverlay`, `ErrorBanner`, `OrderStatusBadge`) en `frontend/src/shared/components/` y `frontend/src/shared/styles/` (depende de T003).
  - **Resultado esperado**: Interfaz accesible (navegación por teclado, etiquetas claras, contraste legible), responsive y con fallback automático a la imagen predeterminada cuando no existan imágenes o falle la carga de una URL.
  - **Verificación**: Pruebas de componentes verificando que `@error` en `<img>` o lista vacía de imágenes renderice la imagen predeterminada sin elemento roto.

- [x] T060 [US-01] [US-02] [US-03] Implementar servicio de catálogo (`catalog.service.ts`) y vistas `CatalogListView.vue` y `ProductDetailView.vue` en `frontend/src/modules/catalog/` (depende de T027, T056, T058, T059).
  - **Resultado esperado**: Catálogo mostrando nombre, descripción, precio COP, disponibilidad, SKU e imagen principal (o predeterminada); detalle mostrando SKU distinto de ID interno, galería completa, selector de cantidad validado y botón deshabilitado cuando está agotado; estado vacío y manejo de producto inexistente `404`.
  - **Verificación**: Pruebas de componentes y recorrido manual contra API validando listado, detalle con varias imágenes, producto sin imágenes y producto agotado.

- [x] T061 [US-04] [US-05] [US-08] Implementar servicio de identidad (`identity.service.ts`) y vistas `LoginView.vue`, `RegisterView.vue` y `ProfileView.vue` en `frontend/src/modules/identity/` (depende de T022, T034, T056, T057, T058).
  - **Resultado esperado**: Inicio transparente de sesión de invitado al interactuar si no hay sesión; login y registro enviando el JWT `GUEST` actual en `Authorization: Bearer` (vía interceptor Axios) para disparar transferencia de carrito y mostrando notificación del resultado (ítems transferidos y omitidos); edición de perfil y cierre de sesión limpiando token local.
  - **Verificación**: Pruebas de integración de vistas verificando transferencia vía `Authorization: Bearer` sin modal de confirmación previa y aviso de ítems retirados.

- [x] T062 [US-06] [US-07] Implementar servicio de carrito (`cart.service.ts`) y vista `CartView.vue` en `frontend/src/modules/cart/` (depende de T034, T056, T057, T058, T059).
  - **Resultado esperado**: Agregar, modificar cantidades, eliminar líneas y visualizar subtotal calculado por backend (sin envío ni cargos base), SKU e imagen (o predeterminada) por línea, y recuperación íntegra del carrito tras refrescar el navegador mientras el token siga vigente.
  - **Verificación**: Pruebas de componente y flujo en navegador recargando la página (`F5`) y comprobando sincronización desde `GET /api/cart`.

- [ ] T063 [US-09] [US-10] Implementar servicio de checkout (`checkout.service.ts`), validaciones y vista `CheckoutView.vue` en `frontend/src/modules/checkout/` (depende de T042, T056, T057, T058, T059, T062).
  - **Resultado esperado**: Captura validada de datos de contacto y entrega (`Customer`), ejecución de `POST /checkout/quotes`, bloqueo y solicitud de confirmación explícita cuando `priceChanged === true`, rechazo claro ante `blockedSkus` o carrito vacío, y creación de orden (`POST /checkout/orders`).
  - **Verificación**: Pruebas de componente simulando respuesta `409 PRICE_CONFIRMATION_REQUIRED` y `422 PRODUCT_UNAVAILABLE` comprobando bloqueo hasta confirmar precio nuevo.

- [x] T064 [US-12] [US-13] Integrar el Widget Checkout Web oficial de Wompi en `frontend/src/modules/checkout/wompi-widget.service.ts` y conectarlo a `CheckoutView.vue` / `OrderResultView.vue` (depende de T049, T063).
  - **Resultado esperado**: Carga dinámica del script oficial de Wompi Sandbox usando únicamente `publicKey`, `currency`, `amountInCents`, `reference`, `signature.integrity` y `redirectUrl` recibidos del backend; cero formularios de tarjeta propios; captura de cierre del widget llamando a `POST .../close` permitiendo generar nuevo intento de inmediato sin esperar 5 min; y botón de reintento (`POST .../attempts`) mostrando disponibilidad por SKU si falla stock.
  - **Verificación**: Pruebas con mock del objeto global `WidgetCheckout` verificando parámetros pasados, llamada a `/close` al cerrar sin pago con reintento inmediato y bloqueo ante `ABANDONED`/`ATTEMPT_LIMIT_REACHED`.

- [x] T065 [US-14] Implementar vista `OrderResultView.vue` en `frontend/src/modules/orders/` conectada a `GET /api/orders/{orderId}`, `POST /api/orders/{orderId}/attempts/{attemptNumber}/verify` y `GET /api/guest-orders/{token}` (depende de T042, T049, T054, T056, T058, T064).
  - **Resultado esperado**: Al volver de la redirección de Wompi o recargar la página, consulta el estado guardado en backend (sin confirmar pago por query params de retorno), muestra espera controlada de hasta 5 minutos con polling mientras esté `PENDING_PAYMENT` y habilita el botón **"Volver a verificar el pago"** (`POST .../verify` enviando `wompiTransactionId` si llegó en `?id=`) para consultar el estado real en Wompi si el webhook no responde; muestra `ACCEPTED` (y aviso de `unavailableSkus` sin entrega automática si ocurrió pago tardío sin stock), `ABANDONED`, `CANCELLED` y exhibe al invitado su enlace firmado persistente de seguimiento.
  - **Verificación**: Pruebas simulando retorno de Wompi con `?id=`, espera/verificación manual mediante botón "Volver a verificar el pago" y transición posterior a `ACCEPTED` vía backend.

- [x] T066 [US-15] [US-16] Implementar servicio de órdenes (`orders.service.ts`) y vistas `OrderHistoryView.vue`, `OrderDetailView.vue` y `GuestOrderLookupView.vue` en `frontend/src/modules/orders/` (depende de T053, T054, T056, T058, T059).
  - **Resultado esperado**: Historial propio de usuario con estado vacío si no hay compras, detalle histórico con SKUs/precios aplicados y barra/badge de estado de entrega (`PREPARING`, `SHIPPED`, `DELIVERED`), y vista pública `/guest-orders/:token` con manejo seguro de token inválido o expirado.
  - **Verificación**: Pruebas de vistas verificando renderizado de historial vacío, detalle de entrega y mensaje controlado ante token de invitado expirado.

- [x] T067 [P] [US-01..US-16] Completar pruebas unitarias y de componentes en `frontend/tests/` para stores Vuex, interceptors Axios, componentes compartidos y flujos de catálogo, carrito, checkout, widget Wompi y recuperación de estado (depende de T056–T066).
  - **Resultado esperado**: Suite Jest de frontend cubriendo reglas críticas de UI (imagen predeterminada, cero cálculos de totales en Vuex, renovación de token, confirmación de cambio de precio y cierre del widget).
  - **Verificación**: Ejecutar `cd frontend && npm test` verificando que todas las suites pasen.

---

## Fase 10.2. Diseño responsive y Mobile First

**Propósito**: Garantizar que todas las vistas de la aplicación se adapten correctamente a móviles (iPhone SE 2020, viewport 375 × 667 px), tablets y escritorio, sin desbordamiento horizontal y con controles táctiles utilizables.

- [ ] T098 [P] Configurar breakpoints y variables SCSS/Mobile First en `frontend/src/shared/styles/`. Definir `$mobile-first` y `$tablet` y `$desktop` en `tailwind.config.js` y usar `sm`, `md`, `lg`, `xl` utilities en todos los componentes PrimeVue y SCSS.
  - **Resultado esperado**: Utilidades `sm:`, `md:`, `lg:`, `xl:` aplicables y coherentes; variables SCSS `$mobile-first` usada para mezclar estilos.
  - **Verificación**: Revisar que `npm run lint` no informe sobre variables no definidas y que el archivo `tailwind.config.js` contenga los breakpoints definidos.

- [ ] T099 [P] Adaptar navegación responsive: menú hamburguesa en móvil (`primevue/menu` con `mode="overlay"`), drawer en tablets y barra horizontal en escritorio. Utilizar `v-show`/`v-if` con `useMediaQuery` de Vue 3 o clases `sm:block`/`md:block`.
  - **Resultado esperado**: Al reducir el viewport a 375 px el menú se oculta y muestra ícono de hamburguesa; al ampliar a 1024 px la barra se muestra horizontal.
  - **Verificación**: Reducir el viewport del navegador a 375 × 667 px y 1024 × 768 px y verificar comportamiento visual.

- [ ] T100 [P] Adaptar componentes de catálogo y tarjetas para móvil: `ProductCard` y `CatalogList` deben usar `grid-cols-1` en móvil, `grid-cols-2` en `md`, y `grid-cols-3` en `lg`. Las imágenes deben tener `max-width:100%; height:object-fit:cover`. Los títulos deben truncarse con `line-clamp-2` en móvil.
  - **Resultado esperado**: En viewport de iPhone SE se muestra una tarjeta por fila; al ampliar se muestran 2 o 3 tarjetas.
  - **Verificación**: Inspeccionar el renderizado en las tres resoluciones y confirmar distribución.

- [ ] T101 [P] Adaptar vista de detalle de producto y carrito con imágenes reales: `ProductDetailView.vue` y `CartView.vue` deben pasar `mainImageUrl` a `ProductImageFallback` y asegurar `object-fit:cover` y `background-size:cover`. Los botones de “Añadir al carrito” deben mantener `cursor-pointer` y `min-height:44px`.
  - **Resultado esperado**: En móvil la imagen cubre la tarjeta sin desbordes; el botón es táctil.
  - **Verificación**: Inspeccionar en el navegador el viewport de iPhone SE y comprobar que la imagen no se corta.

- [ ] T102 [P] Adaptar formularios de cliente y entrega para móvil: etiquetas bloque (`label` como `block`), inputs con `min-width:0`, grupos con `space-y-2`, botones con `min-height:44px` y `min-width:44px`. Añadir `autocomplete` y `spellcheck="false"` donde proceda. Usar `meta viewport` ya incluido en `index.html`.
  - **Resultado esperado**: Formularios completables sin que los campos queden ocultos detrás del teclado; botones táctiles adecuados.
  - **Verificación**: Probar llenado del formulario en viewport de iPhone SE y confirmar que el teclado no cubre campos críticos.

- [ ] T103 [P] Probar layout en iPhone SE viewport y asegurar ausencia de scroll horizontal no intencional: usar las herramientas de desarrollo del navegador (Chrome DevTools → Device Toolbar) para simular iPhone SE (2020) y verificar que `body {overflow-x:hidden}` no sea necesario y que todo el contenido se ajusta. Además, ejecutar `npm run lint` y `npm test` en ese contexto.
  - **Resultado esperado**: No hay barra de desplazamiento horizontal; todos los elementos están dentro del viewport.
  - **Verificación**: Abrir Chrome DevTools, seleccionar iPhone SE (2020) e inspeccionar `scrollWidth`, `overflow-x` y los límites de los componentes.

## Fase 10. Pruebas y calidad

**Propósito**: Validar concurrencia real en PostgreSQL, flujo end-to-end completo, cobertura superior al 80 %, seguridad OWASP y accesibilidad.

- [ ] T068 Implementar pruebas de integración contra PostgreSQL real (Docker) en `backend/test/integration/` (depende de T015, T043, T050, T055).
  - **Resultado esperado**: Verificación real en PostgreSQL de: (a) dos checkouts concurrentes sobre la última unidad disponible -> exactamente 1 compra reservada y cero sobreventa; (b) múltiples carritos históricos `CHECKOUT`/`REPLACED` por usuario con unicidad parcial de un solo `ACTIVE`; (c) expiración real de reserva liberando `reserved` y pasando orden a `ABANDONED`; (d) restricción única `(order_id, attempt_number)` para `-1/-2/-3`; (e) deduplicación real en `webhook_receipts` ante notificaciones repetidas y pago tardío (sin entrega si faltó stock); (f) autorización desde tabla `identity_permissions` e invalidación real de JWT tras `logout`.
  - **Verificación**: Ejecutar `cd backend && npm run test:integration` contra el contenedor PostgreSQL con 100 % de éxito.

- [ ] T069 Implementar pruebas end-to-end (E2E) del flujo completo de compra en `backend/test/e2e/` cubriendo los 13 escenarios de `specs/001-checkout-platform/quickstart.md` (depende de T055, T068).
  - **Resultado esperado**: Validación automática punta a punta de catálogo, sesión de invitado y renovación, login/registro con transferencia de carrito vía `Authorization: Bearer`, cambio de precio `409`, checkout pasando carrito a `CHECKOUT` con snapshot completo de orden/ítems e intento `-1`, cierre de widget con reintento inmediato + intentos `-2`/`-3` + cancelación al tercer rechazo, verificación manual por `wompiTransactionId` tras espera sin webhook, vencimiento a `ABANDONED`, webhook tardío `APPROVED` con/sin stock, redirección sin confirmación, entrega `PREPARING → SHIPPED → DELIVERED`, historial de usuario y consulta por token HMAC de invitado.
  - **Verificación**: Ejecutar `cd backend && npm run test:e2e` y comprobar que los 13 escenarios pasen íntegramente.

- [ ] T070 Ejecutar análisis de cobertura global y crítica en `backend/` y `frontend/` verificando superación del umbral > 80 % (depende de T023, T029, T035, T043, T050, T055, T067, T068, T069).
  - **Resultado esperado**: Cobertura superior al 80 % en statements, branches, functions y lines en ambos proyectos, con cobertura exhaustiva en módulos de inventario, pagos, webhook, autenticación, carrito y transferencia.
  - **Verificación**: Ejecutar `cd backend && npm test -- --coverage` y `cd frontend && npm test -- --coverage` y revisar reportes generados.

- [ ] T071 [P] Realizar auditoría de seguridad OWASP y cumplimiento de Constitución en `backend/` y `frontend/` (depende de T049, T054, T065).
  - **Resultado esperado**: Confirmación de cero secretos en código/repositorio/frontend/logs, cero almacenamiento de `PAN`/`CVV`, validación de DTOs en bordes, comparación en tiempo constante de firmas/HMAC, autorización estricta `GUEST` vs `USER` e imposibilidad de leer recursos ajenos o vincular compras por correo.
  - **Verificación**: Checklist de auditoría documentado junto con pruebas negativas de autorización (`401`/`403`/`404`) ejecutadas y aprobadas.

- [ ] T072 [P] Verificar accesibilidad básica y diseño responsive en todas las vistas de `frontend/` (depende de T060–T066).
  - **Resultado esperado**: Navegación funcional por teclado en catálogo, carrito, checkout y autenticación, etiquetas asociadas a controles de formulario, contraste legible y ausencia de desbordamientos en móvil (`375px`) y escritorio (`1280px`).
  - **Verificación**: Inspección manual/automatizada de vistas clave comprobando tabulación, `label`/`aria-*` y layout responsive.

---

## Fase 10.1. Endurecimiento de seguridad

**Propósito**: Implementar y verificar los requisitos SEC de la especificación y la sección 8 de la Constitución: Argon2id, sesiones endurecidas, controles de abuso, seguridad del webhook, auditoría, infraestructura y pruebas de seguridad.

- [ ] T078 [P] Implementar `SecurityConfig` y validación de entorno (`ARGON2_*`, `JWT_ISSUER`, `JWT_AUDIENCE`, `JWT_ALGORITHM`, `JWT_USER_TTL`, `JWT_GUEST_TTL`, `THROTTLE_*`, `BODY_LIMIT`, `CORS_ORIGINS`, `TRUST_PROXY`) en `backend/src/shared/config/security.config.ts` y `backend/src/shared/config/env.validation.ts` (depende de T006).
  - **Resultado esperado**: Arranque fallido si faltan o son inválidos los parámetros de seguridad; allowlist de algoritmos y orígenes.
  - **Verificación**: Pruebas unitarias de validación de entorno con valores válidos e inválidos.

- [ ] T079 [P] Aplicar Helmet con CSP y headers de seguridad, CORS con allowlist, límites de cuerpo y `trust proxy` en `backend/src/main.ts` (depende de T078).
  - **Resultado esperado**: Headers de seguridad presentes; CORS restringido; `413` ante cuerpos mayores a `BODY_LIMIT`.
  - **Verificación**: Pruebas e2e/curl de headers, CORS y body limit.

- [ ] T080 [P] Configurar `ValidationPipe` global (`whitelist`, `forbidNonWhitelisted`, `transform`) y mapeo de errores `400`, `413` y `429` en `backend/src/shared/errors/` (depende de T010, T078).
  - **Resultado esperado**: DTOs estrictos, campos no permitidos rechazados y errores genéricos sin stack ni secretos.
  - **Verificación**: Pruebas de validación con campos extra, tipos incorrectos y respuestas de error normalizadas.

- [ ] T081 [P] Implementar rate limiting con `@nestjs/throttler` y guards específicos para login, registro, recuperación, checkout y webhook en `backend/src/shared/security/` (depende de T078).
  - **Resultado esperado**: Límites por IP y por identidad; `429` con `Retry-After`.
  - **Verificación**: Pruebas de ráfaga de peticiones verificando `429` y ausencia de efectos secundarios.

- [ ] T082 [P] Implementar `Argon2PasswordHasher` (Argon2id) y `PasswordPolicyValidator` en `backend/src/modules/identity/infrastructure/` y `backend/src/modules/identity/application/` (depende de T016, T017).
  - **Resultado esperado**: Hash `$argon2id$` con parámetros configurables; política de 12 a 128 caracteres y rechazo de contraseñas comunes.
  - **Verificación**: Pruebas de hash/verify, salt único, parámetros y política.

- [ ] T083 [P] Implementar `ChangePasswordUseCase`, `RequestPasswordResetUseCase` y `ResetPasswordUseCase` con token de 32 bytes, hash en BD, un solo uso, 30 minutos y revocación por `token_version` en `backend/src/modules/identity/application/use-cases/` (depende de T018, T082).
  - **Resultado esperado**: Cambio y recuperación seguros; respuestas genéricas sin enumeración; revocación de sesiones.
  - **Verificación**: Pruebas de token usado/expirado, un solo uso, revocación y no enumeración.

- [ ] T084 [P] Endurecer `JwtTokenService` y el guard: `issuer`, `audience`, allowlist `HS256`/`RS256`, TTL USER 15m, GUEST 7d, `tokenVersion` y rechazo de `alg: none` en `backend/src/modules/identity/` (depende de T017, T020).
  - **Resultado esperado**: Tokens inválidos, expirados o revocados rechazados; claims obligatorios.
  - **Verificación**: Pruebas negativas de firma, issuer, audience, algoritmo, expiración y versión.

- [ ] T085 [P] Ajustar el frontend para almacenamiento seguro de tokens (`USER` en memoria/`sessionStorage`, `GUEST` en `localStorage` con expiración), CSP y ausencia de tokens en URL/logs en `frontend/src/store/session/` y `frontend/src/shared/api/http-client.ts` (depende de T056, T057).
  - **Resultado esperado**: Rehidratación segura; token USER no persistido en `localStorage`; sin fugas en URL/logs.
  - **Verificación**: Pruebas de stores e interceptores verificando almacenamiento por tipo y ausencia de tokens en URL/logs.

- [ ] T086 [P] Implementar `AuditLog` (entidad, repositorio y servicio) y registrar eventos de identidad, checkout, pagos, webhooks y accesos denegados sin PII ni secretos en `backend/src/shared/audit/` (depende de T010, T015).
  - **Resultado esperado**: Trazabilidad con `correlationId`, actor, evento, resultado y timestamp; retención configurable.
  - **Verificación**: Pruebas de persistencia y de ausencia de secretos/PII en `metadata`.

- [ ] T087 [P] Endurecer `ProcessWompiWebhookUseCase` y `WompiWebhookController`: checksum en tiempo constante, validación de `reference`/`amount_in_cents`/`currency`, replay/idempotencia y respuestas `400`/`401`/`200` en `backend/src/modules/payments/` (depende de T048, T049).
  - **Resultado esperado**: Webhook inválido rechazado; discrepancia de monto/moneda/referencia auditada; duplicados sin efectos.
  - **Verificación**: Pruebas de firma inválida, monto/moneda/referencia alterados, replay y referencia desconocida.

- [ ] T088 [P] Implementar bloqueo temporal de cuenta (`failed_login_attempts`, `locked_until`) y respuestas genéricas anti-enumeración en `backend/src/modules/identity/application/use-cases/` (depende de T018, T082).
  - **Resultado esperado**: 5 intentos fallidos bloquean 15 minutos; login/registro/recuperación no revelan existencia de cuentas.
  - **Verificación**: Pruebas de bloqueo, desbloqueo y mensajes genéricos.

- [ ] T089 [P] Añadir pruebas de seguridad de autenticación (Argon2id, política, rate limit, JWT, recuperación y revocación) en `backend/src/modules/identity/**/*.spec.ts` y `backend/test/security/` (depende de T082, T083, T084, T088).
  - **Resultado esperado**: Cobertura de los controles de identidad y sesión.
  - **Verificación**: `cd backend && npm test -- security identity` en verde.

- [ ] T090 [P] Añadir pruebas de seguridad de API (Helmet, CORS, body limits, DTO whitelist, errores genéricos, `429`/`413`) en `backend/test/security/` (depende de T079, T080, T081).
  - **Resultado esperado**: Controles de borde verificados.
  - **Verificación**: Suite de seguridad de API en verde.

- [ ] T091 [P] Añadir pruebas de contrato del webhook (firma inválida, monto/moneda/referencia, replay, referencia desconocida) en `backend/test/contracts/` (depende de T087).
  - **Resultado esperado**: Contrato del webhook verificado.
  - **Verificación**: Suite de contratos en verde.

- [ ] T092 [P] Configurar contenedores no root, sistema de archivos de solo lectura cuando aplique, health checks y `.dockerignore` sin secretos en `backend/Dockerfile`, `frontend/Dockerfile` y `docker-compose*.yml` (depende de T005, T073).
  - **Resultado esperado**: Imágenes sin secretos y con usuario no root.
  - **Verificación**: `docker compose build` y revisión de `docker inspect`/`docker history`.

- [ ] T093 [P] Añadir escaneo de dependencias e imágenes en CI (`npm audit`, Trivy o equivalente) y política de bloqueo de vulnerabilidades críticas en `.github/workflows/security.yml` (depende de T004, T073).
  - **Resultado esperado**: Pipeline de seguridad reproducible.
  - **Verificación**: Ejecución local del escaneo y revisión del workflow.

- [ ] T094 [P] Documentar seguridad en `README.md`, `quickstart.md`, `contracts/http-api.md`, `contracts/wompi-webhook.md` y `.env.example` sin secretos (depende de T075, T076).
  - **Resultado esperado**: Variables, límites, políticas y validaciones documentadas en español.
  - **Verificación**: Revisión de documentación y ausencia de secretos.

- [ ] T095 [P] Ejecutar auditoría OWASP final y checklist de seguridad; corregir hallazgos en `backend/` y `frontend/` (depende de T089, T090, T091, T093).
  - **Resultado esperado**: Hallazgos críticos/altos cerrados o documentados con excepción aprobada.
  - **Verificación**: Checklist firmado y pruebas de seguridad en verde.

- [ ] T096 [P] Verificar ausencia de secretos en repositorio, imágenes, logs y frontend; ejecutar `git grep` de patrones sensibles y revisar `.gitignore` (depende de T092, T094).
  - **Resultado esperado**: Cero secretos versionados o embebidos.
  - **Verificación**: `git grep` sin coincidencias y revisión de artefactos.

- [ ] T097 [P] Validar recuperación de contraseña, rate limiting, headers y webhook E2E según `quickstart.md` (depende de T083, T087, T095).
  - **Resultado esperado**: Controles de seguridad verificados en un entorno limpio.
  - **Verificación**: Evidencia de los 10 pasos de "Validación de seguridad" de `quickstart.md`.

---

## Fase 11. Despliegue y documentación

**Propósito**: Empaquetar artefactos productivos, configurar la topología AWS de bajo costo, completar Swagger y README en español, y validar la guía de arranque de principio a fin.

- [ ] T073 Ajustar y probar la construcción productiva de imágenes Docker y proxy inverso TLS en `backend/Dockerfile`, `frontend/Dockerfile` (o build estático) y `docker-compose.prod.yml` (depende de T069, T070, T071).
  - **Resultado esperado**: Contenedores optimizados multi-stage para API NestJS + PostgreSQL + proxy inverso con HTTPS y health check `GET /api/health`, sin secretos embebidos en las imágenes.
  - **Verificación**: Validar `docker compose -f docker-compose.prod.yml config`, compilar las imágenes mediante `infra/scripts/deploy-ec2.sh` y levantar el stack en EC2 comprobando `GET /api/health` y migraciones. La configuración de Compose ya es válida; la ejecución completa queda pendiente del entorno AWS/Docker.

- [x] T074 [P] Documentar y preparar la configuración de despliegue AWS de bajo costo en `docs/deployment-aws.md` e `infra/` (depende de T073).
  - **Resultado esperado**: Procedimiento reproducible y scripts/plantillas para desplegar la SPA estática en **S3 + CloudFront (HTTPS)** y el backend + PostgreSQL + proxy inverso en una **instancia EC2 pequeña con Docker Compose**, inyección de secretos por entorno / SSM Parameter Store, y configuración de la URL HTTPS del API (no del bucket) en el webhook de Wompi Sandbox.
  - **Verificación**: Revisar que la topología coincida con `research.md` (sin Fargate, ALB ni RDS en el diseño inicial) y validar los comandos de despliegue/sincronización S3 y arranque EC2.

- [ ] T075 [P] Completar y auditar la documentación Swagger/OpenAPI en `backend/src/` verificando esquemas `BearerAuth` (`GUEST`/`USER`), DTOs, ejemplos y respuestas de error (`401`, `403`, `404`, `409`, `422`) y contrato del webhook en `/api/docs` (depende de T022, T027, T034, T042, T049, T053, T054).
  - **Resultado esperado**: Especificación OpenAPI completa, consistente con `contracts/http-api.md` y `contracts/wompi-webhook.md`.
  - **Verificación**: Levantar backend, abrir `http://localhost:3000/api/docs` y comprobar todos los endpoints, esquemas de seguridad y códigos de respuesta.

- [ ] T076 [P] Redactar el archivo `README.md` en la raíz del repositorio completamente en español (depende de T073, T074, T075).
  - **Resultado esperado**: Documentación clara de arquitectura (Clean Architecture, Hexagonal, ROP, SMACSS/Vuex), stack tecnológico, modelo de datos, variables de entorno (sin secretos), ejecución local con Docker, seeders, pruebas con cobertura > 80 %, Swagger y despliegue en AWS.
  - **Verificación**: Validar que toda la documentación esté en español y que cada comando documentado coincida con `package.json` y `quickstart.md`.

- [ ] T077 Ejecutar la validación integral de `specs/001-checkout-platform/quickstart.md` en un entorno limpio (depende de T073, T075, T076).
  - **Resultado esperado**: Arranque desde cero de PostgreSQL, ejecución de `migration:run`, ejecución doble e idempotente de `npm run seed`, respuesta positiva de `curl -s http://localhost:3000/api/health`, acceso a Swagger `/api/docs`, ejecución de `npm test -- --coverage` (> 80 %) en `backend/` y `frontend/`, y comprobación de los 13 escenarios funcionales.
  - **Verificación**: Registrar evidencia de salida exitosa de comandos, cobertura > 80 % y cumplimiento de `SC-001` a `SC-016`.

---

## Dependencias y orden de ejecución

### Dependencias críticas entre fases

```text
Fase 1 (T001-T006)
  └──► Fase 2 (T007-T015) [BLOQUEANTE: esquema DB, Clean Architecture, ROP y errores]
         ├──► Fase 3 (T016-T023) [Autenticación, Guest/User JWT, Guards]
         └──► Fase 4 (T024-T029) [Catálogo, SKU, Imágenes, Inventario, Seeders]
                ├──► Fase 5 (T030-T035) [Carrito + Transferencia en Login (requiere Fase 3 y 4)]
                │      └──► Fase 6 (T036-T043) [Checkout, Cotización, Reservas atómicas (requiere Fase 4 y 5)]
                │             └──► Fase 7 (T044-T050) [Wompi Sandbox, Intentos y Webhooks (requiere Fase 6)]
                │                    └──► Fase 8 (T051-T055) [Entregas, Historial y Token invitado (requiere Fase 3, 6 y 7)]
                └──► Fase 9 (T056-T067) [Frontend SPA: arranque temprano de T056-T060 tras Fase 3/4; cierre de T063-T066 tras contratos de Fase 6-8]
                       └──► Fase 10 (T068-T072) [Integración PostgreSQL real, E2E, Cobertura >80%, OWASP, A11y]
                              └──► Fase 10.1 (T078-T097) [Argon2id, JWT, rate limiting, webhook, auditoría, pruebas de seguridad]
                                     └──► Fase 11 (T073-T077) [Docker prod, AWS, Swagger, README, Validación quickstart]
```

### Oportunidades de paralelización

- **En Fase 1**: `T002` (NestJS), `T003` (Vue 3), `T004` (ESLint/Jest) y `T005` (Docker) avanzan en paralelo tras `T001`.
- **En Fase 2**: `T008` (arquitectura modular), `T009` (ROP), `T010` (errores) y las definiciones de entidades `T011`–`T014` avanzan en paralelo antes de `T015` (migración inicial).
- **Entre Fase 3 y Fase 4**: Una vez completada la Fase 2, **Autenticación (`T016`–`T023`)** y **Catálogo/Inventario (`T024`–`T029`)** pueden ejecutarse completamente en paralelo.
- **Integración Frontend temprana (Fase 9)**: `T056` (Axios), `T057` (Vuex), `T058` (Router), `T059` (Layout/SMACSS/Fallback) y `T060` (Vistas de catálogo) pueden iniciarse en paralelo tan pronto concluyan las Fases 3 y 4, sin esperar al cierre de la Fase 8.
- **Cierre (Fase 10, 10.1 y 11)**: `T071` (seguridad OWASP) y `T072` (accesibilidad/responsive) corren en paralelo; en Fase 10.1, `T078`–`T081`, `T082`–`T085`, `T086`–`T088`, `T089`–`T091` y `T092`–`T097` pueden agruparse por dependencia. En Fase 11, `T074` (AWS), `T075` (Swagger) y `T076` (README) pueden redactarse en paralelo antes de `T077` (validación final).

---

## Trazabilidad por Historia de Usuario y Requisitos Funcionales

### Cobertura de Historias de Usuario (`spec.md`)

| Historia | Prioridad | Tareas asociadas |
|----------|-----------|------------------|
| **US-01** Consultar catálogo y detalle | P1 | T024, T025, T026, T027, T028, T029, T060, T067, T069 |
| **US-02** Visualizar SKU e imágenes | P1 | T024, T026, T027, T028, T029, T060, T067, T069 |
| **US-03** Gestionar productos sin imágenes | P2 | T024, T026, T027, T028, T029, T059, T060, T062, T067, T069 |
| **US-04** Crear y recuperar sesión de invitado | P1 | T016, T017, T019, T020, T022, T023, T056, T057, T061, T067, T069 |
| **US-05** Registrarse e iniciar sesión como usuario | P1 | T016, T017, T018, T020, T021, T022, T023, T058, T061, T067, T068, T069, T082, T083, T084, T088, T089 |
| **US-06** Administrar carrito multiproducto | P1 | T030, T031, T032, T034, T035, T062, T067, T069 |
| **US-07** Recuperar carrito tras actualizar navegador | P2 | T030, T031, T034, T035, T056, T057, T062, T067, T069 |
| **US-08** Transferir carrito de invitado a usuario | P2 | T033, T034, T035, T061, T067, T069 |
| **US-09** Validar precios y existencias antes de pagar | P1 | T038, T039, T042, T043, T063, T067, T069 |
| **US-10** Completar checkout multiproducto | P1 | T037, T039, T042, T043, T063, T067, T069 |
| **US-11** Reservar y liberar inventario | P1 | T025, T036, T039, T040, T043, T048, T050, T068, T069 |
| **US-12** Procesar pagos mediante Wompi Sandbox | P1 | T044, T045, T046, T047, T049, T050, T064, T067, T068, T069 |
| **US-13** Recibir y procesar notificaciones de Wompi | P1 | T044, T045, T048, T049, T050, T065, T068, T069 |
| **US-14** Recuperar estado de una compra | P2 | T037, T040, T041, T042, T065, T067, T069 |
| **US-15** Consultar historial y detalle de compras | P2 | T051, T052, T053, T055, T066, T067, T069 |
| **US-16** Consultar compras como invitado | P2 | T054, T055, T065, T066, T067, T069 |

### Cobertura de Requisitos Funcionales (`FR-001` a `FR-062`) y No Funcionales (`NFR-001` a `NFR-012`)

| Grupo | Requisitos | Tareas que los implementan y verifican |
|-------|------------|----------------------------------------|
| **Catálogo (`FR-001`–`FR-009`)** | `FR-001`..`FR-009` | T012, T024, T026, T027, T028, T029, T059, T060 |
| **Identidad (`FR-010`–`FR-021`)** | `FR-010`..`FR-021` | T011, T016–T023, T033, T034, T035, T054, T056–T058, T061, T068, T071 |
| **Carrito (`FR-022`–`FR-031`)** | `FR-022`..`FR-031` | T013, T030–T035, T038, T057, T062, T063, T067 |
| **Checkout (`FR-032`–`FR-041`)** | `FR-032`..`FR-041` | T014, T036–T043, T051, T052, T063, T065, T069 |
| **Pagos (`FR-042`–`FR-050`)** | `FR-042`..`FR-049` *(nota: `FR-050` abre Inventario en `spec.md`)* | T014, T044–T050, T064, T065, T068, T069, T071 |
| **Inventario (`FR-050`–`FR-057`)** | `FR-050`..`FR-057` | T012, T014, T025, T036, T039, T040, T043, T048, T050, T068, T069 |
| **Compras e historial (`FR-058`–`FR-062`)** | `FR-058`..`FR-062` | T014, T037, T051–T055, T066, T069 |
| **No funcionales (`NFR-001`–`NFR-012`)** | `NFR-001`..`NFR-012` | T002–T004, T006, T007–T015, T045, T056, T059, T064, T068–T072, T075, T076 |

### Cobertura de Requisitos de Seguridad (`SEC-001` a `SEC-024`)

| Grupo | Requisitos | Tareas que los implementan y verifican |
|-------|------------|----------------------------------------|
| **Contraseñas** | `SEC-001`, `SEC-002`, `SEC-003`, `SEC-024` | T082, T083, T089 |
| **Sesiones y JWT** | `SEC-005`, `SEC-006`, `SEC-023` | T084, T085, T089 |
| **Controles de abuso** | `SEC-004`, `SEC-007`–`SEC-012` | T078–T081, T088, T090 |
| **Pagos Wompi** | `SEC-013`–`SEC-015` | T087, T091 |
| **Secretos** | `SEC-016` | T094, T096 |
| **Auditoría** | `SEC-017`, `SEC-018` | T086 |
| **Infraestructura** | `SEC-019`–`SEC-021` | T092, T093 |
| **Pruebas de seguridad** | `SEC-022` | T089–T091, T095, T097 |
