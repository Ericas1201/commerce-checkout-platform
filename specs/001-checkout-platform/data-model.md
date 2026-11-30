# Modelo de datos: plataforma de checkout

**Funcionalidad**: `001-checkout-platform`  
**Motor**: PostgreSQL  
**Mapeo**: TypeORM, solo en la capa de infraestructura

Los nombres de tablas y columnas quedan en inglés. Los estados se guardan como texto restringido por `CHECK`. Los importes son enteros en centavos COP. Los identificadores internos son UUID. El SKU no es la clave primaria.

## Convenciones

- `created_at` y `updated_at` en todas las tablas de negocio.
- Borrado físico solo en líneas de carrito. El resto no se borra para conservar la compra.
- Las filas de inventario se bloquean con `SELECT … FOR UPDATE` ordenadas por `product_id`.

## Identidad

### `users`

Cuenta registrada.

| Columna | Restricción |
|---------|-------------|
| `id` | UUID, PK |
| `email` | único, no nulo, normalizado en minúsculas |
| `password_hash` | no nulo, Argon2id en formato PHC (`$argon2id$...`) |
| `full_name` | no nulo |
| `phone` | no nulo |
| `token_version` | entero, no nulo, inicia en 0 |
| `failed_login_attempts` | entero, no nulo, inicia en 0 |
| `locked_until` | nulo o timestamp de bloqueo temporal |

Cerrar sesión incrementa `token_version`. El carrito no se borra. Cambiar o restablecer la contraseña también incrementa `token_version`. Tras 5 intentos fallidos, `locked_until` se establece a 15 minutos y `failed_login_attempts` se reinicia al autenticarse correctamente.

### `password_reset_tokens`

Tokens de recuperación de contraseña. El valor en claro solo se envía una vez; en base de datos se guarda el hash.

| Columna | Restricción |
|---------|-------------|
| `id` | UUID, PK |
| `user_id` | FK no nula a `users` |
| `token_hash` | no nulo, único |
| `expires_at` | no nulo, 30 minutos desde la emisión |
| `used_at` | nulo hasta el canje |
| `created_at` | no nulo |

Un token usado o expirado no se reutiliza. La solicitud y el canje están limitados por tasa.

### `guest_sessions`

| Columna | Restricción |
|---------|-------------|
| `id` | UUID, PK |
| `token_version` | entero, no nulo |
| `expires_at` | no nulo |
| `closed_at` | nulo mientras la sesión siga vigente |

Índice por `expires_at`. Al usarse antes de vencer, `expires_at` pasa a 7 días desde esa petición. Una sesión cerrada por login no se reutiliza.

### `identity_permissions`

Permisos por tipo de identidad almacenados en base de datos (no viajan dentro del JWT).

| Columna | Restricción |
|---------|-------------|
| `id` | UUID, PK |
| `identity_type` | `GUEST` o `USER`, no nulo |
| `permission_code` | no nulo (ej. `CART_READ`, `CART_WRITE`, `CHECKOUT_CREATE`, `ORDER_READ_OWN`, `ORDER_VERIFY_PAYMENT`, `PAYMENT_RETRY`, `PAYMENT_CLOSE`, `ORDER_LIST_OWN`, `PROFILE_READ`, `PROFILE_WRITE`, `SESSION_LOGOUT`, `PASSWORD_CHANGE`) |

Único `(identity_type, permission_code)`. Se puebla mediante migración/seed inicial.

### `customers`

Snapshot de datos de contacto y entrega capturados en cada checkout. No sustituyen a `users` ni se sobrescriben entre compras.

| Columna | Restricción |
|---------|-------------|
| `id` | UUID, PK |
| `user_id` | FK nula a `users` |
| `guest_session_id` | FK nula a `guest_sessions` |
| `full_name`, `email`, `phone` | no nulos |
| `address_line`, `city`, `region` | no nulos |
| `notes` | nulo |

`CHECK`: exactamente uno de `user_id` o `guest_session_id` es no nulo. Se crea un registro inmutable por compra.

## Catálogo

### `products`

| Columna | Restricción |
|---------|-------------|
| `id` | UUID, PK |
| `sku` | no nulo, único, patrón `^[A-Z0-9][A-Z0-9-]{2,31}$` |
| `name`, `description` | no nulos |
| `price_cents` | entero `> 0` |
| `is_available` | booleano, no nulo |

Índice único en `sku`. No hay CRUD administrativo. La carga inicial (`npm run seed`) importa los 30 productos desde `https://dummyjson.com/products?limit=30`, genera automáticamente su `sku` determinista (validado con el patrón) y su stock inicial en `inventory`, y hace upsert idempotente por `sku`.

### `product_images`

| Columna | Restricción |
|---------|-------------|
| `id` | UUID, PK |
| `product_id` | FK no nula, `ON DELETE CASCADE` |
| `url` | no nula |
| `sort_order` | entero `>= 0` |
| `is_primary` | booleano, no nulo |

Índice único parcial: un solo `is_primary = true` por `product_id`. Como máximo 5 filas por producto. Si no hay filas, la interfaz usa la imagen predeterminada. Si la URL no carga, también.

### `inventory`

Una fila por producto.

| Columna | Restricción |
|---------|-------------|
| `product_id` | PK y FK a `products` |
| `on_hand` | entero `>= 0` |
| `reserved` | entero `>= 0` |
| `CHECK (on_hand >= reserved)` | el disponible es `on_hand - reserved` |

## Carrito

### `carts`

| Columna | Restricción |
|---------|-------------|
| `id` | UUID, PK |
| `user_id` | FK nula a `users` |
| `guest_session_id` | FK nula a `guest_sessions` |
| `status` | `ACTIVE`, `CHECKOUT` o `REPLACED` |

`CHECK`: exactamente un dueño (`user_id` XOR `guest_session_id`). Índices únicos parciales `UNIQUE (user_id) WHERE status = 'ACTIVE'` y `UNIQUE (guest_session_id) WHERE status = 'ACTIVE'`: un usuario o invitado puede tener múltiples carritos históricos (`CHECKOUT`, `REPLACED`), pero como máximo un carrito `ACTIVE`.

Al confirmar el checkout (`POST /checkout/orders`), el carrito pasa de `ACTIVE` a `CHECKOUT` sin importar el desenlace del pago; la siguiente operación de carrito crea un nuevo carrito `ACTIVE`.

Al iniciar sesión o registrarse con JWT `GUEST` vigente:

- Si el carrito del invitado no tiene líneas, se conserva el carrito `ACTIVE` del usuario.
- Si tiene líneas, el carrito `ACTIVE` previo del usuario pasa a estado `REPLACED` (o deja de estar `ACTIVE`), y las líneas disponibles del invitado pasan a un carrito `ACTIVE` del usuario.
- Las líneas cuyo producto no está disponible o supera el disponible se omiten y la respuesta las informa.
- Las líneas del mismo `product_id` dentro del carrito transferido suman cantidades, sin pasar del disponible.

### `cart_items`

| Columna | Restricción |
|---------|-------------|
| `id` | UUID, PK |
| `cart_id` | FK no nula |
| `product_id` | FK no nula |
| `quantity` | entero `>= 1` |
| `reference_price_cents` | entero `> 0`, solo referencia visual |

Único `(cart_id, product_id)`. Agregar al carrito no modifica `inventory`.

## Compra

### `orders`

| Columna | Restricción |
|---------|-------------|
| `id` | UUID, PK |
| `code` | único, no nulo, base de la referencia de pago |
| `user_id` | FK nula |
| `guest_session_id` | FK nula |
| `customer_id` | FK no nula |
| `customer_full_name`, `customer_email`, `customer_phone` | no nulos, snapshot del comprador en la orden |
| `shipping_address_line`, `shipping_city`, `shipping_region` | no nulos, snapshot de despacho en la orden |
| `shipping_notes` | nulo, snapshot de notas de entrega |
| `status` | `PENDING_PAYMENT`, `ACCEPTED`, `ABANDONED`, `CANCELLED` |
| `subtotal_cents` | entero `> 0` |
| `currency` | `COP` |
| `reservation_expires_at` | no nulo mientras esté pendiente de pago |
| `inventory_deducted_at` | nulo hasta el único descuento |
| `unavailable_skus` | lista vacía, o SKU sin stock en un pago tardío |
| `guest_access_expires_at` | nulo para compras de usuario |

`CHECK`: exactamente un dueño, usuario o invitado. El total enviado a Wompi es `subtotal_cents`. No hay columnas de envío ni de cargo base. Los datos de contacto y dirección de entrega pertenecen a la orden para no mutar compras históricas si el usuario cambia sus datos.

El enlace de invitado no se guarda en claro. Se verifica un HMAC de `id` y `guest_access_expires_at`.

### `order_items`

Fotografía inmutable de la compra. No sigue ediciones posteriores del catálogo.

| Columna | Restricción |
|---------|-------------|
| `id` | UUID, PK |
| `order_id` | FK no nula |
| `product_id` | FK no nula, solo trazabilidad |
| `sku`, `product_name`, `product_description` | no nulos, copiados al momento de la compra |
| `product_main_image_url` | nulo, URL de la imagen principal al momento de la compra |
| `quantity` | entero `>= 1` |
| `unit_price_cents` | entero `> 0`, precio del momento |

Único `(order_id, product_id)`.

## Pagos

### `payment_transactions`

| Columna | Restricción |
|---------|-------------|
| `id` | UUID, PK |
| `order_id` | FK no nula |
| `attempt_number` | entero 1, 2 o 3 |
| `reference` | único, `{order.code}-{attempt_number}` |
| `amount_cents` | igual al `subtotal_cents` de la compra |
| `currency` | `COP`, no nulo |
| `status` | `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED` |
| `payment_provider_transaction_id` | ID devuelto por Wompi tras `POST /transactions`; único si no es nulo |
| `integrity_signature` | Hash SHA-256 usado para crear la transacción; nunca contiene el secreto |
| `closed_by_customer` | booleano, cancelación local del intento |
| `last_verified_at` | nulo hasta sincronizar por webhook o consulta automática a Wompi |

Único `(order_id, attempt_number)`. Como máximo tres filas por compra.

### `webhook_receipts`

| Columna | Restricción |
|---------|-------------|
| `id` | UUID, PK |
| `dedup_key` | único: `payment_provider_transaction_id + status + timestamp` del evento válido |
| `payload_hash` | no nulo |
| `processed_at` | no nulo |

Un recibo repetido no vuelve a ejecutar efectos.

### `audit_logs`

Registro de eventos de seguridad y negocio. No almacena secretos, tokens, PAN, CVV ni PII innecesaria.

| Columna | Restricción |
|---------|-------------|
| `id` | UUID, PK |
| `event_type` | no nulo (login, logout, password_reset, checkout_created, payment_attempt, webhook_received, webhook_rejected, access_denied) |
| `actor_type` | `GUEST`, `USER` o `SYSTEM` |
| `actor_id` | UUID nulo para `SYSTEM` |
| `correlation_id` | no nulo |
| `result` | `SUCCESS` o `FAILURE` |
| `ip_hash` | hash de la IP, no la IP en claro |
| `metadata` | JSONB acotado, sin secretos ni PII |
| `created_at` | no nulo |

Índice por `(event_type, created_at)` y por `correlation_id`. Retención mínima de 90 días.

## Reserva y entrega

### `inventory_reservations`

| Columna | Restricción |
|---------|-------------|
| `id` | UUID, PK |
| `order_id` | FK única: una reserva por compra |
| `status` | `ACTIVE`, `RELEASED`, `CONFIRMED` |
| `expires_at` | no nulo |

### `inventory_reservation_items`

| Columna | Restricción |
|---------|-------------|
| `reservation_id` | FK |
| `product_id` | FK |
| `quantity` | entero `>= 1` |

Único `(reservation_id, product_id)`.

### `deliveries`

Solo existe para una compra `ACCEPTED` con inventario descontado (`inventory_deducted_at` no nulo y `unavailable_skus` vacío).

| Columna | Restricción |
|---------|-------------|
| `id` | UUID, PK |
| `order_id` | FK única |
| `status` | `PREPARING`, `SHIPPED`, `DELIVERED` |
| `recipient_name`, `phone`, `address_line`, `city`, `region` | copiados del snapshot de la orden |
| `next_transition_at` | nulo cuando está `DELIVERED` |

## Estados

No se mezclan.

### Compra

```text
PENDING_PAYMENT --vencimiento sin APPROVED--> ABANDONED
PENDING_PAYMENT --tercer rechazo o VOIDED--> CANCELLED
PENDING_PAYMENT --APPROVED y regla de stock--> ACCEPTED
ABANDONED --webhook APPROVED válido--> ACCEPTED
```

El comprador no dispara `ABANDONED → ACCEPTED`. No hay salida de `CANCELLED`.

### Transacción

```text
PENDING --DECLINED o ERROR o cancelación local--> REJECTED
PENDING --VOIDED--> CANCELLED
PENDING --APPROVED--> APPROVED
```

`APPROVED` es terminal. Un evento repetido no cambia efectos ya aplicados.

### Reserva

```text
ACTIVE --vencimiento, cancelación de la compra o VOIDED--> RELEASED
ACTIVE --APPROVED con stock suficiente--> CONFIRMED
```

En un pago tardío la reserva ya está `RELEASED`. El descuento, si hay stock, no reactiva esa reserva: descuenta `on_hand` y deja constancia en `inventory_deducted_at`. Si no hay stock, la reserva sigue `RELEASED` y `inventory_deducted_at` sigue nulo.

### Entrega

```text
PREPARING --30 minutos--> SHIPPED --30 minutos--> DELIVERED
```

Solo compras `ACCEPTED`. No hay integración logística.

## Índices adicionales

- `orders(status, reservation_expires_at)` para el vencimiento.
- `deliveries(status, next_transition_at)` para el scheduler.
- `cart_items(cart_id)`.
- `payment_transactions(reference)`.
