# Guía de arranque y validación

**Funcionalidad**: `001-checkout-platform`  
Esta guía comprueba que el entorno y los flujos críticos pueden ejecutarse. No incluye la implementación.

## Prerrequisitos

- Node.js LTS vigente en el equipo de desarrollo.
- Docker y Docker Compose.
- Una cuenta de Wompi Sandbox con llave pública, secreto de integridad y secreto de eventos.
- El comercio de Wompi debe apuntar el evento `transaction.updated` a `https://<api>/api/payments/wompi/webhook` cuando se pruebe el webhook real. En local puede usarse un túnel HTTPS.

## Variables

El backend lee solo su entorno. El frontend solo recibe la URL del API.

| Variable | Uso |
|----------|-----|
| `DATABASE_URL` | PostgreSQL |
| `JWT_SECRET` | Firma de JWT `GUEST` y `USER` |
| `GUEST_SESSION_DAYS` | `7` |
| `GUEST_ORDER_LINK_DAYS` | `30` |
| `RESERVATION_MINUTES` | `30` |
| `PAYMENT_WAIT_MINUTES` | `5` |
| `SEED_PRODUCTS_URL` | `https://dummyjson.com/products?limit=30` |
| `SEED_PRICE_MULTIPLIER_COP` | Factor entero para convertir precios origen a centavos COP (por defecto `400000` o configurable) |
| `WOMPI_PUBLIC_KEY` | Se puede enviar al frontend |
| `WOMPI_INTEGRITY_SECRET` | Solo backend |
| `WOMPI_EVENTS_SECRET` | Solo backend |
| `WOMPI_REDIRECT_URL` | Ruta pública de resultado |
| `CORS_ORIGIN` | Origen del SPA |

No se commitea un archivo con secretos reales.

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

## Escenarios que deben pasar

Los detalles de campos están en `data-model.md` y `contracts/http-api.md`.

1. **Catálogo**: el listado muestra SKU, precio, disponibilidad e imagen principal. Un producto sin imágenes muestra la predeterminada. Un SKU duplicado en la carga se rechaza.
2. **Invitado**: `POST /auth/guest` devuelve un JWT `GUEST`. Con ese token se arma el carrito y se recupera después de recargar. Otro invitado no lo lee.
3. **Renovación**: una petición antes de 7 días devuelve `X-Renewed-Access-Token`. Un JWT vencido no recupera el carrito.
4. **Login**: un carrito de invitado con productos reemplaza el del usuario y no mezcla ambos. Uno vacío no lo reemplaza. Las compras del invitado no aparecen en el historial del usuario.
5. **Precio**: si el precio cambia entre la cotización y la compra, sin `confirmPrice`, la respuesta es `409` y no hay pedido.
6. **Checkout**: el backend calcula el subtotal, pasa el carrito a estado `CHECKOUT` y guarda en la orden el snapshot de contacto/dirección y productos (`sku`, nombre, descripción e imagen principal). La referencia termina en `-1`. El frontend no recibe secretos.
7. **Cierre del widget**: el intento pasa a `REJECTED`. Con stock y reserva vigente, el siguiente intento usa `-2` o `-3` de inmediato sin esperar 5 minutos.
8. **Tercer rechazo**: la compra queda `CANCELLED` y la reserva `RELEASED`.
9. **Vencimiento**: a los 30 minutos sin `APPROVED`, la compra queda `ABANDONED` y el stock reservado vuelve.
10. **Webhook tardío aprobado y verificación manual**: la compra pasa a `ACCEPTED`. Si hay stock, se descuenta una vez y nace la entrega en preparación. Si no hay, no se descuenta, no se crea entrega automática y la respuesta de consulta muestra los SKU no disponibles. Un segundo evento igual no descuenta otra vez. Si el webhook demora hasta 5 minutos tras enviar el pago, el botón "Volver a verificar el pago" consulta a Wompi desde el backend por `wompiTransactionId`.
11. **Redirección**: volver del widget no pasa la compra a `ACCEPTED`.
12. **Entrega**: una compra aceptada nace en preparación y el scheduler la pasa a enviado y luego a entregado, con 30 minutos entre estados.
13. **Usuario**: cerrar sesión invalida el token y el siguiente login recupera el carrito.

## Despliegue de referencia

El diseño elegido está en `research.md`: S3 y CloudFront para el SPA, y una EC2 con Docker Compose para el API y PostgreSQL. El webhook de Wompi debe usar la URL HTTPS del API, no la del bucket.
