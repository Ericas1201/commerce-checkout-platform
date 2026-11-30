# Plan de implementación: plataforma de comercio electrónico y checkout

**Branch**: `001-checkout-platform` | **Date**: 2026-11-28 | **Spec**: [spec.md](./spec.md)

**Input**: Especificación funcional en `specs/001-checkout-platform/spec.md` y Constitución en `.specify/memory/constitution.md`.

## Summary

La plataforma es una SPA Vue 3 y un monolito modular NestJS. El comprador, invitado o registrado, recorre el catálogo, arma un carrito persistido en PostgreSQL y paga con tarjeta mediante JWE, tokenización en `/tokens/cards` y creación de cobros en `/transactions` de Wompi Sandbox. El backend crea el intento `PENDING` al pulsar **Pagar**, firma el cobro, reserva el inventario 30 minutos y confirma mediante webhook validado o consulta automática de estado. Vuex guarda el estado visual y el token; no es la fuente de verdad del carrito ni almacena datos de tarjeta.

Las decisiones de investigación están en [research.md](./research.md). El modelo relacional está en [data-model.md](./data-model.md). Los contratos están en [contracts/](./contracts/). La validación de entorno está en [quickstart.md](./quickstart.md).

## Technical Context

**Language/Version**: TypeScript sobre Node.js LTS en backend y frontend.

**Primary Dependencies**: Vue 3, Vue Router, Vuex 4, PrimeVue 4, Tailwind CSS, SCSS SMACSS, Axios, NestJS, TypeORM, Jest. No se usan Nuxt, Pinia ni Vuex 5.

**Storage**: PostgreSQL. Las imágenes de esta versión son URL en base de datos, no binarios.

**Testing**: Jest en frontend y backend, cobertura superior al 80 %.

**Target Platform**: SPA estática y API HTTP. Despliegue AWS de bajo costo.

**Project Type**: Aplicación web de dos proyectos, `frontend/` y `backend/`, más Docker Compose.

**Performance Goals**: Objetivo técnico de demostración, no SLA de negocio: p95 menor a 500 ms en catálogo y carrito sobre la instancia única. La prueba de checkouts concurrentes no debe sobrevender.

**Constraints**: Secretos solo en el backend. Importes en centavos COP. Máximo tres intentos por compra. Reserva inicial de 30 minutos. JWT de invitado de 7 días, renovable con el uso; JWT de usuario de 15 minutos. Contraseñas con Argon2id. Rate limiting, Helmet, CORS con allowlist, límites de cuerpo y validación estricta. Sin microservicios, sin panel administrativo y sin reembolso automático.

**Scale/Scope**: Reto funcional de un comercio, decenas de usuarios concurrentes, un catálogo cargado por datos iniciales.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Resultado |
|-----------|-----------|
| Frontend Vue 3 SPA, Vue Router, Vuex 4, PrimeVue 4, Tailwind, SCSS SMACSS, Axios, Jest | Pasa |
| Backend NestJS, Clean Architecture, hexagonal, ROP, TypeORM, PostgreSQL, Swagger, Jest | Pasa |
| Carrito en PostgreSQL; Vuex solo estado visual | Pasa. El avance visual del checkout también vive en Vuex y no guarda datos de tarjeta |
| Wompi Sandbox, JWE, tokenización y transacciones en backend, webhook como confirmación | Pasa |
| Dominios de catálogo, clientes, carrito, compras, inventario, pagos y entregas | Pasa |
| Cobertura superior al 80 % y documentación en español | Pasa |
| Despliegue AWS sencillo y económico | Pasa con la topología de [research.md](./research.md) |
| Cargo base y envío | Alineado con la especificación: en esta versión no corresponden. El total es el subtotal de productos. No se inventan tarifas |
| Sin CRUD administrativo ni microservicios | Pasa |
| Seguridad OWASP, Argon2id, JWT endurecido, rate limiting, Helmet, CORS, auditoría y pruebas de seguridad | Pasa |

### Revisión posterior al diseño

Los contratos, el modelo y la investigación no introducen otra base de datos, otro proveedor de pago ni una capa que duplique el dominio. El gate sigue en pasa.

## Arquitectura

```mermaid
flowchart LR
  browser[SPA Vue 3]
  api[NestJS monolito]
  db[(PostgreSQL)]
  wompi[Wompi Sandbox]
  browser -->|Axios JWT| api
  api -->|TypeORM| db
  api -->|llave pública JWE y aceptación| browser
  browser -->|tarjeta cifrada JWE| api
  api -->|POST /tokens/cards + POST /transactions| wompi
  wompi -->|webhook firmado| api
```

El navegador nunca firma el cobro, recibe la llave privada ni confirma el pago por su cuenta. PostgreSQL es la fuente de verdad del catálogo, el carrito, la compra, la reserva y la entrega. Wompi es la fuente del resultado del cobro, después de validar el webhook o consultar el estado desde backend. El PAN/CVV solo se manipulan temporalmente en el formulario para producir el JWE y no se almacenan.

### Módulos de NestJS

Cada módulo tiene `domain`, `application`, `infrastructure` y `presentation`. La dependencia apunta al dominio.

| Módulo | Responsabilidad | No hace |
|--------|-----------------|---------|
| `catalog` | Consulta de productos, SKU e imágenes | No reserva ni cobra |
| `identity` | Registro, login, invitado, perfil, revocación | No transfiere el carrito por su cuenta |
| `cart` | Carrito del dueño y transferencia al iniciar sesión | No descuenta inventario |
| `orders` | Cotización, creación de la compra y consulta | No habla con Wompi |
| `inventory` | Disponible, reserva, liberación y descuento | No decide el estado del pago |
| `payments` | Configuración JWE, tokenización, transacciones, referencia, firma, intentos y webhook | No calcula el catálogo |
| `deliveries` | Estados de preparación, envío y entrega | No sigue transportadoras |

`orders` orquesta a `inventory` y `payments` mediante puertos de aplicación. `payments` no escribe cantidades de inventario; pide el caso de uso de inventario. Así un webhook aprobado no duplica la regla de stock.

## Diseño del backend

```text
backend/
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   ├── shared/
│   │   ├── result/
│   │   ├── errors/
│   │   ├── security/
│   │   ├── audit/
│   │   ├── config/
│   │   └── database/
│   └── modules/
│       ├── catalog/
│       ├── identity/
│       ├── cart/
│       ├── orders/
│       ├── inventory/
│       ├── payments/
│       └── deliveries/
│           ├── domain/
│           ├── application/
│           ├── infrastructure/
│           └── presentation/
├── test/
└── Dockerfile
```

Dentro de cada módulo:

- **Domain**: entidades, value objects y errores de negocio. Sin Nest, sin TypeORM y sin HTTP.
- **Application**: casos de uso que devuelven `Result`. Puertos de repositorio y de reloj.
- **Infrastructure**: entidades TypeORM, mappers, repositorios y el adaptador Wompi para tokenización, transacciones, firma y consulta de estado.
- **Presentation**: controladores, DTO con class-validator, guards y el mapeo de `Result` a HTTP.

Guards: `JwtPermissionsGuard` con `@RequirePermissions(...)`. Verifica el JWT, lee `tokenType` (`GUEST` o `USER`), `sub` (`userId` o `guestSessionId`) y `tokenVersion`, y valida los permisos requeridos contra la tabla `identity_permissions` en PostgreSQL sin transportar permisos dentro del JWT. Un filtro global convierte fallos técnicos no previstos. Un interceptor agrega el identificador de correlación y, para el invitado vigente, la cabecera `X-Renewed-Access-Token`.

### ROP

El caso de uso encadena validaciones con `andThen`. Un precio sin confirmar, un stock insuficiente o un cuarto intento son `err`, no excepciones. El dominio no abre transacciones. El adaptador de repositorio abre la transacción de PostgreSQL alrededor de la operación que el caso de uso ya decidió, y el bloqueo de filas vive en el repositorio de inventario.

## Diseño del frontend

```text
frontend/
├── src/
│   ├── app/
│   ├── modules/
│   │   ├── catalog/
│   │   ├── identity/
│   │   ├── cart/
│   │   ├── checkout/
│   │   └── orders/
│   ├── shared/
│   │   ├── api/
│   │   ├── components/
│   │   └── styles/
│   │       ├── base/
│   │       ├── layout/
│   │       ├── module/
│   │       ├── state/
│   │       └── theme/
│   └── store/
└── tests/
```

Las páginas usan PrimeVue y utilidades Tailwind. Los estilos de módulo viven en SCSS SMACSS. Los componentes no calculan totales ni deciden stock.

Vuex se divide en módulos de interfaz:

- `session`: token vigente y tipo. El token USER se mantiene en memoria/`sessionStorage`; el GUEST se persiste en `localStorage` con expiración y CSP estricta. El carrito no se reconstruye desde ahí.
- `cartView`: copia de lectura del último `GET /cart`, indicadores de carga y líneas omitidas en la transferencia.
- `checkoutView`: paso visual del asistente y la cotización mostrada. No guarda PAN ni CVV.

Axios pone el Bearer, renueva el token de invitado desde la cabecera y normaliza el cuerpo de error. `CardPaymentModal.vue` aplica máscara y validaciones; `wompi-card-encryption.service.ts` genera el JWE; `CheckoutView.vue` envía el JWE a `/payments/transactions`; `PaymentSummaryModal.vue` confirma el cobro y `OrderResultView.vue` consulta automáticamente el estado.

Rutas: catálogo, detalle, carrito, checkout, resultado de pago, login, registro, perfil, historial y consulta de invitado por token.

## Reglas críticas y su mecanismo

| Regla aprobada | Mecanismo |
|----------------|-----------|
| Carrito múltiple con un solo `ACTIVE` por dueño | Índices únicos parciales en `carts`; al confirmar checkout pasa a `CHECKOUT` |
| El carrito de invitado con productos reemplaza al del usuario | `Authorization: Bearer <guestJwt>` en login o registro, ejecutado en una transacción (`REPLACED` en el previo) |
| Carrito de invitado vacío | No modifica el carrito `ACTIVE` del usuario |
| Líneas no disponibles al transferir | Se omiten y se informan |
| Confirmación si cambia el precio | `POST /checkout/quotes` y `confirmPrice` |
| Reserva de 30 minutos | `reservation_expires_at` y scheduler |
| Tres intentos, referencias `-1`, `-2`, `-3` | Único `(order_id, attempt_number)` |
| Revalidar stock antes del intento 2 y 3 | El caso de uso no inserta la transacción si falta stock y no consume el número |
| Cancelar formulario antes de pagar | No crea intento ni transacción; el cobro local se crea únicamente al pulsar **Pagar** |
| Reintentos de pago | Cada `POST /payments/transactions` usa un JWE nuevo y una referencia `-1`, `-2` o `-3`; un `PENDING` bloquea intentos paralelos |
| Espera y revalidación de pago pendiente | Polling automático de hasta 5 minutos en `/checkout/result` mediante `/verify` contra Wompi por ID de transacción |
| No reabrir una compra abandonada | El comprador recibe `ORDER_NOT_REOPENABLE`. Solo el webhook `APPROVED` o verificación backend contra Wompi puede pasarla a `ACCEPTED` |
| Pago tardío aprobado | Revalida stock, descuenta una vez o guarda los SKU faltantes. Sin entrega automática si faltó stock y sin reembolso |
| Webhook duplicado | `webhook_receipts.dedup_key` |
| Pago `VOIDED` | Compra `CANCELLED` y reserva liberada |
| Enlace de invitado | HMAC con expiración de 30 días, distinto del JWT |
| Entrega | Scheduler de 30 minutos: preparación, enviado, entregado (solo si `inventory_deducted_at` existe) |

## Seguridad y confiabilidad

- Validación de DTO en el borde con `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) y reglas de negocio en los casos de uso.
- JWT con `tokenType`, `issuer`, `audience`, allowlist de algoritmo (`HS256`/`RS256`) y `tokenVersion`; TTL USER 15 minutos y GUEST 7 días.
- Contraseñas con Argon2id (memoria 64 MiB, 3 iteraciones, paralelismo 1, salt 16 bytes, hash 32 bytes), política de 12 a 128 caracteres, bloqueo temporal y recuperación con token de un solo uso.
- Helmet con CSP y headers de seguridad; CORS con allowlist; body limit 100 kb; rate limiting por IP y por identidad; respuestas 429 con `Retry-After`.
- Errores genéricos `{ code, message, details }` sin stack, SQL ni secretos; `413` para cuerpos excesivos.
- Secretos en entorno o SSM. El repositorio no los contiene. `.env` fuera de git.
- Transacciones de base de datos y bloqueo pesimista para reservar y descontar.
- Idempotencia del webhook, validación de checksum en tiempo constante y validación de `reference`, `amount_in_cents` y `currency` contra la transacción.
- Auditoría de eventos de identidad, checkout, pagos y webhooks; logs con `correlationId` sin PII ni secretos.
- HTTPS/TLS, HSTS, PostgreSQL no expuesto, contenedores no root y escaneo de dependencias/imágenes.

## Pruebas

Jest, con umbral de cobertura superior al 80 % en cada proyecto.

- **Unitarias**: casos de uso con puertos falsos. Transferencia de carrito, confirmación de precio, límite de intentos, pago tardío con y sin stock, deduplicación del webhook.
- **Integración**: PostgreSQL real en Docker. Dos checkouts concurrentes del último unitario, vencimiento de reserva, referencias únicas y cierre de sesión.
- **Contrato**: firma inválida del webhook y respuesta `409` sin `confirmPrice`.
- **Seguridad**: Argon2id, política de contraseñas, recuperación, bloqueo por intentos, JWT (issuer, audience, algoritmo, expiración, `tokenVersion`), rate limiting, CORS, body limits, Helmet, errores genéricos, checksum, monto/moneda/referencia, replay e idempotencia.
- **Frontend**: stores que no calculan el total, interceptor de renovación, almacenamiento seguro de tokens y estados vacíos de PrimeVue.
- **Fin a fin**, en el entorno de la guía: los escenarios de [quickstart.md](./quickstart.md). El navegador puede automatizarse después; no es una deuda de arquitectura.

## Estrategia de diseño responsive y Mobile First

- **Enfoque Mobile First**: Los estilos se definen primero para el viewport de iPhone SE (2020) (375 × 667 px en orientación vertical) y luego se extienden a pantallas mayores usando media queries.
- **Breakpoints centralizados**: `sm` (640px), `md` (768px), `lg` (1024px), `xl` (1280px) definidos en `tailwind.config.js` y reutilizados en todos los componentes PrimeVue y SCSS.
- **Unidades relativas**: `rem` para fuentes, `em` para componentes anidados, `%` y `fr` para grids, `vw`/`vh` solo para dekorativos. Evitar `px` fijos excepto en íconos o border-radius mínimos.
- **Flexbox y Grid**: Layouts basados en CSS Grid para contenedores principales y Flexbox alineación de items dentro de tarjetas y formularios.
- **Imágenes adaptables**: `max-width: 100%; height: auto;` y `object-fit: cover;` en componentes `ProductImageFallback`. Se usará `srcset` si se requiere imágenes adicionales.
- **Navegación responsive**: Menú hamburguesa en móvil (`primevue/menu` con `mode="overlay"`), drawer en tablets, barra horizontal en escritorio. Uso de `v-show`/`v-if` según ancho.
- **Formularios en móviles**: Etiquetas arriba del input (`label` bloque), inputs con `min-width: 0` para evitar desbordamiento, grupos con `space-y-2`, botones táctiles con `min-height: 44px` y `min-width: 44px`. `::placeholder` con contraste adecuado.
- **Tablas responsive**: En móviles, tablas se envuelven en `overflow-x: auto` y se ocultan columnas no esenciales mediante `hidden` class en `md:`. En escritorio se muestra el layout completo.
- **Modales, diálogos y overlays**: `primevue/dialog` y `primevue/overlaypanel` deben tener `maximized` desactivado en móviles y `width: 90vw` y `max-height: 80vh`. Cierre con `Esc` y overlay tap‑to‑close.
- **Botones y áreas táctiles**: `min-height: 44px; min-width: 44px; padding: .5rem 1rem;`; uso de `cursor: pointer` y `touch-action: manipulation` para evitar zoom accidental.
- **Teclado virtual**: `meta viewport` `<meta name="viewport" content="width=device-width, initial-scale=1.0">`, `focus` events con `scrollIntoView()`, `input` con `autocomplete` y `spellcheck="false"` donde corresponda. Evitar `position: fixed` que cubra el teclado.
- **Orientación vertical y horizontal**: Diseño que se adapte cambiando `flex-direction` a `column` en móvil y `row` en escritorio; pruebas en ambos orientaciones.

Estos lineamientos se aplicarán en todos los componentes de `frontend/src/modules/` y `frontend/src/shared/components/`, utilizando exclusivamente Tailwind CSS, PrimeVue 4 y SCSS SMACSS según la Constitución.

## AWS

Comparación y recomendación en [research.md](./research.md).

- SPA en S3, distribuida por CloudFront, con HTTPS.
- Una EC2 pequeña ejecuta Docker Compose: API NestJS y PostgreSQL.
- Proxy inverso en la misma instancia para el HTTPS del API y el health check.
- Secretos fuera de la imagen, en SSM Parameter Store o variables de entorno de la instancia.
- Security groups con PostgreSQL sin exposición pública y solo el API accesible por HTTPS.
- HSTS, TLS y headers de seguridad en el proxy inverso.
- Contenedores con usuario no root, sin secretos embebidos y con escaneo de imágenes en CI.
- Logs de contenedor. CloudWatch queda opcional para no sumar costo fijo.
- El webhook de Wompi apunta al API, no al bucket.

Se rechazan Fargate, ALB y RDS en el diseño inicial. RDS queda documentado como paso posterior si se piden copias gestionadas.

## Project Structure

### Documentation (this feature)

```text
specs/001-checkout-platform/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── http-api.md
│   └── wompi-webhook.md
└── tasks.md             # lo genera /speckit.tasks, no este plan
```

### Source Code (repository root)

```text
backend/
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   ├── shared/
│   │   ├── security/
│   │   ├── audit/
│   │   └── config/
│   └── modules/
│       ├── catalog/
│       ├── identity/
│       ├── cart/
│       ├── orders/
│       ├── inventory/
│       ├── payments/
│       └── deliveries/
└── test/

frontend/
├── src/
│   ├── app/
│   ├── modules/
│   ├── shared/
│   └── store/
└── tests/

docker-compose.yml
```

**Structure Decision**: Dos aplicaciones en el mismo repositorio y un solo proceso de backend. La estructura de capas se repite por módulo para que el dominio no importe infraestructura.

## Decisiones técnicas recomendadas

Quedan cerradas en [research.md](./research.md) para poder partir en tareas:

1. Seeder inicial desde `https://dummyjson.com/products?limit=30` con generación automática determinista de SKU (`^[A-Z0-9][A-Z0-9-]{2,31}$`) y stock inicial idempotente.
2. Imágenes como URL, máximo 5, una principal, fallback local si no cargan.
3. Renovación del invitado con un JWT nuevo en `X-Renewed-Access-Token` y revocación por `tokenVersion`.
4. Scheduler interno para la entrega, con transición efectiva cada 30 minutos.
5. EC2 + Docker Compose + S3/CloudFront.

## Complexity Tracking

No hay violaciones de la Constitución que requieran una excepción. El envío y el cargo base no se modelan porque la especificación aprobada dice que en esta versión no aplican.
