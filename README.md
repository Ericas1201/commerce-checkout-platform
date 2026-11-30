# Commerce Checkout Platform

Plataforma full stack de comercio electrónico y checkout con catálogo, carrito persistente, compra, pagos en entorno Sandbox, seguimiento de entrega e historial de compras.

El backend expone una API REST con NestJS. El frontend es una SPA con Vue 3. La solución se ejecuta localmente con PostgreSQL y Docker.

## 1. Presentación

### Objetivo

Permitir a un visitante o usuario registrado:

- consultar un catálogo de productos con disponibilidad real;
- administrar un carrito persistido;
- cotizar y crear una compra;
- pagar con tarjeta mediante tokenización y transacciones del proveedor de pagos;
- consultar el estado de la compra;
- consultar historial (usuarios registrados) o una compra de invitado mediante enlace firmado.

### Funcionalidades principales

- Catálogo público con SKU único, precio en centavos COP, disponibilidad real e imágenes.
- Carrito por identidad (`GUEST` o `USER`) con recálculo autoritativo de precios en backend.
- Checkout con validación de contacto y entrega.
- Reserva atómica de inventario con bloqueo pesimista.
- Expiración de reservas y marcado de compras abandonadas.
- Hasta 3 intentos de pago.
- Captura temporal de tarjeta con máscara, validación de marca y cifrado JWE en frontend.
- Tokenización en `/tokens/cards` y creación de transacciones en `/transactions`.
- Verificación automática del estado contra el proveedor de pagos.
- Webhook idempotente con validación de firma.
- Pago tardío sobre compra abandonada, con o sin stock.
- Entrega automática en `PREPARING`, `SHIPPED` y `DELIVERED`.
- Historial de compras para usuarios registrados.
- Consulta segura de compra de invitado por token firmado.

### Tecnologías

| Capa                  | Tecnologías                                                                                     |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| Frontend              | Vue 3, TypeScript, Vite, Vue Router, Vuex 4, PrimeVue 4, Tailwind CSS, SCSS SMACSS, Axios, Jest |
| Backend               | NestJS, TypeScript, TypeORM, PostgreSQL, Swagger/OpenAPI, Argon2, JWT, Jest                     |
| Infraestructura local | Docker, Docker Compose, PostgreSQL 16                                                           |
| Pagos                 | Wompi Sandbox, JWE, tokenización `/tokens/cards`, `/transactions` y webhooks                    |

### Arquitectura general

```mermaid
flowchart LR
    Browser[SPA Vue 3] -->|HTTP /api| Backend[NestJS API]
    Backend -->|TypeORM| PostgreSQL[(PostgreSQL)]
    Browser -->|JWE cifrado| Backend
    Backend -->|Tokenización + transacciones| PaymentProvider[Proveedor de pagos Sandbox]
    PaymentProvider -->|Webhook firmado| Backend
```

El backend usa Clean Architecture y Ports & Adapters. El dominio no depende de NestJS, TypeORM ni HTTP. La composición de errores de negocio usa Railway Oriented Programming (`Result<T, E>`).

## 2. Estructura del repositorio

```text
.
├── backend/                 API NestJS
├── frontend/                SPA Vue 3
├── specs/001-checkout-platform/  Especificación, plan, tareas y contratos
├── .specify/                Configuración y memoria de Spec Kit
├── docker-compose.yml
└── README.md
```

La funcionalidad activa se define en `specs/001-checkout-platform/`.

## 3. Ejecución local

### Requisitos

- Node.js 24 o superior.
- npm.
- Docker y Docker Compose.

### Backend

```bash
cp backend/.env.example backend/.env
```

Completa `backend/.env` con valores reales de desarrollo. Para PostgreSQL local:

```env
DATABASE_URL=postgresql://checkout:checkout_dev_password@localhost:5432/checkout
```

Luego:

```bash
npm --prefix backend install
docker compose up -d postgres
npm --prefix backend run migration:run
npm --prefix backend run seed
npm --prefix backend run start:dev
```

La API queda disponible en:

- `http://localhost:3000/api`
- Swagger: `http://localhost:3000/api/docs`
- Health: `http://localhost:3000/api/health`

### Frontend

```bash
cp frontend/.env.example frontend/.env
npm --prefix frontend install
npm --prefix frontend run dev
```

La SPA queda disponible en `http://localhost:5173`.

### Ejecución completa con Docker

Mantén `DATABASE_URL` con `localhost` en `backend/.env` para ejecutar comandos desde el host. Docker Compose sobrescribe esa variable dentro del contenedor del backend para apuntar al servicio `postgres`.

```bash
docker compose up -d --build
npm --prefix backend run migration:run
npm --prefix backend run seed
```

Las migraciones y el seed se ejecutan desde el host porque la imagen de producción solo contiene JavaScript compilado. Como PostgreSQL publica el puerto `5432`, estos comandos usan el `localhost` de `backend/.env`; el contenedor del backend usa la sobrescritura de Compose para conectarse al host interno `postgres`. Si cambias `backend/.env`, recrea el backend con `docker compose up -d --force-recreate backend`; `docker compose restart` no vuelve a cargar ese archivo.

URLs:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:3000/api`
- Swagger: `http://localhost:3000/api/docs`

## 4. Variables de entorno

### Backend (`backend/.env`)

| Variable                                  | Descripción                                     |
| ----------------------------------------- | ----------------------------------------------- |
| `NODE_ENV`                                | Entorno de ejecución                            |
| `PORT`                                    | Puerto del backend                              |
| `DATABASE_URL`                            | URL de PostgreSQL                               |
| `JWT_SECRET`                              | Secreto de firma JWT, mínimo 32 caracteres      |
| `JWT_ISSUER`                              | Issuer del JWT                                  |
| `JWT_AUDIENCE`                            | Audience del JWT                                |
| `JWT_ALGORITHM`                           | Algoritmo permitido, por defecto `HS256`        |
| `JWT_USER_TTL`                            | TTL del token de usuario                        |
| `JWT_GUEST_TTL`                           | TTL del token de invitado                       |
| `GUEST_SESSION_DAYS`                      | Vigencia de sesión de invitado                  |
| `GUEST_ORDER_LINK_DAYS`                   | Vigencia del enlace de compra de invitado       |
| `RESERVATION_MINUTES`                     | Minutos de reserva de inventario                |
| `PAYMENT_WAIT_MINUTES`                    | Ventana máxima de polling del resultado de pago |
| `SEED_PRODUCTS_URL`                       | URL de DummyJSON para el seed                   |
| `SEED_PRICE_MULTIPLIER_COP`               | Multiplicador de precio COP                     |
| `PAYMENT_PROVIDER_API_BASE_URL`           | URL base del proveedor Sandbox                  |
| `PAYMENT_PROVIDER_PUBLIC_KEY`             | Llave pública Sandbox                           |
| `PAYMENT_PROVIDER_PRIVATE_KEY`            | Llave privada Sandbox                           |
| `PAYMENT_PROVIDER_INTEGRITY_SECRET`       | Secreto de integridad                           |
| `PAYMENT_PROVIDER_EVENTS_SECRET`          | Secreto de eventos del webhook                  |
| `CORS_ORIGINS`                            | Orígenes permitidos                             |
| `ARGON2_*`                                | Parámetros de Argon2id                          |
| `THROTTLE_*`, `BODY_LIMIT`, `TRUST_PROXY` | Límites y proxy                                 |

### Frontend (`frontend/.env`)

```env
VITE_API_BASE_URL=http://localhost:3000/api
```

No se almacenan `JWT_SECRET` ni secretos de pago en el frontend. Los tokens de acceso se gestionan según su tipo: `USER` en memoria/`sessionStorage` y `GUEST` en `localStorage` con expiración.

## 5. Modelo de datos

Entidades principales:

- `users`
- `password_reset_tokens`
- `guest_sessions`
- `identity_permissions`
- `customers`
- `products`
- `product_images`
- `inventory`
- `carts`
- `cart_items`
- `orders`
- `order_items`
- `payment_transactions`
- `webhook_receipts`
- `inventory_reservations`
- `inventory_reservation_items`
- `deliveries`

Restricciones importantes:

- `products.sku` es único y cumple `^[A-Z0-9][A-Z0-9-]{2,31}$`.
- `products.price_cents > 0`.
- `product_images` permite máximo una imagen principal por producto.
- `inventory.on_hand >= reserved`.
- `carts` permite un único carrito `ACTIVE` por `user_id` o `guest_session_id`.
- `cart_items` tiene único `(cart_id, product_id)`.
- `orders` conserva snapshot de contacto y dirección.
- `order_items` conserva snapshot inmutable de `sku`, nombre, descripción, imagen principal, cantidad y precio unitario.
- `payment_transactions` tiene único `(order_id, attempt_number)` para intentos `1..3`.
- `webhook_receipts.dedup_key` es único.
- `deliveries.order_id` es único.

El precio de la compra se conserva en `order_items.unit_price_cents`. Cambios posteriores en `products` no alteran compras ya creadas.

## 6. API

Swagger local:

```text
http://localhost:3000/api/docs
```

No hay URL pública de Swagger configurada en este repositorio.

### Endpoints públicos

| Método | Ruta                          | Descripción                                    |
| ------ | ----------------------------- | ---------------------------------------------- |
| `GET`  | `/api/health`                 | Estado de la API y la base                     |
| `GET`  | `/api/catalog/products`       | Listado de productos                           |
| `GET`  | `/api/catalog/products/{sku}` | Detalle por SKU                                |
| `POST` | `/api/auth/guest`             | Crear o recuperar sesión de invitado           |
| `POST` | `/api/auth/register`          | Registrar usuario                              |
| `POST` | `/api/auth/login`             | Iniciar sesión                                 |
| `GET`  | `/api/guest-orders/{token}`   | Consultar compra de invitado por token firmado |

### Endpoints protegidos

| Método   | Ruta                                                    | Permiso                | Descripción            |
| -------- | ------------------------------------------------------- | ---------------------- | ---------------------- |
| `GET`    | `/api/cart`                                             | `CART_READ`            | Carrito activo         |
| `POST`   | `/api/cart/items`                                       | `CART_WRITE`           | Agregar ítem           |
| `PATCH`  | `/api/cart/items/{productId}`                           | `CART_WRITE`           | Cambiar cantidad       |
| `DELETE` | `/api/cart/items/{productId}`                           | `CART_WRITE`           | Quitar ítem            |
| `POST`   | `/api/checkout/quotes`                                  | `CHECKOUT_CREATE`      | Cotizar carrito        |
| `POST`   | `/api/checkout/orders`                                  | `CHECKOUT_CREATE`      | Crear compra           |
| `GET`    | `/api/orders/{orderId}`                                 | `ORDER_READ_OWN`       | Estado de compra       |
| `GET`    | `/api/payments/client-config`                           | `CHECKOUT_CREATE`      | Configuración JWE      |
| `POST`   | `/api/payments/transactions`                            | `CHECKOUT_CREATE`      | Tokenizar y crear pago |
| `POST`   | `/api/orders/{orderId}/attempts`                        | `PAYMENT_RETRY`        | Preparar intento 2 o 3 |
| `POST`   | `/api/orders/{orderId}/attempts/{attemptNumber}/close`  | `PAYMENT_CLOSE`        | Cancelar intento       |
| `POST`   | `/api/orders/{orderId}/attempts/{attemptNumber}/verify` | `ORDER_VERIFY_PAYMENT` | Verificar pago         |
| `GET`    | `/api/me`                                               | `PROFILE_READ`         | Perfil propio          |
| `PATCH`  | `/api/me`                                               | `PROFILE_WRITE`        | Actualizar perfil      |
| `POST`   | `/api/auth/logout`                                      | `SESSION_LOGOUT`       | Cerrar sesión          |
| `GET`    | `/api/orders`                                           | `ORDER_LIST_OWN`       | Historial del usuario  |
| `POST`   | `/api/payments/payment_provider/webhook`                | Firma PaymentProvider  | Webhook de pago        |

Los permisos se validan contra la tabla `identity_permissions`. El JWT no contiene permisos.

## 7. Integración de pagos

El flujo de pagos usa Sandbox:

1. `POST /api/checkout/orders` crea la compra y reserva inventario; todavía no genera un cobro.
2. `GET /api/payments/client-config` entrega la llave pública del comercio, la llave pública de tokenización y los tokens de aceptación. Nunca entrega secretos.
3. El frontend captura temporalmente la tarjeta, aplica máscara y validaciones, y cifra `{ number, cvc, exp_month, exp_year, card_holder }` con JWE (`RSA-OAEP-256` + `A256GCM`). El año de expiración se envía con dos dígitos.
4. `POST /api/payments/transactions` recibe el JWE, crea el intento local `PENDING` y lo envía a Wompi en `POST /tokens/cards`. El token `tok_*` queda solo en backend.
5. El backend crea el cobro en `POST /transactions` con referencia única, monto en centavos, moneda COP, tokens de aceptación, cuotas y firma SHA-256 de `reference + amountInCents + COP + integritySecret`.
6. Se permiten hasta 3 intentos (`-1`, `-2`, `-3`). Un intento `PENDING` impide iniciar otro en paralelo.
7. La página de resultado consulta el estado periódicamente; `POST .../verify` sincroniza con Wompi como respaldo del webhook.
8. El webhook valida checksum en tiempo constante y la idempotencia usa `webhook_receipts.dedup_key`.
9. Un pago aprobado tardío puede aceptar una compra abandonada y descontar inventario una sola vez.

No se utiliza Widget Checkout Web ni redirección del proveedor. El PAN y el CVV no se persisten ni se transmiten en claro al backend; tampoco se registran en logs.

Estados de pago: `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`. Estados de compra: `PENDING_PAYMENT`, `ACCEPTED`, `ABANDONED`, `CANCELLED`.

## 8. Seguridad

Controles implementados:

- Hashing de contraseñas con Argon2id.
- JWT con `issuer`, `audience`, allowlist de algoritmo y `tokenVersion`.
- Autorización por tipo de identidad y tabla `identity_permissions`.
- Validación estricta de DTOs.
- Validación de firma de webhook en tiempo constante.
- Secretos solo en backend.
- CORS con orígenes configurables.
- No almacenamiento de PAN ni CVV.

Controles pendientes o parciales:

- Helmet y CSP no están configurados en `main.ts`.
- Rate limiting no está implementado.
- Auditoría persistente no está implementada aunque existe la entidad `audit_log`.
- Recuperación y cambio de contraseña tienen entidades/estructura, pero no casos de uso expuestos.
- HTTPS depende del entorno de despliegue.

## 9. Pruebas y cobertura

Comandos:

```bash
cd backend && npm test
cd backend && npm run test:cov
cd frontend && npm test
cd frontend && npm run test:cov
```

Resultados reales obtenidos:

| Proyecto | Suites | Tests | Statements | Branches | Functions |  Lines |
| -------- | -----: | ----: | ---------: | -------: | --------: | -----: |
| Backend  |     39 |   173 |     81.56% |   71.28% |    80.04% | 80.80% |
| Frontend |      7 |    17 |     10.88% |    6.65% |    10.32% | 11.14% |

La prueba técnica exige cobertura superior al 80%. El backend supera el umbral en statements, functions y lines, pero no en branches. El frontend está por debajo del umbral.

Suite E2E configurada: `backend/test/app.e2e-spec.ts` cubre actualmente solo health. Los 13 escenarios de `quickstart.md` están pendientes.

## 10. Docker

Servicios definidos:

- `postgres`
- `backend`
- `frontend`

Comandos:

```bash
docker compose up -d --build
npm --prefix backend run migration:run
npm --prefix backend run seed
```

Docker Compose sobrescribe `DATABASE_URL` en el backend para usar el host `postgres`. Para desarrollo local sin Docker completo y para ejecutar migraciones/seed desde el host, se conserva `localhost` en `backend/.env`.

## 11. AWS

### Ambiente STG

- Frontend: https://d10olafyjgmzjz.cloudfront.net
- API: https://checkoutini.inkubo.co/api
- Health: https://checkoutini.inkubo.co/api/health

El repositorio incluye artefactos de despliegue para **frontend en S3 + CloudFront** y **backend + PostgreSQL en EC2 por SSH**:

- `docker-compose.prod.yml`: PostgreSQL sin puerto público, backend, Caddy con HTTPS y herramientas de migración.
- `infra/scripts/deploy-frontend.sh`: build con `VITE_API_BASE_URL`, sincronización S3 e invalidación CloudFront.
- `infra/scripts/deploy-ec2.sh`: construcción y transferencia de imágenes a EC2, migraciones y arranque.
- `infra/scripts/backup-postgres.sh`: backup remoto mediante `pg_dump`.
- `docs/deployment-aws.md`: provisionamiento, secretos, despliegue, rollback y validación.

El volumen `commerce_checkout_postgres_data` conserva la base entre despliegues. Para realizar nuevos despliegues se requieren la cuenta, el dominio, los recursos y las credenciales de AWS correspondientes.

## 12. Calidad y validación final

Comandos verificados:

```bash
npm --prefix backend run lint
npm --prefix backend test
npm --prefix backend run build
npm --prefix frontend run lint
npm --prefix frontend test
npm --prefix frontend run build
```

Todos los comandos anteriores pasan en el estado actual del repositorio.

## 13. Entrega

1. **Aplicación frontend y API backend finalizadas**, con catálogo, carrito, checkout, pagos Sandbox y seguimiento de compras.
2. **Repositorio de GitHub con `README.md` actualizado:** [Ericas1201/commerce-checkout-platform](https://github.com/Ericas1201/commerce-checkout-platform).
3. **Aplicación en AWS STG:** [https://d10olafyjgmzjz.cloudfront.net/](https://d10olafyjgmzjz.cloudfront.net/). La API backend está desplegada y operativa en [https://checkoutini.inkubo.co/api/health](https://checkoutini.inkubo.co/api/health). La publicación del frontend en la raíz del dominio está pendiente de completarse.
