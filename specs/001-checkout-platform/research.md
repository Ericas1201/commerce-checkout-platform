# Investigación técnica: plataforma de checkout

**Funcionalidad**: `001-checkout-platform`  
**Fecha**: 2026-11-28  
**Entradas**: `spec.md`, `.specify/memory/constitution.md`

Cada decisión de esta fase cierra un punto técnico. No cambia las reglas de negocio ya aprobadas.

## 1. Forma de despliegue del backend

- **Decisión**: Monolito modular NestJS en un solo proceso, con un módulo por dominio.
- **Rationale**: La Constitución y el alcance piden una solución sencilla y de bajo costo. Los dominios se comunican por casos de uso dentro del mismo proceso, no por red.
- **Alternativas consideradas**: Microservicios por dominio, rechazados por costo, operación y complejidad. Varios contenedores de aplicación sin separación de datos, rechazados porque no aportan un límite real.

## 2. Topología AWS

- **Decisión**: Frontend estático en S3 con CloudFront. Backend y PostgreSQL en una instancia EC2 pequeña mediante Docker Compose. TLS del API con un proxy inverso en la misma instancia. Secretos en el entorno de la instancia o en SSM Parameter Store. Health check `GET /api/health`. Logs de contenedor.
- **Rationale**: Cumple Docker, PostgreSQL, HTTPS y AWS sin balanceador, sin Fargate y sin RDS mientras el reto no exija copias gestionadas. El costo dominante es una instancia pequeña y el almacenamiento de S3.
- **Alternativas consideradas**:
  - App Runner + RDS: menos operación, costo mensual mayor.
  - ECS Fargate + ALB + RDS: rechazada para este alcance por el costo fijo del balanceador y de Fargate.
  - Solo local con Docker: válida para desarrollo, insuficiente como despliegue AWS.

La promoción a RDS queda como paso posterior si se necesitan copias de seguridad gestionadas. No forma parte del diseño inicial.

## 3. Firma e integración de Wompi

- **Decisión**: La integración usa Wompi API sin Widget. `GET /payments/client-config` entrega al frontend la llave pública del comercio, la llave pública de tokenización y los tokens de aceptación. El formulario cifra temporalmente los datos con JWE (`RSA-OAEP-256` + `A256GCM`) y los envía únicamente cifrados a `POST /payments/transactions`. El backend crea el intento local `PENDING`, tokeniza mediante `POST /tokens/cards` y crea el cobro mediante `POST /transactions`. Genera `reference`, `amountInCents`, `currency = COP` y la firma de integridad SHA-256 como string. El token `tok_*`, la llave privada, el secreto de integridad y el secreto de eventos permanecen en backend.
- **Confirmación**: El webhook `transaction.updated` valida el checksum y aplica el resultado. Como respaldo, `/checkout/result` ejecuta polling automático hasta 5 minutos e invoca el endpoint `/verify`, que consulta `GET /transactions/{id}` y aplica la misma transición idempotente. Una respuesta inicial `PENDING` no confirma la compra.
- **Rationale**: La tokenización evita que el backend reciba PAN/CVV en claro y elimina la dependencia de un script externo o de redirecciones. La firma recomendada es SHA-256 de `reference + amountInCents + currency + integritySecret`; el checksum del webhook es SHA-256 de los valores de `signature.properties`, en ese orden, más `timestamp` y el secreto de eventos.
- **Alternativas consideradas**: Widget Checkout Web, descartado para mantener toda la experiencia dentro de la plataforma. Calcular la firma o tokenizar con la llave privada en frontend, rechazado porque expone secretos. Enviar tarjeta en claro al backend, rechazado por seguridad y alcance PCI.

No se integra una API de reembolso. La especificación no la exige y Wompi Sandbox no garantiza una reversión automática para todos los métodos.

## 4. Pago aprobado después de abandonar la compra

- **Decisión**: Un job libera la reserva y marca la compra `ABANDONED` cuando vence el plazo sin un pago aprobado. Si después llega un webhook válido con estado `APPROVED`, la compra pasa a `ACCEPTED` y se revalida el stock. Si todas las líneas tienen existencias, se descuentan en la misma transacción de base de datos y la reserva queda `CONFIRMED` por el descuento directo. Si falta alguna, la compra permanece `ACCEPTED`, no se descuenta inventario y se guardan los SKU no disponibles para mostrarlos. Una segunda aprobación no vuelve a descontar.
- **Rationale**: Sigue la aclaración aprobada. El comprador no puede reabrir la compra; solo el webhook válido cambia `ABANDONED` a `ACCEPTED`.
- **Alternativas consideradas**: Dejar la compra abandonada y conciliar a mano, rechazada por la aclaración. Reabrir un intento de pago para el comprador, rechazada. Llamar a un reembolso automático, rechazada.

## 5. Cancelación y reintentos

- **Decisión**: Cada llamada a `POST /payments/transactions` crea un nuevo intento local `PENDING` antes de tokenizar. Si la tokenización o creación del cobro falla, el intento pasa a `REJECTED`. El siguiente intento puede generarse si el número es menor a 3, la reserva sigue activa y el stock alcanza. La referencia es `{orderCode}-{n}` con `n` en 1, 2 o 3. Mientras una transacción siga `PENDING`, no se crea otra en paralelo. El endpoint `/close` permite cancelar un intento local pendiente, pero no participa en el cierre normal del formulario de tarjeta.
- **Rationale**: Crear el intento al pulsar **Pagar** evita consumir intentos al cancelar el formulario antes de cobrar. Bloquear un segundo intento mientras el anterior sigue pendiente evita dos cobros aprobados a la vez y mantiene el máximo de tres intentos y el descuento único.
- **Alternativas consideradas**: Crear el intento al abrir el formulario, descartada porque consume intentos sin una operación de cobro. Crear el siguiente intento sin cerrar el anterior, rechazada por el riesgo de doble aprobación. Tratar una cancelación local como `VOIDED` de Wompi, rechazada porque son operaciones distintas.

Mapeo de estados de Wompi:

| Estado Wompi | Estado de la transacción | Efecto en la compra |
|---------------|--------------------------|---------------------|
| `PENDING` | `PENDING` | Sigue pendiente de pago, reserva activa |
| `APPROVED` | `APPROVED` | Pasa a `ACCEPTED` y aplica la regla de stock |
| `DECLINED` | `REJECTED` | Consume el intento; la reserva sigue si quedan intentos y no venció |
| `VOIDED` | `CANCELLED` | La compra pasa a `CANCELLED` y la reserva se libera |
| `ERROR` | `REJECTED` | Se trata como rechazo del intento |

## 6. Concurrencia de inventario

- **Decisión**: Cada producto tiene una fila de inventario. Reservar o descontar usa una transacción de PostgreSQL con bloqueo pesimista de esas filas, en orden estable por identificador de producto. La reserva guarda la cantidad apartada. Disponible para una compra nueva es `on_hand - reserved`.
- **Rationale**: Evita la sobreventa con el mecanismo que pide la Constitución, sin una cola externa.
- **Alternativas consideradas**: Bloqueo optimista solo con versión, útil como complemento, insuficiente como única barrera si dos checkouts leen el mismo saldo. Redis para reservas, rechazado por costo y por un segundo almacén.

## 7. Identidad y renovación

- **Decisión**: JWT de acceso con claim `tokenType` (`GUEST` o `USER`), `sub` (`userId` o `guestSessionId`) y `tokenVersion`, sin viajar permisos en el JWT. Un guard unificado verifica el JWT y consulta los permisos permitidos para ese `tokenType` en la tabla `identity_permissions` de PostgreSQL. El invitado dura 7 días. Cada petición autenticada de un invitado no vencido emite otro JWT con un nuevo vencimiento de 7 días y lo devuelve en la cabecera `X-Renewed-Access-Token`. El usuario y la sesión de invitado tienen `tokenVersion`. Cerrar sesión incrementa esa versión e invalida los JWT anteriores. El carrito `ACTIVE` del usuario permanece. Al vencer el invitado, su carrito queda inaccesible y uno nuevo no lo hereda.
- **Rationale**: Cumple la vigencia, la renovación con el uso y la revocación sin guardar cada JWT. El enlace de consulta de la compra es independiente: HMAC de `orderId` y expiración, 30 días configurables.
- **Alternativas consideradas**: Refresh token en tabla, más superficie de la necesaria para el invitado. Sesión de servidor, contraria al JWT exigido.

Contraseñas con Argon2id (memoria `65536 KiB`, iteraciones `3`, paralelismo `1`, salt `16` bytes y hash `32` bytes), configurables por entorno y validadas al arranque. La política exige entre 12 y 128 caracteres y rechaza contraseñas comunes o filtradas. El login aplica rate limiting y bloqueo temporal; la recuperación usa tokens de un solo uso hasheados con expiración de 30 minutos.

## 8. SKU y seeder inicial de catálogo (`dummyjson.com`)

- **Decisión actualizada**: El seeder inicial (`npm run seed`) consume `https://dummyjson.com/products?limit=30` (configurable mediante `SEED_PRODUCTS_URL`, con respaldo determinista local para entornos sin red o pruebas automáticas) y genera automáticamente tanto el **SKU** como el **stock inicial** de cada producto.
- **Regla de SKU automático**: Para mantener idempotencia al reejecutar el seeder y cumplir el patrón `^[A-Z0-9][A-Z0-9-]{2,31}$` (índice único en BD, distinto del UUID interno), el generador produce un SKU **determinista** por producto origen (por ejemplo `DJ-0001-<SLUG>` normalizado y truncado a 32 caracteres válidos). No se generan SKU aleatorios en runtime de petición HTTP; la capa de dominio/persistencia sigue validando y rechazando cualquier producto sin SKU o con SKU duplicado (`FR-005`).
- **Regla de stock y precios en seeder**: El stock (`inventory.on_hand`) se genera automáticamente por producto (aprovechando `stock` de la fuente cuando sea entero válido `>= 0` o asignando un stock inicial automático determinista/acotado, dejando `reserved = 0` en carga inicial y sin sobrescribir reservas activas al reejecutar). El precio se convierte a centavos COP enteros (`price_cents > 0`, configurable vía `SEED_PRICE_MULTIPLIER_COP`).
- **Imágenes en seeder**: Se toman hasta 5 URLs por producto (`images` / `thumbnail`, marcando la primera como `is_primary = true`), asegurando al menos un producto con múltiples imágenes y al menos un producto sin imágenes (p. ej. omitiendo imágenes en un ítem designado del lote o en un ítem adicional de prueba) para validar el fallback predeterminado (`FR-009`).
- **Alternativas consideradas**: SKU completamente aleatorio en cada corrida, rechazado porque rompería la idempotencia del seeder creando duplicados en `npm run seed`. Catálogo estático hardcodeado sin fuente externa, reemplazado por la carga desde `dummyjson.com/products?limit=30`.

## 9. Imágenes

- **Decisión recomendada**: En esta versión las imágenes son URL persistidas en `product_images`. Una fila por producto tiene `is_primary = true` mediante índice único parcial. Máximo 5 imágenes por producto. Formatos de la URL servida: JPEG, PNG o WebP. No hay carga de archivos ni bucket de medios, porque no hay panel administrativo. Si una URL falla en el navegador, la interfaz muestra el asset local predeterminado.
- **Rationale**: Cumple galería, imagen principal e imagen predeterminada sin un servicio de almacenamiento adicional.
- **Alternativas consideradas**: Subir binarios a S3, rechazada para esta versión por el alcance y el costo. Guardar binarios en PostgreSQL, rechazada por el tamaño de las filas.

## 10. Entrega

- **Decisión**: Al pasar la compra a `ACCEPTED` se crea la entrega en `PREPARING` con `next_transition_at = now + 30 minutos`. Un scheduler interno, cada minuto, avanza las entregas vencidas: `PREPARING` → `SHIPPED` → `DELIVERED`. Cada avance programa los siguientes 30 minutos. No consulta transportadoras.
- **Rationale**: El comportamiento aprobado es un proceso periódico cada 30 minutos. Revisar cada minuto solo cumple esa cita; el estado no cambia antes de 30 minutos.
- **Alternativas consideradas**: Cron externo, rechazado porque agrega un servicio. Avance manual, rechazado porque no hay panel.

## 11. Total de la compra

- **Decisión**: `amountInCents` es la suma de `unitPriceCents * quantity` de las líneas, calculada en el backend. No hay envío ni cargos base en esta versión. Esos conceptos no se envían a Wompi como valores distintos.
- **Rationale**: Aclaración aprobada en la especificación. La Constitución pide calcularlos cuando correspondan; aquí no corresponden.
- **Alternativas consideradas**: Tarifa fija inventada, rechazada. Cálculo por dirección, rechazado por la opción aprobada.

## 12. ROP en los casos de uso

- **Decisión**: Tipo `Result<T, AppError>` con `ok`, `err`, `map` y `andThen`. Los casos de uso no lanzan errores de negocio. El controlador traduce `err` a HTTP. Las excepciones quedan para fallos técnicos no previstos y las atrapa un filtro global.
- **Rationale**: Es el requisito de Railway Oriented Programming de la Constitución, sin meter TypeORM ni HTTP en el dominio.
- **Alternativas consideradas**: Excepciones de negocio como flujo principal, rechazadas porque mezclan el fallo esperado con el fallo técnico.

## 13. Metas de capacidad

- **Decisión recomendada**: El alcance es un reto de demostración, no un SLA de negocio. Objetivo técnico inicial: p95 menor a 500 ms en catálogo y carrito sobre la instancia única, y ausencia de sobreventa en la prueba de checkouts concurrentes.
- **Rationale**: La especificación dejó las métricas de rendimiento para el plan. No se promueven a requisito funcional.
- **Alternativas consideradas**: Definir un porcentaje de aprobación de pagos, rechazado porque depende de Wompi y ya se retiró de los criterios de éxito.

## 14. Endurecimiento de seguridad

- **Decisión**: Aplicar Argon2id para contraseñas; JWT con `issuer`, `audience`, allowlist de algoritmo (`HS256`/`RS256`), TTL USER de 15 minutos y GUEST de 7 días, revocación por `tokenVersion`; Helmet con CSP y headers de seguridad; CORS con allowlist; body limit de 100 kb; rate limiting por IP y por identidad; `ValidationPipe` con `whitelist`, `forbidNonWhitelisted` y `transform`; errores genéricos sin stack ni secretos; auditoría de eventos críticos; HTTPS/TLS y HSTS; PostgreSQL no expuesto; contenedores no root; escaneo de dependencias e imágenes en CI.
- **Rationale**: Cumple los requisitos SEC, reduce la superficie de ataque y mantiene la trazabilidad sin acoplar la seguridad a una sola capa. El token USER no se persiste en `localStorage`; el GUEST puede persistirse con expiración y CSP estricta para conservar el carrito tras recargar.
- **Alternativas consideradas**: bcrypt, rechazado por la enmienda constitucional. Cookies HttpOnly para todos los tokens, pospuesto porque el contrato actual usa Bearer y el alcance no exige rehacer la autenticación. Guardar tokens USER en `localStorage`, rechazado por el riesgo de XSS.

## 15. Ambiente Wompi UAT Sandbox

- **Decisión**: Para las llaves de prueba `stagtest_*` proporcionadas, usar `WOMPI_API_BASE_URL=https://api-sandbox.co.uat.wompi.dev/v1`. Las llaves tienen prefijos `pub_stagtest_`, `prv_stagtest_`, `stagtest_events_` y `stagtest_integrity_`. No funcionan contra `https://sandbox.wompi.co/v1`, que espera `pub_test_`/`prv_test_`.
- **Rationale**: La verificación directa contra el API UAT confirmó que la llave pública obtiene el comercio y la privada autentica; el Sandbox estándar las rechaza por ambiente. El ambiente UAT es el que corresponde a las credenciales entregadas para la prueba.
- **Alternativas consideradas**: Usar el Sandbox estándar de la documentación, rechazado porque las llaves entregadas no pertenecen a ese ambiente. Usar el usuario y contraseña compartidos, rechazado porque la sesión puede cerrarse y las API keys son el mecanismo previsto.
