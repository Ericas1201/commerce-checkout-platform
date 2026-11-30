# Guía de arranque y validación

**Funcionalidad**: `001-checkout-platform`  
Esta guía comprueba que el entorno y los flujos críticos pueden ejecutarse. No incluye la implementación.

## Prerrequisitos

- Node.js LTS vigente en el equipo de desarrollo.
- Docker y Docker Compose.
- Una cuenta de Wompi Sandbox con llave pública, secreto de integridad y secreto de eventos.
- El comercio de Wompi debe apuntar el evento `transaction.updated` a `https://<api>/api/payments/payment_provider/webhook` cuando se pruebe el webhook real. En local puede usarse un túnel HTTPS; la página de resultado también sincroniza mediante polling.

## Variables

El backend lee solo su entorno. El frontend solo recibe la URL del API.

| Variable | Uso |
|----------|-----|
| `NODE_ENV` | `development`, `test` o `production` |
| `PORT` | Puerto del API (`3000`) |
| `DATABASE_URL` | PostgreSQL |
| `JWT_SECRET` | Firma de JWT `GUEST` y `USER` (mínimo 32 bytes aleatorios) |
| `JWT_ISSUER` | Emisor esperado del JWT |
| `JWT_AUDIENCE` | Audiencia esperada del JWT |
| `JWT_ALGORITHM` | `HS256` o `RS256`; allowlist explícita |
| `JWT_USER_TTL` | `15m` |
| `JWT_GUEST_TTL` | `7d` |
| `ARGON2_MEMORY_KIB` | `65536` |
| `ARGON2_TIME_COST` | `3` |
| `ARGON2_PARALLELISM` | `1` |
| `ARGON2_HASH_LENGTH` | `32` |
| `ARGON2_SALT_LENGTH` | `16` |
| `PASSWORD_MIN_LENGTH` | `12` |
| `PASSWORD_MAX_LENGTH` | `128` |
| `PASSWORD_RESET_TTL_MINUTES` | `30` |
| `LOGIN_MAX_ATTEMPTS` | `5` |
| `LOGIN_LOCK_MINUTES` | `15` |
| `THROTTLE_TTL` | Ventana global en segundos |
| `THROTTLE_LIMIT` | Límite global por IP |
| `AUTH_THROTTLE_LIMIT` | `5` por minuto en login |
| `CHECKOUT_THROTTLE_LIMIT` | `10` por minuto por identidad |
| `WEBHOOK_THROTTLE_LIMIT` | `100` por minuto por IP |
| `BODY_LIMIT` | `100kb` |
| `CORS_ORIGINS` | Lista separada por comas; nunca `*` con credenciales |
| `TRUST_PROXY` | `true` solo detrás de proxy conocido |
| `GUEST_SESSION_DAYS` | `7` |
| `GUEST_ORDER_LINK_DAYS` | `30` |
| `RESERVATION_MINUTES` | `30` |
| `PAYMENT_WAIT_MINUTES` | `5` |
| `SEED_PRODUCTS_URL` | `https://dummyjson.com/products?limit=30` |
| `SEED_PRICE_MULTIPLIER_COP` | Factor entero para convertir precios origen a centavos COP (por defecto `400000` o configurable) |
| `WOMPI_API_BASE_URL` | `https://api-sandbox.co.uat.wompi.dev/v1` para las llaves UAT |
| `WOMPI_PUBLIC_KEY` | Se puede enviar al frontend |
| `WOMPI_PRIVATE_KEY` | Solo backend |
| `WOMPI_INTEGRITY_SECRET` | Solo backend |
| `WOMPI_EVENTS_SECRET` | Solo backend |
| `WOMPI_REDIRECT_URL` | Ruta pública de resultado |
| `AUDIT_LOG_RETENTION_DAYS` | `90` o más |

No se commitea un archivo con secretos reales. El `.env` real queda en `.gitignore`; solo se versiona `.env.example` con placeholders.

Las llaves `stagtest_*` proporcionadas para la prueba pertenecen al Sandbox UAT y solo funcionan contra `https://api-sandbox.co.uat.wompi.dev/v1`; no funcionan contra `https://sandbox.wompi.co/v1`.

## Arranque local

Desde la raíz del repositorio de la funcionalidad, cuando existan los proyectos:

```bash
docker compose up -d postgres
```

```bash
cd backend && npm install && npm run migration:run && npm run seed && npm run start:dev
```

```bash
cd frontend && npm install && npm run dev
```

Comprobar:

```bash
curl -s http://localhost:3000/api/health
```

La respuesta debe indicar el proceso y la base en marcha. Swagger queda en `http://localhost:3000/api/docs`.

## Datos iniciales

El seeder (`npm run seed`) consulta `https://dummyjson.com/products?limit=30` (con respaldo local para pruebas sin red), genera automáticamente un SKU único determinista (`^[A-Z0-9][A-Z0-9-]{2,31}$`) y stock inicial por producto en `inventory`, convierte los precios a centavos COP enteros y guarda hasta 5 imágenes por producto (1 principal). La carga es idempotente por SKU, garantiza al menos un producto con múltiples imágenes y al menos un producto sin imágenes para validar la imagen predeterminada; ejecutarla dos veces no duplica SKU ni productos.

## Pruebas automáticas

```bash
cd backend && npm test -- --coverage
cd frontend && npm test -- --coverage
```

La cobertura de cada proyecto debe superar el 80 %. Los flujos de inventario, pagos, webhook y autenticación son obligatorios dentro de ese porcentaje, no solo el promedio global.

## Validación de seguridad

1. **Argon2id**: registrar un usuario y verificar en `users.password_hash` que el valor empieza por `$argon2id$` y no contiene la contraseña.
2. **Política**: el registro rechaza contraseñas de menos de 12 caracteres o comunes con un mensaje genérico.
3. **Rate limiting**: 5 intentos de login fallidos por minuto reciben `429` con `Retry-After`; la cuenta se bloquea temporalmente.
4. **Recuperación**: el token de recuperación es de un solo uso, expira en 30 minutos y la solicitud no revela si el correo existe.
5. **JWT**: un token con `issuer`, `audience` o algoritmo distinto se rechaza; cambiar la contraseña revoca los tokens anteriores por `tokenVersion`.
6. **Headers**: `curl -I http://localhost:3000/api/health` muestra `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` y, en producción, HSTS.
7. **CORS**: un origen no incluido en `CORS_ORIGINS` no recibe cabeceras de CORS.
8. **Body limit**: un cuerpo mayor a `BODY_LIMIT` recibe `413`.
9. **Webhook**: una firma inválida recibe `401`; un monto, moneda o referencia que no coincide se rechaza y se audita; un evento duplicado recibe `200` sin duplicar efectos.
10. **Errores**: una petición inválida no devuelve stack, SQL, rutas internas ni secretos.

## Escenarios que deben pasar

Los detalles de campos están en `data-model.md` y `contracts/http-api.md`.

1. **Catálogo**: el listado muestra SKU, precio, disponibilidad e imagen principal. Un producto sin imágenes muestra la predeterminada. Un SKU duplicado en la carga se rechaza.
2. **Invitado**: `POST /auth/guest` devuelve un JWT `GUEST`. Con ese token se arma el carrito y se recupera después de recargar. Otro invitado no lo lee.
3. **Renovación**: una petición antes de 7 días devuelve `X-Renewed-Access-Token`. Un JWT vencido no recupera el carrito.
4. **Login**: un carrito de invitado con productos reemplaza el del usuario y no mezcla ambos. Uno vacío no lo reemplaza. Las compras del invitado no aparecen en el historial del usuario.
5. **Precio**: si el precio cambia entre la cotización y la compra, sin `confirmPrice`, la respuesta es `409` y no hay pedido.
6. **Checkout**: el backend calcula el subtotal, pasa el carrito a estado `CHECKOUT` y guarda en la orden el snapshot de contacto/dirección y productos (`sku`, nombre, descripción e imagen principal). La transacción local se crea al pulsar **Pagar**, con referencia terminada en `-1`. El frontend no recibe secretos.
7. **Pago con tarjeta**: `GET /payments/client-config` entrega la llave pública de tokenización y aceptación; el frontend cifra la tarjeta con JWE; `POST /payments/transactions` tokeniza en `/tokens/cards` y crea el cobro en `/transactions`. El backend nunca recibe PAN/CVV en claro ni expone `tok_*`.
8. **Tercer rechazo**: la compra queda `CANCELLED` y la reserva `RELEASED`.
9. **Vencimiento**: a los 30 minutos sin `APPROVED`, la compra queda `ABANDONED` y el stock reservado vuelve.
10. **Webhook tardío aprobado y verificación automática**: la compra pasa a `ACCEPTED`. Si hay stock, se descuenta una vez y nace la entrega en preparación. Si no hay, no se descuenta, no se crea entrega automática y la respuesta de consulta muestra los SKU no disponibles. Un segundo evento igual no descuenta otra vez. Mientras el pago está pendiente, `/checkout/result` consulta periódicamente `/verify` durante hasta 5 minutos como respaldo del webhook.
11. **Confirmación segura**: una respuesta `PENDING`, una recarga o cualquier query param no pasan la compra a `ACCEPTED`; solo el webhook validado o la consulta backend a `GET /transactions/{id}` aplican el resultado.
12. **Entrega**: una compra aceptada nace en preparación y el scheduler la pasa a enviado y luego a entregado, con 30 minutos entre estados.
13. **Usuario**: cerrar sesión invalida el token y el siguiente login recupera el carrito.

## Despliegue de referencia

El diseño elegido está en `research.md`: S3 y CloudFront para el SPA, y una EC2 con Docker Compose para el API y PostgreSQL. El webhook de Wompi debe usar la URL HTTPS del API, no la del bucket.
