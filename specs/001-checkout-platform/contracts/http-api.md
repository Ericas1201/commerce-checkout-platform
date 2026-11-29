# Contratos HTTP

**Base**: `/api`  
**Autenticación**: `Authorization: Bearer <jwt>`  
**Documentación generada**: Swagger/OpenAPI en `/api/docs`  
**Importes**: enteros en centavos COP  
**Errores de negocio**: cuerpo `{ "code": string, "message": string, "details": object }`

El controlador no decide la regla. Traduce el `Result` del caso de uso.

## Públicos

| Método | Ruta | Efecto |
|--------|------|--------|
| `GET` | `/health` | Estado del proceso y de la base |
| `GET` | `/catalog/products` | Listado con nombre, descripción, precio, disponibilidad, SKU e imagen principal o predeterminada |
| `GET` | `/catalog/products/{sku}` | Detalle, galería e imagen principal |
| `POST` | `/auth/guest` | Crea o recupera la sesión de invitado y devuelve JWT `GUEST` |
| `POST` | `/auth/register` | Crea usuario y JWT `USER`. Si llega `Authorization: Bearer <guestJwt>`, transfiere el carrito |
| `POST` | `/auth/login` | JWT `USER` (con `sub`/`userId`). Si llega `Authorization: Bearer <guestJwt>`, transfiere el carrito |
| `POST` | `/auth/password/forgot` | Solicita recuperación; responde `202` genérico sin revelar si el correo existe |
| `POST` | `/auth/password/reset` | Canjea un token de un solo uso, cambia la contraseña y revoca sesiones |
| `GET` | `/guest-orders/{token}` | Estado de la compra firmada, si el token no venció |

`POST /auth/login` y `POST /auth/register` con `Authorization: Bearer <guestJwt>`:

- Verifican el JWT en `Authorization: Bearer` y validan su `tokenType = GUEST` vigente y no cerrado (`sub` del invitado).
- Emiten un nuevo JWT `USER` con `sub` (`userId`) / `aud` y `tokenType = USER`.
- Si el carrito `ACTIVE` del invitado tiene líneas, el carrito `ACTIVE` previo del usuario pasa a `REPLACED`, se quitan las líneas no disponibles y se suman duplicados internos en el carrito transferido.
- Si el carrito de invitado está vacío o el JWT `GUEST` venció, se conserva el carrito `ACTIVE` del usuario.
- Se cierra la sesión de invitado (`closed_at`).
- No mueve compras ni historial.

La respuesta informa las líneas transferidas y las omitidas.

## Protegidos por permisos en BD (`tokenType` + tabla `identity_permissions`)

Requieren JWT vigente verificado por el guard de permisos, que extrae `tokenType` (`GUEST` o `USER`) y consulta la tabla `identity_permissions` sin transportar permisos dentro del JWT.

| Método | Ruta | Permiso requerido (`GUEST` / `USER`) | Efecto |
|--------|------|----------------------------------------|--------|
| `GET` | `/cart` | `CART_READ` (`GUEST`, `USER`) | Carrito `ACTIVE` del dueño, con totales recalculados |
| `POST` | `/cart/items` | `CART_WRITE` (`GUEST`, `USER`) | Agrega por SKU y cantidad. No reserva inventario |
| `PATCH` | `/cart/items/{productId}` | `CART_WRITE` (`GUEST`, `USER`) | Cambia la cantidad |
| `DELETE` | `/cart/items/{productId}` | `CART_WRITE` (`GUEST`, `USER`) | Quita la línea |
| `POST` | `/checkout/quotes` | `CHECKOUT_CREATE` (`GUEST`, `USER`) | Recalcula precios y stock. No crea la compra |
| `POST` | `/checkout/orders` | `CHECKOUT_CREATE` (`GUEST`, `USER`) | Pasa carrito a `CHECKOUT`, crea compra con snapshot completo e intento `-1` |
| `GET` | `/orders/{orderId}` | `ORDER_READ_OWN` (`GUEST`, `USER`) | Estado de compra, pago, reserva y entrega propios |
| `POST` | `/orders/{orderId}/attempts` | `PAYMENT_RETRY` (`GUEST`, `USER`) | Crea el intento 2 o 3 |
| `POST` | `/orders/{orderId}/attempts/{attemptNumber}/close` | `PAYMENT_CLOSE` (`GUEST`, `USER`) | Cerrar el widget cuenta como rechazo y habilita reintento inmediato |
| `POST` | `/orders/{orderId}/attempts/{attemptNumber}/verify` | `ORDER_VERIFY_PAYMENT` (`GUEST`, `USER`) | Consulta Wompi por `wompiTransactionId` (tras espera/sin webhook) y sincroniza estado de forma idempotente |
| `GET` | `/me` | `PROFILE_READ` (`USER`) | Perfil propio |
| `PATCH` | `/me` | `PROFILE_WRITE` (`USER`) | Actualiza perfil propio |
| `PATCH` | `/me/password` | `PASSWORD_CHANGE` (`USER`) | Cambia la contraseña e incrementa `token_version` |
| `POST` | `/auth/logout` | `SESSION_LOGOUT` (`USER`) | Incrementa `token_version` y conserva el carrito `ACTIVE` |
| `GET` | `/orders` | `ORDER_LIST_OWN` (`USER`) | Historial propio, vacío si no hay compras |

### Cotización

`POST /checkout/quotes` responde:

- `subtotalCents`
- líneas con precio vigente, cantidad y disponibilidad
- `priceChanged`
- `blockedSkus`

Si `priceChanged` es verdadero, `POST /checkout/orders` exige `confirmPrice: true`. Si no llega, responde `409` con el total nuevo y no crea la compra. Los productos no disponibles rechazan el checkout completo.

### Crear compra

`POST /checkout/orders` recibe los datos de contacto y entrega (`fullName`, `email`, `phone`, `addressLine`, `city`, `region`, `notes`) y `confirmPrice`.

Si es válido:

1. Bloquea las filas de inventario.
2. Pasa el carrito `ACTIVE` a estado `CHECKOUT` (independientemente del resultado del pago posterior).
3. Crea `orders` en `PENDING_PAYMENT` con snapshot de contacto y dirección de despacho, las líneas fotografiadas (`sku`, `productName`, `productDescription`, `productMainImageUrl`, `quantity`, `unitPriceCents`) y la reserva `ACTIVE` por 30 minutos configurables.
4. Crea la transacción `PENDING` con referencia `{code}-1`.
5. Devuelve los parámetros del widget: referencia, monto en centavos, moneda, llave pública y firma. No devuelve secretos.
6. Para un invitado, devuelve también el enlace firmado, vigente 30 días configurables.

Un carrito vacío responde `422`.

### Siguiente intento, cierre del widget y verificación manual

`POST /orders/{orderId}/attempts` solo crea la transacción si:

- la anterior está `REJECTED`;
- el intento nuevo es 2 o 3;
- la reserva sigue `ACTIVE`;
- todos los productos de la compra tienen stock.

Si falta stock, no crea la transacción y no consume el número. La respuesta lista cada SKU como disponible o no.

Cerrar el widget con `POST .../close` marca la transacción `PENDING` como `REJECTED` y `closed_by_customer = true`. El cliente puede pedir el siguiente intento **de inmediato sin esperar 5 minutos**, con las condiciones anteriores.

Si el comprador envió un pago en el widget y no ha llegado el webhook, el frontend espera hasta 5 minutos (`PAYMENT_WAIT_MINUTES = 5`) mostrando el botón **"Volver a verificar el pago"**, el cual invoca `POST /orders/{orderId}/attempts/{attemptNumber}/verify` (con `wompiTransactionId` opcional desde la redirección). El backend consulta el estado real en Wompi Sandbox y aplica la misma transición idempotente que el webhook (`APPROVED`, `DECLINED`, `ERROR`, `VOIDED` o `PENDING`).

Una transacción que sigue `PENDING` impide crear otra en paralelo (`ATTEMPT_STILL_PENDING`).

Una compra o carrito de otro usuario responde `404` o `403` sin filtrar datos. Un `GUEST` que intente acceder a rutas sin permiso asignado en `identity_permissions` (como `GET /orders` o `/me`) recibe `403 FORBIDDEN`.

## Webhook

| Método | Ruta | Autenticación |
|--------|------|----------------|
| `POST` | `/payments/wompi/webhook` | Checksum de eventos, no JWT |

El detalle del cuerpo y de la idempotencia está en `contracts/wompi-webhook.md`.

## Cabecera de renovación

Si el JWT `GUEST` todavía no vence, la respuesta incluye `X-Renewed-Access-Token`. El frontend lo guarda y descarta el anterior. Un JWT vencido no renueva y no lee el carrito.

## Seguridad

- Contraseñas: Argon2id con los parámetros de la Constitución; política de 12 a 128 caracteres; respuestas genéricas.
- JWT: `issuer`, `audience`, allowlist `HS256`/`RS256`, TTL USER 15 min y GUEST 7 días; `tokenVersion` en cada petición.
- Headers: Helmet con CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`; HSTS en producción.
- CORS: allowlist explícita; nunca `*` con credenciales.
- Límites: body `100kb`; login 5/min por IP y por cuenta; registro 3/h; recuperación 3/h; checkout 10/min; webhook 100/min.
- Validación: `ValidationPipe` con `whitelist`, `forbidNonWhitelisted` y `transform`.
- Errores: `{ code, message, details }` sin stack, SQL ni secretos; `429` con `Retry-After`; `413` para cuerpos excesivos.
- Recuperación: token de 32 bytes, hash en base de datos, un solo uso, 30 minutos.
- Webhook: checksum en tiempo constante y validación de `reference`, `amount_in_cents` y `currency`.

## Códigos usados por los casos de uso

| Código | HTTP | Situación |
|--------|------|-----------|
| `CART_EMPTY` | 422 | Checkout sin líneas |
| `PRICE_CONFIRMATION_REQUIRED` | 409 | El precio cambió y no llegó `confirmPrice` |
| `PRODUCT_UNAVAILABLE` | 422 | Checkout o intento sin stock suficiente |
| `ORDER_NOT_REOPENABLE` | 409 | El comprador intenta pagar una compra abandonada |
| `ATTEMPT_LIMIT_REACHED` | 409 | Ya hubo tres intentos |
| `ATTEMPT_STILL_PENDING` | 409 | El intento anterior no está rechazado |
| `RESERVATION_EXPIRED` | 409 | La reserva ya no está activa |
| `FORBIDDEN` | 403 | Token de otro tipo o de otro dueño |
| `INVALID_WEBHOOK` | 401 | Firma de Wompi inválida |
| `WEBHOOK_AMOUNT_MISMATCH` | 400 | `amount_in_cents`, `currency` o `reference` no coincide con la transacción |
| `TOO_MANY_REQUESTS` | 429 | Rate limit excedido; incluye `Retry-After` |
| `PAYLOAD_TOO_LARGE` | 413 | Cuerpo mayor a `BODY_LIMIT` |
| `VALIDATION_ERROR` | 400 | DTO inválido o campo no permitido |
