<!--
Informe de Impacto de Sincronización
Cambio de versión: 2.4.0 → 3.0.0

Secciones añadidas:
- 8.1 Contraseñas y autenticación
- 8.2 Sesiones y JWT
- 8.3 Controles de abuso
- 8.4 Seguridad de pagos Wompi
- 8.5 Infraestructura y secretos
- 8.6 Auditoría y monitoreo
- 8.7 Pruebas de seguridad

Secciones modificadas:
- 8. Seguridad
- 9. Calidad y pruebas
- 11. Reglas de trabajo de los agentes de IA
- Estrategia de autenticación (Argon2id, política de contraseñas y recuperación)
- Integración con Wompi API: JWE, tokenización `/tokens/cards`, transacciones `/transactions` y webhooks

Principios modificados:
- 8. Seguridad
- 9. Calidad y pruebas

Secciones eliminadas:
- Ninguna.

Decisiones pendientes para la especificación:
- Ninguna. Los parámetros de Argon2id, los TTL de JWT y los límites de abuso quedan fijados en esta enmienda.

TODOs pendientes:
- Ninguno.
-->

# Constitución del proyecto: plataforma de checkout y pagos

## Principios fundamentales

Toda la documentación generada para este proyecto DEBE estar escrita en español, incluyendo especificaciones, planes, tareas, decisiones técnicas y documentación funcional. Los nombres técnicos, comandos, librerías y conceptos propios de programación PUEDEN conservarse en inglés.

### 1. Tecnologías del frontend

El frontend DEBE construirse con las siguientes tecnologías:

- Vue 3 con TypeScript.
- Aplicación SPA (Single Page Application).
- Vue Router para navegación.
- Vuex 4 para gestión de estado global.
- PrimeVue 4 para componentes de interfaz.
- Tailwind CSS para utilidades de estilos.
- SCSS con metodología SMACSS para organización de estilos.
- Axios para peticiones HTTP.
- Jest para pruebas unitarias.

### 2. Tecnologías del backend

El backend DEBE construirse con las siguientes tecnologías:

- NestJS con TypeScript.
- Clean Architecture.
- Arquitectura Hexagonal (Ports and Adapters).
- Railway Oriented Programming (ROP).
- TypeORM como ORM.
- PostgreSQL como base de datos.
- Jest para pruebas unitarias.
- Swagger/OpenAPI para documentación de API.

### 3. Arquitectura del backend

El backend DEBE separar las responsabilidades en:

- Domain: entidades, reglas de negocio y objetos de valor.
- Application: casos de uso y puertos.
- Infrastructure: adaptadores de persistencia e integraciones externas.
- Presentation: controladores, DTO y exposición de endpoints.

Las dependencias DEBEN dirigirse hacia el dominio. Los controladores NO DEBEN contener lógica de negocio. El diseño DEBE respetar los principios SOLID, además de Clean Architecture y Arquitectura Hexagonal.

ROP DEBE aplicarse mediante Result, Ok, Err, map y flatMap/andThen para componer operaciones exitosas y fallidas. Los errores de negocio DEBEN estar tipados y DEBEN convertirse adecuadamente en respuestas HTTP.

### 4. Arquitectura del frontend

El frontend DEBE organizarse por funcionalidades y responsabilidades, separando:

- Pages y componentes.
- Stores Vuex.
- Servicios Axios.
- Composables.
- Tipos e interfaces.
- Validaciones.
- Configuración de rutas.
- Estilos SCSS organizados con SMACSS.

Los componentes NO DEBEN contener lógica de negocio.

La persistencia del progreso del checkout DEBE implementarse mediante el store de Vuex. NO SE DEBE persistir información sensible de tarjetas.

### 5. Reglas de negocio

La aplicación DEBE permitir comprar uno o varios productos y DEBE contemplar las siguientes reglas de negocio:

1. Visualización del producto, SKU, imágenes, descripción, precio e inventario.
2. Captura de información del cliente y entrega.
3. Captura segura de información de pago.
4. Resumen del valor del producto, cargo base y envío.
5. Creación de transacción con estado PENDING.
6. Procesamiento del pago con Wompi Sandbox.
7. Actualización del resultado de la transacción.
8. Confirmación o liberación del inventario.
9. Gestión de la entrega.
10. Visualización del resultado y actualización del inventario.

El catálogo de productos DEBE regirse por la sección Catálogo de productos.

El carrito multi-producto y el checkout DEBEN regirse por la sección Carrito y checkout multi-producto.

Los dominios funcionales del backend DEBEN incluir inventario, transacciones, clientes, entregas y pagos, además del dominio de carrito definido en esta Constitución.

### 6. Integración de pagos

Wompi DEBE integrarse exclusivamente en Sandbox/UAT Sandbox mediante JWE, tokenización `POST /tokens/cards` y creación/consulta de cobros en `/transactions`. NO DEBE utilizarse Widget Checkout Web.

Se DEBE definir un puerto PaymentGateway y un adaptador WompiSandboxAdapter.

NO SE DEBEN almacenar números completos de tarjetas ni CVV. El frontend DEBE cifrarlos temporalmente con JWE (`RSA-OAEP-256` + `A256GCM`) antes de enviarlos al backend. El backend DEBE tokenizarlos en Wompi y NO DEBE recibirlos en claro, registrarlos ni exponer el token `tok_*` al frontend.

Se DEBEN controlar solicitudes duplicadas, reintentos y consistencia de transacciones e inventario.

La generación de la referencia única, el monto total en centavos COP, la firma de integridad SHA-256, la tokenización, la creación de transacciones y la confirmación mediante webhook DEBEN cumplir la sección Integración con Wompi API.

### 7. Persistencia

Se DEBE utilizar PostgreSQL y TypeORM.

Se DEBEN definir entidades, relaciones, migraciones, índices y restricciones.

Se DEBEN contemplar, como mínimo, productos, imágenes de producto, inventario, clientes, transacciones, detalles de transacciones, entregas, reservas de inventario, carritos, líneas de carrito, compras, líneas de compra, sesiones de invitado y cuentas de usuario cuando sean necesarias.

Se DEBE prevenir la sobreventa mediante operaciones consistentes y transacciones de base de datos.

La persistencia del carrito DEBE cumplir la sección Persistencia del carrito.

### 8. Seguridad

La aplicación DEBE aplicar buenas prácticas OWASP y un enfoque de defensa en profundidad. La seguridad DEBE validarse en el backend; el frontend NO DEBE ser la única barrera.

#### 8.1 Contraseñas y autenticación

- Las contraseñas DEBEN almacenarse exclusivamente con **Argon2id** (nunca bcrypt, SHA-256 simple, MD5 ni texto plano).
- Parámetros mínimos de Argon2id: memoria `64 MiB` (`65536 KiB`), iteraciones `3`, paralelismo `1`, salt aleatorio de `16` bytes y hash de `32` bytes. Los parámetros DEBEN ser configurables por entorno y validados al arranque.
- La política de contraseñas DEBE exigir entre `12` y `128` caracteres, permitir todos los caracteres imprimibles y rechazar contraseñas comunes o filtradas. NO SE DEBEN imponer reglas de composición que reduzcan la entropía.
- El registro, el login y la recuperación DEBEN responder con mensajes genéricos para evitar enumeración de cuentas.
- El login DEBE limitar intentos por IP y por cuenta. Tras `5` intentos fallidos, la cuenta DEBE bloquearse temporalmente durante `15` minutos o aplicar un backoff equivalente.
- La recuperación de contraseña DEBE usar un token aleatorio de al menos `32` bytes, almacenado solo como hash, de un solo uso, con expiración de `30` minutos. La solicitud y el canje DEBEN estar limitados por tasa y no DEBEN revelar si el correo existe.
- Cambiar o restablecer la contraseña DEBE incrementar `token_version` para revocar todas las sesiones anteriores.
- Las contraseñas y los tokens NUNCA DEBEN registrarse en logs, trazas, respuestas de error ni repositorios.

#### 8.2 Sesiones y JWT

- Los JWT DEBEN validar `issuer`, `audience`, expiración y una allowlist de algoritmos (`HS256` o `RS256`); NUNCA SE DEBE aceptar `alg: none` ni algoritmos no permitidos.
- Los tokens `USER` DEBEN tener un TTL máximo de `15` minutos. Los tokens `GUEST` DEBEN tener un TTL máximo de `7` días y renovarse solo con el uso mientras no hayan expirado.
- La revocación DEBE usar `token_version` y DEBE aplicarse en cada petición autenticada.
- El token `USER` NO DEBE persistirse en `localStorage`; PUEDE mantenerse en memoria o `sessionStorage`. El token `GUEST` PUEDE persistirse en `localStorage` con expiración y bajo una CSP estricta. Ningún token DEBE viajar en la URL, en logs ni en mensajes de error.
- El backend DEBE aplicar `Helmet` con CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` y HSTS en producción.
- CORS DEBE usar una allowlist explícita de orígenes; NUNCA SE DEBE usar `*` con credenciales.
- El cuerpo de las peticiones DEBE limitarse a `100 kb` por defecto y las rutas de autenticación y webhook DEBEN tener límites específicos.
- Los DTO DEBEN validarse con `class-validator` y `ValidationPipe` con `whitelist: true`, `forbidNonWhitelisted: true` y `transform: true`.
- Los errores DEBEN devolver un cuerpo genérico `{ code, message, details }` sin stack traces, rutas internas, consultas SQL ni secretos.

#### 8.3 Controles de abuso

- Se DEBE aplicar rate limiting por IP y, cuando aplique, por cuenta o identificador de sesión.
- Límites mínimos: login `5` por minuto por IP y `5` por cuenta; registro `3` por hora por IP; recuperación `3` por hora por IP y por correo; checkout `10` por minuto por identidad; webhook `100` por minuto por IP.
- Las respuestas `429` DEBEN incluir `Retry-After` y NO DEBEN revelar información interna.
- Se DEBE aplicar un límite de tamaño y tiempo de espera a las peticiones salientes hacia Wompi.
- Los endpoints públicos y de autenticación DEBEN tener protección contra fuerza bruta, enumeración y abuso de recursos.

#### 8.4 Seguridad de pagos Wompi

- Wompi DEBE usarse exclusivamente en Sandbox/UAT Sandbox mediante JWE, tokenización `/tokens/cards` y transacciones `/transactions`, sin Widget Checkout Web.
- El backend DEBE crear el intento local `PENDING` al confirmar el pago, tokenizar el JWE con la llave pública del comercio y crear/consultar transacciones con la llave privada en backend.
- El frontend NO DEBE persistir ni registrar PAN/CVV; DEBE cifrarlos con JWE antes de enviarlos al backend. El token `tok_*` NUNCA DEBE devolverse al frontend.
- El backend DEBE validar el checksum del webhook en tiempo constante antes de procesar el evento.
- El webhook DEBE validar que `reference`, `amount_in_cents` y `currency` coincidan exactamente con la transacción y la orden almacenadas. Una discrepancia DEBE rechazarse y auditarse.
- El webhook DEBE ser idempotente y resistente a replay; los eventos duplicados NO DEBEN duplicar efectos.
- Una respuesta `PENDING`, recarga o query param NUNCA DEBE confirmar un pago. La confirmación DEBE provenir del webhook validado o de una verificación directa del backend contra Wompi, incluida la sincronización automática de la página de resultado.
- Los secretos de integridad y eventos NUNCA DEBEN exponerse en el frontend, en logs ni en el repositorio.
- El endpoint del webhook DEBE aceptar el cuerpo crudo necesario para verificar la firma, limitar su tamaño y estar excluido de la autenticación JWT.

#### 8.5 Infraestructura y secretos

- Todo el tráfico DEBE usar HTTPS/TLS. HSTS DEBE estar activo en producción.
- Los secretos DEBEN gestionarse mediante variables de entorno o un gestor de secretos (SSM Parameter Store o equivalente). NO DEBEN incluirse en imágenes, repositorios, logs ni archivos `.env` versionados.
- La base de datos NO DEBE estar expuesta públicamente. El acceso DEBE usar redes privadas, credenciales de mínimo privilegio y respaldos.
- Los contenedores DEBEN ejecutarse con usuario no root, sistema de archivos de solo lectura cuando sea posible y sin secretos embebidos.
- Las dependencias y las imágenes DEBEN escanearse en CI con `npm audit` y un escáner de contenedores (Trivy o equivalente). Las vulnerabilidades críticas DEBEN bloquear el despliegue.
- El backend DEBE confiar en el proxy inverso solo desde redes conocidas y configurar `trust proxy` de forma explícita.

#### 8.6 Auditoría y monitoreo

- Se DEBEN auditar, como mínimo: registro, login exitoso y fallido, logout, cambio/restablecimiento de contraseña, bloqueo de cuenta, creación de checkout, intentos de pago, webhook recibido/validado/rechazado, cambios de estado de pago y accesos denegados.
- Los registros de auditoría DEBEN incluir `correlationId`, tipo de actor, identificador no sensible, evento, resultado y timestamp. NO DEBEN incluir contraseñas, tokens, secretos, PAN, CVV ni PII innecesaria.
- Se DEBE alertar sobre picos de login fallido, errores de firma de webhook, intentos de pago anómalos y errores 5xx.
- La retención de auditoría DEBE ser configurable y no menor a `90` días.

#### 8.7 Pruebas de seguridad

- Las pruebas DEBEN cubrir Argon2id (parámetros y verificación), política de contraseñas, recuperación de contraseña, bloqueo por intentos, validación de JWT (firma, issuer, audience, algoritmo, expiración y revocación), rate limiting, CORS, límites de cuerpo, headers de Helmet, errores genéricos, validación de checksum, monto/moneda/referencia del webhook, replay e idempotencia.
- Las pruebas de seguridad DEBEN formar parte del umbral de cobertura y DEBEN ejecutarse en CI.

### 9. Calidad y pruebas

Se DEBE utilizar Jest en frontend y backend.

La cobertura de pruebas DEBE ser superior al 80 % en ambos proyectos.

Se DEBEN priorizar pruebas de casos de uso, reglas de negocio, validaciones, resultados ROP, servicios, stores, componentes y flujos críticos.

Las pruebas DEBEN cubrir, como mínimo:

- Creación y validación de JWT de invitado.
- Registro e inicio de sesión.
- Validación de JWT de usuario.
- Guards y autorización.
- Acceso indebido a compras de otros usuarios.
- Creación y persistencia de carritos.
- Operaciones sobre múltiples productos.
- Actualización de cantidades.
- Cálculo de subtotales y totales.
- Validación de precios e inventario.
- Validación de SKU obligatorio y único.
- Visualización de productos con SKU e imágenes.
- Visualización de productos sin imágenes con imagen predeterminada.
- Seeders de catálogo inicial sin duplicar SKU.
- Transferencia de carrito de invitado a usuario.
- Checkout multi-producto.
- Integración simulada con Wompi.
- Webhooks duplicados.
- Reservas y liberación de inventario.
- Hashing Argon2id y política de contraseñas.
- Recuperación de contraseña y revocación de sesiones.
- Rate limiting, CORS, límites de cuerpo y headers de seguridad.
- Firma, monto, moneda y referencia del webhook, replay e idempotencia.
- Validación de JWT (issuer, audience, algoritmo, expiración y tokenVersion).
- Errores genéricos sin stack ni secretos.
- Auditoría de eventos críticos.

Una funcionalidad NO SE CONSIDERA terminada sin sus pruebas y criterios de aceptación verificados.

### 10. Documentación y despliegue

Los endpoints DEBEN documentarse con Swagger/OpenAPI, incluyendo sus requisitos de autenticación y los esquemas de seguridad Bearer JWT.

La especificación futura DEBE incluir historias de usuario y criterios de aceptación para:

- Compra como invitado.
- Compra como usuario registrado.
- Gestión del carrito.
- Carrito multi-producto.
- Visualización de productos con SKU e imágenes.
- Visualización de productos sin imágenes.
- Validación de SKU obligatorio y único.
- Registro e inicio de sesión.
- Transferencia de carrito de invitado a usuario.
- Historial de compras.
- Checkout multi-producto.
- Pago con tarjeta mediante JWE, tokenización `/tokens/cards` y transacciones `/transactions` de Wompi.
- Confirmación mediante webhook.

Se DEBE preparar un README con arquitectura, instalación, configuración, variables de entorno, ejecución, pruebas y despliegue.

El despliegue DEBE realizarse en AWS, priorizando una infraestructura sencilla y de bajo costo.

### 11. Reglas de trabajo de los agentes de IA

Los agentes de IA DEBEN:

- Leer la Constitución antes de implementar.
- Respetar las especificaciones y el plan.
- Trabajar por tareas pequeñas y de forma incremental.
- No inventar requisitos.
- No generar toda la aplicación en una sola ejecución.
- Crear pruebas para cada funcionalidad.
- Justificar cambios arquitectónicos.
- Revisar criterios de aceptación antes de finalizar cada tarea.
- Mantener la documentación actualizada.
- No hardcodear secretos; usar variables de entorno o gestores de secretos.
- Aplicar Argon2id y los controles de la sección 8 en toda implementación de autenticación, sesiones y pagos.

### 12. Restricciones de la prueba

Se DEBEN respetar los requisitos funcionales, técnicos y de evaluación del documento original.

Se DEBE identificar cualquier posible incompatibilidad entre las tecnologías seleccionadas y los requisitos de la prueba antes de implementar.

NO SE DEBE generar código de la aplicación durante la creación de la Constitución.

## Estrategia de autenticación

El sistema DEBE implementar dos modalidades de identidad: invitado y usuario registrado. Ambas DEBEN emitir JWT de acceso con un claim explícito tokenType, con valores GUEST o USER, y DEBEN validarse en el backend.

### Identidad de invitado (Guest Authentication)

La identidad de invitado representa una identidad anónima, sin usuario registrado. El sistema DEBE:

- Permitir que un visitante ingrese sin registrarse.
- Crear o recuperar una identidad de invitado.
- Emitir un JWT de acceso para identificar la sesión anónima.
- Identificar el token mediante el claim tokenType = GUEST.
- Asociar la sesión anónima con su carrito.
- Permitir agregar, consultar, modificar y eliminar productos del carrito.
- Permitir completar el proceso de checkout.
- Permitir consultar el estado de sus propias compras mediante mecanismos seguros.
- Limitar los permisos del token a operaciones permitidas para invitados.

El JWT de invitado NO DEBE permitir consultar perfiles, historiales privados ni información de otros usuarios. La identidad de invitado DEBE tener un identificador único y una política de expiración configurable.

La renovación o recuperación de la sesión DEBE contemplar la seguridad y la continuidad del carrito.

### Identidad de usuario (User Authentication)

La identidad de usuario representa una identidad asociada a un usuario registrado. El sistema DEBE:

- Permitir registro de usuarios.
- Permitir inicio de sesión.
- Emitir JWT de acceso para usuarios autenticados.
- Identificar el token mediante el claim tokenType = USER.
- Implementar autenticación mediante Bearer Token.
- Permitir consultar y actualizar el perfil propio.
- Permitir cambiar la contraseña y recuperarla mediante un token de un solo uso.
- Permitir administrar el carrito asociado al usuario.
- Permitir consultar el historial de compras propias.
- Permitir consultar el detalle y estado de las compras propias.
- Impedir el acceso a recursos pertenecientes a otros usuarios.

La autenticación DEBE utilizar Guards de NestJS y validación de claims y permisos.

Las contraseñas DEBEN almacenarse exclusivamente con Argon2id, nunca en texto plano ni con algoritmos obsoletos. La política de contraseñas y la recuperación DEBEN cumplir la sección 8.1.

Se DEBE implementar una estrategia de expiración, renovación y revocación de tokens.

Los secretos JWT DEBEN mantenerse exclusivamente en variables de entorno o gestores de secretos.

### Política de autorización

Los endpoints DEBEN diferenciar las siguientes categorías:

- Públicos: no requieren autenticación.
- Invitados: requieren un JWT válido de tipo GUEST.
- Usuarios: requieren un JWT válido de tipo USER.
- Administrativos: DEBEN quedar fuera del alcance inicial, salvo que sean necesarios por un requisito explícito.

La autorización DEBE validarse en el backend. NUNCA SE DEBE confiar únicamente en las restricciones visuales del frontend.

NO SE DEBE aceptar un JWT de invitado como sustituto de un JWT de usuario.

NO SE DEBEN asociar automáticamente compras anónimas a una cuenta por coincidencia de correo electrónico.

### Conversión de invitado a usuario

Cuando un invitado decida registrarse o iniciar sesión, el sistema DEBE contemplar una estrategia controlada para conservar su experiencia de compra.

Se DEBE definir un caso de uso para transferir o asociar el carrito anónimo a la identidad autenticada, previa validación de la sesión de invitado.

La transferencia DEBE:

- Validar el JWT de invitado.
- Validar el JWT de usuario.
- Asociar el carrito de invitado al usuario autenticado.
- Si el usuario ya tenía un carrito en espera, reemplazarlo por el carrito de invitado actual.
- Evitar duplicidades dentro del carrito transferido.
- Volver a validar precios y disponibilidad.
- Invalidar o cerrar la identidad anónima anterior cuando corresponda.

El reemplazo DEBE ser explícito y controlado. El carrito previo del usuario NO DEBE quedar activo ni combinarse automáticamente con el carrito de invitado.

NO SE DEBEN transferir automáticamente compras finalizadas ni historiales de pedidos de invitados.

La transferencia de compras anteriores requeriría un flujo de verificación independiente y NO forma parte del alcance inicial.

## Carrito y checkout multi-producto

El sistema DEBE permitir comprar múltiples productos en una sola operación. Las reglas de esta sección complementan las reglas de negocio y de integración de pagos definidas en los principios fundamentales.

### Carrito multi-producto

Se DEBE implementar un dominio de carrito con los siguientes comportamientos:

- Crear o recuperar el carrito de la identidad actual.
- Agregar productos.
- Eliminar productos.
- Modificar cantidades.
- Consultar los productos agregados.
- Validar existencia y disponibilidad.
- Consultar precios vigentes.
- Calcular subtotal.
- Calcular cargos base cuando correspondan.
- Calcular costos de envío.
- Calcular total de compra.
- Vaciar el carrito después de una compra confirmada, de acuerdo con las reglas definidas.

El carrito DEBE permitir múltiples referencias de producto y cantidades por producto.

Se DEBEN evitar productos duplicados como líneas independientes cuando correspondan al mismo producto y sus atributos sean equivalentes; en ese caso, se DEBE actualizar la cantidad.

Cada línea DEBE identificar el producto, la cantidad y el precio de referencia.

Los precios definitivos DEBEN recalcularse y validarse en el backend durante el checkout. NUNCA SE DEBE confiar en precios o totales calculados exclusivamente por el frontend.

### Persistencia del carrito

El carrito DEBE persistirse en PostgreSQL utilizando TypeORM.

Se DEBEN contemplar entidades o modelos equivalentes a Cart, CartItem y Product.

El carrito DEBE estar asociado a una identidad de invitado o a un usuario registrado, de manera controlada y sin relaciones ambiguas.

Se DEBEN definir restricciones para evitar carritos asociados simultáneamente a identidades incompatibles.

Cuando un usuario inicie sesión con un carrito de invitado, el carrito previo del usuario DEBE reemplazarse conforme a la sección Conversión de invitado a usuario.

Se DEBE implementar la recuperación del carrito después de recargar o cerrar y volver a abrir la aplicación, respetando la vigencia de la identidad.

Vuex DEBE ser responsable del estado del carrito en el frontend, mientras que el backend DEBE ser la fuente de verdad de precios, cantidades permitidas y disponibilidad.

### Checkout multi-producto

El checkout DEBE procesar el carrito completo como una única compra y DEBE contemplar:

1. Recuperar el carrito.
2. Validar que tenga productos.
3. Consultar nuevamente precios y disponibilidad.
4. Validar cantidades.
5. Capturar datos de contacto y entrega.
6. Calcular subtotal, cargos y total en backend.
7. Crear una compra con múltiples líneas de detalle.
8. Crear una transacción de pago asociada a esa compra.
9. Gestionar la reserva de inventario.
10. Procesar el pago mediante tokenización `/tokens/cards` y transacciones `/transactions` de Wompi.
11. Confirmar o liberar inventario según el resultado.
12. Actualizar el estado de la compra y sus detalles.
13. Limpiar el carrito cuando corresponda según el resultado del proceso.

Una compra DEBE poder incluir varios productos y una transacción de pago DEBE representar el cobro del total de esa compra.

Se DEBEN diferenciar las entidades Purchase/Order, OrderItem, Transaction, Cart y CartItem.

### Integración con Wompi API

Se DEBE mantener la integración documentada en https://docs.wompi.co/en/docs/colombia/metodos-de-pago/ y https://docs.wompi.co/en/docs/colombia/transacciones/. NO DEBE utilizarse Widget Checkout Web.

El backend DEBE generar la referencia única de la compra, calcular el monto total en centavos COP y generar la firma de integridad SHA-256 como string con el secreto de Wompi.

El backend DEBE entregar al frontend únicamente la llave pública del comercio, la llave pública de tokenización y los tokens de aceptación mediante `GET /payments/client-config`.

El frontend DEBE capturar temporalmente la tarjeta en su formulario, cifrarla con JWE (`RSA-OAEP-256` + `A256GCM`) y enviarla a `POST /payments/transactions`. NO DEBE persistir PAN/CVV, incluirlos en logs ni enviarlos en claro.

Al pulsar **Pagar**, el backend DEBE crear el intento local `PENDING`, enviar el JWE a `POST /tokens/cards` y usar el token `tok_*` resultante para crear el cobro mediante `POST /transactions`. El token de tarjeta, la llave privada y los secretos de integridad/eventos NUNCA DEBEN exponerse en el frontend.

La respuesta inicial `PENDING` NO confirma un pago. El resultado definitivo DEBE establecerse mediante el webhook validado de Wompi o una consulta directa del backend a `GET /transactions/{id}`; la página de resultado DEBE sincronizarlo automáticamente cuando el webhook no esté disponible.

### Inventario y consistencia

Se DEBE agregar soporte para compras con múltiples líneas de producto.

Al iniciar el checkout, se DEBE validar y reservar inventario de todos los productos involucrados de forma consistente.

Se DEBE evitar que una compra confirme parcialmente sus productos por falta de inventario.

Se DEBEN utilizar transacciones de PostgreSQL y mecanismos adecuados de concurrencia.

La reserva DEBE tener expiración y DEBE liberarse si el pago no se confirma dentro del plazo establecido.

El procesamiento de webhooks DEBE ser idempotente para evitar descuentos duplicados de inventario.

### Modelo de dominio

La arquitectura DEBE contemplar como mínimo los siguientes conceptos:

- GuestSession: identidad anónima.
- UserAccount: cuenta de acceso.
- Customer: información del cliente.
- Cart: carrito.
- CartItem: línea del carrito.
- Product: producto con SKU único.
- ProductImage: imagen asociada al producto.
- Inventory: inventario.
- Purchase u Order: compra.
- OrderItem: línea de compra.
- Transaction: transacción de pago.
- Delivery: información de entrega.

Se DEBEN definir responsabilidades y relaciones evitando duplicidad de datos.

Una compra DEBE poder existir sin una cuenta de usuario asociada.

Una compra autenticada DEBE quedar asociada al usuario correspondiente.

Un carrito DEBE poder pertenecer a una sesión anónima o a una cuenta autenticada.

## Catálogo de productos

### SKU

Todo producto del catálogo DEBE tener un SKU obligatorio.

El SKU DEBE ser único dentro del catálogo y NO DEBE confundirse con el ID interno de la base de datos.

El SKU DEBE mostrarse en el detalle del producto y DEBE permitir identificar el producto en el carrito, las compras, los pedidos y el inventario.

### Imágenes

Un producto PUEDE tener una o varias imágenes asociadas.

Cuando un producto tenga imágenes, DEBE existir una imagen principal para mostrarse en el catálogo.

El detalle del producto DEBE permitir visualizar sus imágenes.

Si no hay imágenes disponibles, se DEBE mostrar una imagen predeterminada.

Las imágenes DEBEN estar asociadas al producto.

### Seeders

El proyecto DEBE incluir seeders para el catálogo inicial.

Los seeders DEBEN crear productos con SKU únicos e imágenes asociadas.

Los seeders DEBEN incluir al menos un producto con múltiples imágenes y al menos un producto sin imágenes para validar la imagen predeterminada.

Los seeders DEBEN respetar la unicidad de SKU y NO DEBEN duplicar productos al ejecutarse nuevamente.

### Escenarios de aceptación

1. **Dado** un producto con SKU único e imágenes asociadas, **cuando** el cliente consulta el catálogo, **entonces** se muestra la imagen principal y el producto puede identificarse por su SKU.
2. **Dado** un producto con SKU único e imágenes asociadas, **cuando** el cliente consulta el detalle del producto, **entonces** se muestra el SKU y se permite visualizar sus imágenes.
3. **Dado** un producto sin imágenes, **cuando** el cliente consulta el catálogo o el detalle, **entonces** se muestra la imagen predeterminada.
4. **Dado** un intento de crear o actualizar un producto sin SKU, **cuando** se valida la operación, **entonces** la operación se rechaza con un error de validación.
5. **Dado** un producto existente con un SKU, **cuando** se intenta crear o actualizar otro producto con el mismo SKU, **entonces** la operación se rechaza y se conserva la unicidad del SKU.
6. **Dado** un entorno sin catálogo, **cuando** se ejecutan los seeders, **entonces** se crean productos con SKU únicos e imágenes, incluido al menos un producto sin imágenes.
7. **Dado** un catálogo ya inicializado, **cuando** se ejecutan nuevamente los seeders, **entonces** no se duplican SKU ni productos.

## Gobernanza

- Esta Constitución es el documento de gobernanza de mayor autoridad del proyecto y prevalece sobre convenciones de equipo que entren en conflicto.
- Las enmiendas DEBEN proponerse como un cambio documentado con justificación, principios afectados, impacto de migración y aprobación de los mantenedores del proyecto antes de su adopción.
- El versionado DEBE seguir versionado semántico: MAJOR para la eliminación o redefinición de un principio, MINOR para un nuevo principio o una guía ampliada materialmente, PATCH para aclaraciones y refinamientos no semánticos.
- El cumplimiento DEBE revisarse en las etapas de especificación, plan, tareas y pull request; las violaciones DEBEN bloquear el avance hasta resolverse o hasta que se registre una excepción aprobada.
- Las tecnologías y los principios definidos en esta Constitución NO DEBEN reemplazarse sin una enmienda aprobada conforme al procedimiento de versionado.
- El Informe de Impacto de Sincronización al inicio de este archivo es material temporal de revisión y DEBE eliminarse antes de confirmar la Constitución enmendada.

**Versión**: 3.0.0 | **Ratificada**: 2026-11-29 | **Última modificación**: 2026-11-30
