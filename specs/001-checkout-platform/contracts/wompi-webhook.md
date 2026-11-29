# Contrato del webhook de Wompi

**Ruta**: `POST /api/payments/wompi/webhook`  
**Fuente**: [Widget Checkout Web](https://docs.wompi.co/docs/colombia/widget-checkout-web/)  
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

La clave es `wompiTransactionId + status + timestamp` del evento válido. Si `webhook_receipts.dedup_key` ya existe, se responde `200` sin descontar, sin liberar y sin cambiar el estado.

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

La URL de retorno del widget solo lleva al frontend a `GET /orders/{orderId}` o al enlace firmado del invitado. Esa consulta muestra el estado guardado y no cambia la compra a `ACCEPTED` por query params del navegador.

Si el pago fue enviado y el webhook no llega en una ventana de espera (hasta 5 minutos), el comprador puede usar **"Volver a verificar el pago"** (`POST /orders/{orderId}/attempts/{attemptNumber}/verify`): el backend consulta directamente la API de Wompi Sandbox por `wompiTransactionId` (o referencia) y aplica exactamente esta misma transición idempotente.

## Parámetros que el backend entrega al widget

- `publicKey`
- `currency`: `COP`
- `amountInCents`
- `reference`
- `signature.integrity`: SHA-256 de `reference + amountInCents + COP + integritySecret`
- `redirectUrl`

No se entregan el secreto de integridad ni el secreto de eventos.
