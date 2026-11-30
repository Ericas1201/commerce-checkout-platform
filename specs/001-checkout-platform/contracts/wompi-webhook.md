# Contrato del webhook de Wompi

**Ruta**: `POST /api/payments/payment_provider/webhook`

**Fuente**: [Métodos de pago y tokenización](https://docs.wompi.co/en/docs/colombia/metodos-de-pago/) y [Transacciones](https://docs.wompi.co/en/docs/colombia/transacciones/)

**Evento atendido**: `transaction.updated`

## Validación

1. Leer `signature.properties`, `signature.checksum` y `timestamp`.
2. Concatenar, en el orden de `properties`, los valores señalados dentro de `data`, luego `timestamp` y el secreto de eventos.
3. Comparar el SHA-256 con `checksum` en tiempo constante.
4. Si no coincide, responder `401` y no modificar compras ni inventario.
5. Si la referencia no existe, responder `200` y no modificar otras compras. El evento queda registrado como desconocido.
6. Validar que `reference`, `amount_in_cents` y `currency` coincidan exactamente con la transacción y la orden almacenadas. Si no coinciden, responder `400` y auditar el rechazo.
7. Rechazar el evento si la transacción ya está en un estado terminal incompatible o si el evento es un replay no idempotente.
8. Limitar el cuerpo y la tasa del endpoint (`100/min` por IP) antes de procesar el evento.

Una firma inválida no recibe `200`, para que un error de configuración sea visible. Un evento válido ya procesado sí recibe `200`.

El endpoint recibe el cuerpo crudo necesario para verificar la firma, está excluido de la autenticación JWT y no registra secretos, checksums completos ni PII en logs.

## Idempotencia

La clave es `paymentProviderTransactionId + status + timestamp` del evento válido. Si `webhook_receipts.dedup_key` ya existe, se responde `200` sin descontar, sin liberar y sin cambiar el estado.

El procesamiento bloquea la fila de `orders` y las filas de `inventory` de sus productos.

## Efectos de un evento válido

La referencia termina en `-1`, `-2` o `-3` y apunta a una sola transacción.

| Estado Wompi | Transacción | Compra y reserva |
|---------------|-------------|------------------|
| `PENDING` | `PENDING` | Sin cambio de compra |
| `DECLINED` o `ERROR` | `REJECTED` | Si quedan intentos y la reserva sigue vigente, la reserva continúa. Al tercer rechazo, compra `CANCELLED` y reserva `RELEASED` |
| `VOIDED` | `CANCELLED` | Compra `CANCELLED` y reserva `RELEASED` |
| `APPROVED` | `APPROVED` | Ver pago aprobado |

## Pago aprobado

Si `orders.inventory_deducted_at` ya tiene valor, se actualiza la transacción y no se descuenta de nuevo.

Si la compra está `PENDING_PAYMENT` o `ABANDONED`:

1. Pasa a `ACCEPTED`.
2. Revalida cada SKU contra `on_hand - reserved` de otras compras. La reserva ya liberada de esta compra no cuenta como stock propio.
3. Si todos alcanzan, descuenta `on_hand`, marca `inventory_deducted_at`, si la reserva seguía `ACTIVE` la pasa a `CONFIRMED` y crea la entrega en `PREPARING` si todavía no existe.
4. Si alguno no alcanza, no descuenta, guarda esos SKU en `unavailable_skus`, la compra queda `ACCEPTED` y **no** se crea una entrega automática (sin stock no avanza a `DELIVERED`).

El carrito ya pasó a estado `CHECKOUT` al crearse la orden, por lo que una aprobación tardía nunca borra un carrito `ACTIVE` nuevo.

No se llama a una API de reembolso.

## Lo que no confirma el pago y verificación complementaria

La respuesta inicial de `POST /api/payments/transactions` suele ser `PENDING` y por sí sola no pasa la compra a `ACCEPTED`. La interfaz no depende de redirecciones del proveedor.

Mientras el pago sigue pendiente, el frontend ejecuta polling automático durante hasta 5 minutos e invoca `POST /orders/{orderId}/attempts/{attemptNumber}/verify`. El backend consulta `GET /transactions/{id}` en Wompi y aplica exactamente la misma transición idempotente. El webhook sigue siendo el mecanismo principal cuando está disponible; el polling es su respaldo.

## Integración previa: tokenización y transacción

Antes de poder recibir un resultado por webhook:

1. `GET /payments/client-config` entrega al frontend la llave pública de tokenización y los tokens de aceptación.
2. El frontend cifra temporalmente los datos de tarjeta con JWE (`RSA-OAEP-256` + `A256GCM`) y envía el JWE al backend.
3. El backend llama `POST /tokens/cards` con `{ payload: <JWE> }` y obtiene un token `tok_*` de un solo uso.
4. El backend llama `POST /transactions` con `payment_method.type = CARD`, `payment_method.token`, cuotas, tokens de aceptación, monto, moneda y referencia.
5. La firma de integridad se envía como `signature: <sha256>`, calculada con `reference + amountInCents + COP + integritySecret`.

El backend no entrega al frontend el token `tok_*`, la llave privada, el secreto de integridad ni el secreto de eventos. Tampoco persiste ni registra PAN o CVV.
