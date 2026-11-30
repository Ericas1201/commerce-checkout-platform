# Especificación de funcionalidad: Plataforma de comercio electrónico y checkout

**Rama de la funcionalidad**: `001-checkout-platform`

**Creado**: 2026-11-28

**Estado**: Borrador

**Entrada**: Descripción del usuario: "Especificación funcional completa de la plataforma de comercio electrónico y checkout: catálogo con SKU e imágenes, autenticación de invitados y usuarios, carrito multiproducto, checkout, pagos con Wompi Sandbox, inventario, compras, transacciones, historial y requisitos no funcionales."

## Objetivo del proyecto

Permitir que visitantes e invitados exploren un catálogo con SKU e imágenes, gestionen un carrito multiproducto, completen un checkout con datos de contacto y entrega, paguen mediante Wompi Sandbox y consulten el resultado de su compra. Los usuarios registrados deben poder autenticarse, administrar su perfil, conservar su carrito, consultar su historial y el detalle de sus compras. El sistema debe mantener inventario consistente, evitar la sobreventa y ofrecer una experiencia clara, segura y responsive.

## Clarifications

### Session 2026-11-28

- Q: ¿Qué debe ocurrir cuando un invitado con carrito inicia sesión y la cuenta ya tiene un carrito? → A: Reemplazar el carrito previo: el carrito de invitado reemplaza al del usuario; solo se combinan cantidades de líneas duplicadas dentro del carrito transferido.
- Q: ¿Cómo debe acceder un invitado al estado de su compra después de salir del checkout o perder la sesión? → A: Enlace o token firmado y con expiración por compra, mostrado después del checkout; el acceso se permite hasta su expiración.
- Q: ¿Qué debe ocurrir cuando cambian el precio o la disponibilidad de un carrito antes del pago? → A: Mostrar el total actualizado, bloquear el pago hasta que el comprador confirme explícitamente y rechazar los productos no disponibles.
- Q: ¿Cuánto tiempo debe permanecer reservado el inventario si el pago no se confirma, y qué ocurre al vencer ese plazo? → A: 30 minutos, configurables. Al vencer sin confirmación validada, se libera el inventario y la compra pasa a abandonada, sin descontar inventario en ese momento.
- Q: Cuando el comprador reintenta un pago rechazado o una compra abandonada, ¿qué se crea? → A: Transacción nueva con referencia nueva terminada en `-1`, `-2` o `-3`, según el intento. Hay tres intentos. Antes de generar el siguiente, se valida el stock y se informa qué productos están disponibles. El comprador no puede reabrir una compra abandonada. Si los tres intentos se rechazan, la compra pasa a cancelada.
- Q: Si la reserva ya venció y Wompi marca el pago como aprobado, ¿qué pasa con la compra? → A: La compra pasa a aceptada y se revalida la disponibilidad. Si todos los productos están disponibles, se descuenta el inventario una sola vez. Si alguno no está disponible, no se descuenta inventario.
- Q: ¿Qué ocurre si el comprador cancela el formulario antes de pagar? → A: No se crea transacción ni se consume un intento. El intento `PENDING` se crea únicamente al pulsar **Pagar**.
- Q: Si el invitado inicia sesión con el carrito vacío o con productos no disponibles, ¿qué pasa con el carrito del usuario? → A: Un carrito de invitado vacío no reemplaza el del usuario. Si tiene productos, lo reemplaza; las líneas no disponibles se retiran y se informan. No hay confirmación visual previa: el inicio de sesión es la acción explícita y se muestra el resultado.
- Q: ¿De qué se compone el total en esta versión? → A: Solo del subtotal de productos. No hay costo de envío ni cargos base.
- Q: ¿Cuánto dura la sesión de invitado y qué pasa con el carrito al expirar o al cerrar sesión? → A: El JWT de invitado dura 7 días y se renueva con el uso mientras no haya expirado. Al expirar, esa identidad no recupera el carrito y un invitado nuevo empieza con otro. Cerrar sesión de un usuario registrado invalida su token y conserva su carrito.
- Q: ¿Qué estados de entrega ve el comprador y quién los actualiza? → A: En preparación, enviado y entregado. Un proceso periódico los avanza cada 30 minutos. No hay seguimiento de transportadora.
- Q: ¿El 90 % de pagos aprobados en el primer intento es un criterio de éxito del sistema? → A: No. El 100 % de los checkouts válidos debe iniciar el intento `-1` con el total calculado por el backend.

## Actores

- **Visitante**: persona que navega el catálogo sin una sesión iniciada.
- **Invitado**: visitante con una identidad anónima que puede comprar sin registrarse.
- **Usuario registrado**: persona con una cuenta que inicia sesión y accede a su perfil, carrito e historial de compras.
- **Sistema de pagos Wompi**: proveedor externo en modo Sandbox, tokenización de tarjetas cifradas con JWE, creación y consulta de transacciones, y notificaciones de eventos.
- **Sistema de inventario**: responsable de las existencias y las reservas de productos.

## Escenarios de usuario y pruebas

### US-01 - Consultar el catálogo y el detalle de productos (Prioridad: P1)

Como visitante, quiero consultar el catálogo y el detalle de los productos para conocer su nombre, descripción, precio, disponibilidad e imágenes antes de comprar.

**Por qué esta prioridad**: El catálogo es el punto de entrada de la compra y debe permitir evaluar los productos disponibles.

**Prueba independiente**: Con un catálogo cargado, se puede abrir el listado y el detalle de un producto, verificar su información y comprobar que un producto agotado no puede agregarse al carrito.

**Reglas de negocio relacionadas**: BR-001, BR-002, BR-003, BR-004, BR-005, BR-010.

**Criterios de aceptación**:

1. **Dado** un catálogo con productos disponibles, **cuando** el visitante consulta el catálogo, **entonces** ve el nombre, la descripción, el precio, la disponibilidad y la imagen principal de cada producto.
2. **Dado** un producto disponible, **cuando** el visitante abre su detalle, **entonces** ve su nombre, descripción, precio, disponibilidad, SKU e imágenes.
3. **Dado** un producto agotado, **cuando** el visitante consulta el catálogo o el detalle, **entonces** el producto se muestra como no disponible y no puede agregarse al carrito.
4. **Dado** un catálogo vacío, **cuando** el visitante lo consulta, **entonces** se muestra un estado vacío sin errores.
5. **Dado** un identificador de producto inexistente, **cuando** el visitante intenta abrir su detalle, **entonces** se informa que el producto no existe o no está disponible.

---

### US-02 - Visualizar el SKU y las imágenes del producto (Prioridad: P1)

Como visitante, quiero ver el SKU y las imágenes de cada producto para identificarlo correctamente y evaluar su apariencia.

**Por qué esta prioridad**: El SKU es el identificador funcional del producto en el catálogo, el carrito, las compras y el inventario; las imágenes son necesarias para la decisión de compra.

**Prueba independiente**: Se puede abrir el catálogo y el detalle de productos con una o varias imágenes, verificar el SKU visible y comprobar que la imagen principal y la galería se muestran correctamente.

**Reglas de negocio relacionadas**: BR-001, BR-002, BR-006, BR-007, BR-009.

**Criterios de aceptación**:

1. **Dado** un producto con varias imágenes, **cuando** el visitante consulta el catálogo, **entonces** se muestra la imagen principal.
2. **Dado** un producto con varias imágenes, **cuando** el visitante abre su detalle, **entonces** puede visualizar todas sus imágenes.
3. **Dado** un producto con SKU, **cuando** el visitante abre su detalle, **entonces** el SKU se muestra y es distinto del identificador interno del sistema.
4. **Dado** un producto agregado al carrito o comprado, **cuando** se consulta la línea o el detalle de la compra, **entonces** el producto se identifica por su SKU.
5. **Dado** un producto con una sola imagen, **cuando** se consulta el catálogo o el detalle, **entonces** esa imagen se usa como principal y se muestra en la galería.

---

### US-03 - Gestionar productos sin imágenes (Prioridad: P2)

Como visitante, quiero que los productos sin imágenes muestren una imagen predeterminada para no perder información ni ver imágenes rotas.

**Por qué esta prioridad**: El catálogo debe seguir siendo presentable y comprensible aunque un producto no tenga imágenes asociadas.

**Prueba independiente**: Se puede consultar un producto sin imágenes en el catálogo, el detalle, el carrito y una compra, y verificar que siempre se muestra la imagen predeterminada.

**Reglas de negocio relacionadas**: BR-006, BR-008, BR-009.

**Criterios de aceptación**:

1. **Dado** un producto sin imágenes, **cuando** el visitante consulta el catálogo, **entonces** se muestra la imagen predeterminada.
2. **Dado** un producto sin imágenes, **cuando** el visitante abre su detalle, **entonces** se muestra la imagen predeterminada.
3. **Dado** un producto sin imágenes agregado al carrito o comprado, **cuando** se consulta la línea o el detalle, **entonces** se muestra la imagen predeterminada.
4. **Dado** un producto sin imágenes, **cuando** se muestra en la interfaz, **entonces** no se produce una imagen rota ni un espacio vacío sin explicación.

---

### US-04 - Crear y recuperar la sesión de invitado (Prioridad: P1)

Como visitante, quiero comprar sin registrarme para completar una compra rápida con una identidad temporal.

**Por qué esta prioridad**: La compra como invitado reduce la fricción y permite convertir visitantes en compradores sin exigir registro.

**Prueba independiente**: Se puede iniciar una sesión de invitado, agregar productos, completar un checkout simulado y consultar el estado de la compra propia sin crear una cuenta.

**Reglas de negocio relacionadas**: BR-010, BR-011, BR-012, BR-013, BR-017, BR-018, BR-019.

**Criterios de aceptación**:

1. **Dado** un visitante sin cuenta, **cuando** inicia una compra, **entonces** el sistema crea o recupera una identidad de invitado y la asocia a su carrito.
2. **Dado** un invitado, **cuando** navega, gestiona su carrito, completa el checkout o consulta sus propias compras, **entonces** puede realizar esas operaciones.
3. **Dado** un token de invitado, **cuando** intenta acceder a perfiles, historiales privados o compras de otros usuarios, **entonces** se deniega el acceso.
4. **Dado** un invitado que usa su sesión antes de vencer, **cuando** continúa, **entonces** la vigencia de 7 días se renueva y conserva el mismo carrito.
5. **Dado** un JWT de invitado vencido, **cuando** se intenta recuperar el carrito, **entonces** esa identidad no lo recupera y un invitado nuevo empieza con otro carrito.
6. **Dado** un token de invitado, **cuando** se usa en una operación exclusiva de usuario registrado, **entonces** se rechaza.

---

### US-05 - Registrarse e iniciar sesión como usuario (Prioridad: P1)

Como cliente registrado, quiero registrarme e iniciar sesión para administrar mi carrito, mi perfil y mi historial de compras.

**Por qué esta prioridad**: La identidad registrada habilita la continuidad de la compra, el historial y el acceso seguro a los recursos propios.

**Prueba independiente**: Se puede registrar un usuario, iniciar sesión, acceder al perfil propio, agregar productos y verificar que el acceso a recursos de otro usuario se deniega.

**Reglas de negocio relacionadas**: BR-014, BR-015, BR-016, BR-017, BR-018, BR-019, BR-020.

**Criterios de aceptación**:

1. **Dado** un visitante con datos válidos, **cuando** se registra, **entonces** se crea su cuenta y recibe un token de acceso de tipo USER.
2. **Dado** un usuario registrado, **cuando** inicia sesión con credenciales válidas, **entonces** recibe un token de acceso de tipo USER.
3. **Dado** un usuario, **cuando** intenta iniciar sesión con credenciales inválidas, **entonces** la operación se rechaza y no se emite un token.
4. **Dado** un usuario autenticado, **cuando** consulta o actualiza su perfil, administra su carrito o consulta sus compras, **entonces** solo accede a sus propios recursos.
5. **Dado** un usuario autenticado, **cuando** intenta acceder a recursos de otro usuario, **entonces** se deniega el acceso.
6. **Dado** un usuario que cierra sesión, **cuando** finaliza la operación, **entonces** su token se invalida y su carrito permanece para el próximo inicio de sesión.
7. **Dado** un token de invitado, **cuando** se usa en una operación exclusiva de usuario, **entonces** se rechaza.
8. **Dado** un visitante, **cuando** se registra con una contraseña menor a 12 caracteres o común, **entonces** se rechaza con un mensaje genérico.
9. **Dado** un usuario, **cuando** acumula 5 intentos de login fallidos, **entonces** se aplica rate limiting o bloqueo temporal.
10. **Dado** un usuario que olvidó su contraseña, **cuando** solicita recuperación, **entonces** recibe un token de un solo uso con expiración de 30 minutos y la respuesta no revela si el correo existe.
11. **Dado** un usuario que cambia o restablece su contraseña, **cuando** finaliza la operación, **entonces** se revocan sus sesiones anteriores.
12. **Dado** un usuario autenticado, **cuando** se valida su JWT, **entonces** se verifican issuer, audience, algoritmo y tokenVersion.

---

### US-06 - Administrar un carrito multiproducto (Prioridad: P1)

Como invitado o usuario, quiero agregar varios productos, modificar cantidades, eliminarlos y ver el total para comprar todo en una sola operación.

**Por qué esta prioridad**: El carrito multiproducto es el núcleo de la compra y determina el valor total de la transacción.

**Prueba independiente**: Se pueden agregar varios productos, actualizar cantidades, eliminar líneas, consultar el carrito y verificar que los totales se recalculan correctamente.

**Reglas de negocio relacionadas**: BR-024, BR-027, BR-028, BR-029, BR-030, BR-031, BR-032, BR-033, BR-034.

**Criterios de aceptación**:

1. **Dado** un carrito vacío, **cuando** se agregan varios productos, **entonces** cada línea identifica el producto, su SKU, la cantidad y el precio de referencia.
2. **Dado** un producto ya agregado, **cuando** se agrega de nuevo con atributos equivalentes, **entonces** se actualiza la cantidad y no se crea una línea duplicada.
3. **Dado** un carrito con productos, **cuando** se modifica una cantidad, **entonces** la cantidad debe ser mayor o igual a uno y no superar las existencias disponibles.
4. **Dado** una cantidad cero, negativa o superior a las existencias, **cuando** se intenta guardar, **entonces** la operación se rechaza y se informa el motivo.
5. **Dado** un carrito con productos, **cuando** se elimina una línea, **entonces** el producto deja de formar parte del carrito y los totales se recalculan.
6. **Dado** un carrito con productos, **cuando** se consulta el total, **entonces** el backend recalcula el subtotal de productos por cantidad y precio; no hay envío ni cargos base, y un total manipulado por el frontend no se acepta.
7. **Dado** un producto agregado al carrito, **cuando** se agrega, **entonces** no se descuenta ni se reserva inventario.

---

### US-07 - Recuperar el carrito después de actualizar el navegador (Prioridad: P2)

Como invitado o usuario, quiero que mi carrito se conserve al recargar o reabrir la aplicación para no perder los productos seleccionados.

**Por qué esta prioridad**: La continuidad del carrito evita la pérdida de la intención de compra y mejora la conversión.

**Prueba independiente**: Se puede agregar productos, recargar la aplicación, cerrarla y reabrirla, y verificar que el carrito se recupera dentro de la vigencia de la identidad.

**Reglas de negocio relacionadas**: BR-024, BR-025, BR-026.

**Criterios de aceptación**:

1. **Dado** un carrito con productos, **cuando** se recarga la aplicación, **entonces** el carrito se recupera con sus líneas y cantidades.
2. **Dado** un carrito con productos, **cuando** se cierra y se vuelve a abrir la aplicación dentro de la vigencia de la identidad, **entonces** el carrito se recupera.
3. **Dado** un carrito recuperado, **cuando** se consulta, **entonces** los precios y la disponibilidad se validan contra el backend.
4. **Dado** un JWT de invitado vencido, **cuando** se intenta recuperar el carrito, **entonces** esa identidad no lo recupera y otra identidad no puede acceder a él.
5. **Dado** un carrito de una identidad, **cuando** otra identidad intenta accederlo, **entonces** se deniega el acceso.

---

### US-08 - Transferir el carrito de invitado a la cuenta autenticada (Prioridad: P2)

Como invitado, quiero que mi carrito se transfiera a mi cuenta cuando inicie sesión para continuar la compra sin volver a agregar los productos.

**Por qué esta prioridad**: La transferencia controlada evita la pérdida del carrito y mantiene una experiencia de compra coherente al autenticarse.

**Prueba independiente**: Se puede crear un carrito como invitado, iniciar sesión y verificar que el carrito se asocia al usuario, que se revalidan precios y disponibilidad y que el carrito previo del usuario se reemplaza conforme a la Constitución.

**Reglas de negocio relacionadas**: BR-021, BR-022, BR-023, BR-032.

**Criterios de aceptación**:

1. **Dado** un invitado con carrito, **cuando** inicia sesión, **entonces** el sistema valida ambos tokens, asocia el carrito de invitado al usuario y revalida precios y disponibilidad.
2. **Dado** un usuario que ya tenía un carrito, **cuando** inicia sesión con un carrito de invitado que tiene productos, **entonces** el carrito de invitado reemplaza al previo sin confirmación visual previa, no se combinan carritos distintos y se muestra el resultado.
3. **Dado** un invitado con el carrito vacío, **cuando** inicia sesión en una cuenta que ya tiene carrito, **entonces** se conserva el carrito del usuario.
4. **Dado** un carrito de invitado con productos no disponibles, **cuando** se transfiere, **entonces** esas líneas se retiran, se informan y se conservan solo las disponibles.
5. **Dado** un carrito de invitado con líneas duplicadas del mismo producto equivalente, **cuando** se transfiere, **entonces** las cantidades se combinan en una sola línea.
6. **Dado** un invitado que inicia sesión, **cuando** la transferencia finaliza, **entonces** la identidad anónima anterior se invalida o cierra cuando corresponda.
7. **Dado** un invitado con compras finalizadas, **cuando** inicia sesión, **entonces** sus compras e historial no se transfieren automáticamente ni se vinculan por coincidencia de correo electrónico.

---

### US-09 - Validar precios y existencias antes de pagar (Prioridad: P1)

Como comprador, quiero que el sistema valide los precios y las existencias de mi carrito antes de pagar para evitar cobros o compras incorrectas.

**Por qué esta prioridad**: La validación previa protege al comprador y al negocio frente a cambios de precio, falta de inventario y manipulación del frontend.

**Prueba independiente**: Se puede modificar el precio o el inventario de un producto después de agregarlo al carrito, iniciar el checkout y verificar que el sistema muestra el total actualizado, bloquea el pago hasta la confirmación explícita del comprador y rechaza los productos no disponibles.

**Reglas de negocio relacionadas**: BR-028, BR-032, BR-033, BR-034, BR-037.

**Criterios de aceptación**:

1. **Dado** un producto cuyo precio cambió después de agregarse al carrito, **cuando** se inicia el checkout, **entonces** el sistema muestra el total actualizado y bloquea el pago hasta que el comprador confirme explícitamente.
2. **Dado** un producto sin existencias suficientes, **cuando** se inicia el checkout, **entonces** la compra se rechaza y se informa el producto afectado.
3. **Dado** un producto que dejó de estar disponible, **cuando** se inicia el checkout, **entonces** la compra se rechaza y se informa la situación.
4. **Dado** una cantidad superior a las existencias, **cuando** se inicia el checkout, **entonces** la operación se rechaza.
5. **Dado** un total manipulado en el frontend, **cuando** se procesa el checkout, **entonces** el backend recalcula el total y no acepta el valor manipulado.

---

### US-10 - Completar el checkout de una compra multiproducto (Prioridad: P1)

Como comprador, quiero completar el checkout con mis datos de contacto y entrega para pagar todos los productos de mi carrito en una sola compra.

**Por qué esta prioridad**: El checkout es el proceso que transforma el carrito en una compra y permite el pago.

**Prueba independiente**: Se puede preparar un carrito con varios productos, completar los datos de contacto y entrega, iniciar el pago y verificar la creación de una compra con múltiples líneas y una transacción por el total.

**Reglas de negocio relacionadas**: BR-035, BR-036, BR-037, BR-038, BR-039, BR-040, BR-041, BR-042, BR-043, BR-044, BR-045.

**Criterios de aceptación**:

1. **Dado** un carrito con productos y datos de contacto y entrega válidos, **cuando** se completa el checkout, **entonces** se crea una compra con múltiples líneas y la primera transacción de pago por el total, con referencia terminada en `-1`.
2. **Dado** un carrito vacío, **cuando** se inicia el checkout, **entonces** la operación se rechaza.
3. **Dado** datos de contacto o entrega faltantes o inválidos, **cuando** se intenta continuar, **entonces** el checkout se rechaza y se informan los campos afectados.
4. **Dado** un checkout válido, **cuando** se calcula el total, **entonces** el backend calcula el subtotal de productos; en esta versión no hay envío ni cargos base.
5. **Dado** una compra creada, **cuando** se consulta su detalle, **entonces** conserva producto, SKU, nombre, descripción, imagen principal, cantidad, precio y los datos de contacto y dirección de entrega del momento de la compra aunque el catálogo o el usuario cambien después.
6. **Dado** un carrito activo con productos, **cuando** el comprador confirma el checkout y genera el pago, **entonces** el carrito pasa a estado `CHECKOUT` sin importar el desenlace del pago y cualquier compra futura inicia un carrito nuevo.

---

### US-11 - Reservar y liberar inventario (Prioridad: P1)

Como comprador, quiero que el inventario se reserve durante el pago y se libere si la compra no se confirma para que mi compra no falle parcialmente y no se venda dos veces el mismo producto.

**Por qué esta prioridad**: La reserva consistente evita la sobreventa y protege la disponibilidad de los productos durante el checkout.

**Prueba independiente**: Se puede iniciar un checkout con inventario suficiente e insuficiente, simular la expiración a los 30 minutos y la confirmación del pago, y verificar la reserva, la liberación, el estado abandonada y el descuento del inventario.

**Reglas de negocio relacionadas**: BR-042, BR-054, BR-055, BR-056, BR-057, BR-058, BR-059, BR-060, BR-061.

**Criterios de aceptación**:

1. **Dado** un carrito con varios productos y existencias suficientes, **cuando** se inicia el checkout, **entonces** se reserva inventario de todos los productos de forma consistente.
2. **Dado** inventario insuficiente para uno de los productos, **cuando** se inicia el checkout, **entonces** la compra se rechaza completa y no se confirma parcialmente.
3. **Dado** un pago no confirmado por el webhook validado de Wompi, **cuando** vencen los 30 minutos configurables de la reserva, **entonces** el inventario reservado se libera y la compra pasa a abandonada, sin descontar inventario.
4. **Dado** una compra abandonada, **cuando** llega un webhook válido con el pago aprobado, **entonces** la compra pasa a aceptada y se revalida la disponibilidad de todos los productos.
5. **Dado** una compra que pasa a aceptada y todos los productos están disponibles, **cuando** se procesa ese webhook, **entonces** el inventario se descuenta una sola vez.
6. **Dado** una compra que pasa a aceptada y algún producto no está disponible, **cuando** se procesa ese webhook, **entonces** no se descuenta inventario y se informa el producto no disponible.
7. **Dado** un pago aprobado con la reserva todavía vigente y los productos disponibles, **cuando** se procesa, **entonces** la compra pasa a aceptada y el inventario se descuenta una sola vez.
8. **Dado** un pago rechazado y menos de tres intentos, **cuando** se procesa dentro de la reserva vigente, **entonces** el inventario reservado se mantiene y la compra no pasa a cancelada ni a abandonada.
9. **Dado** tres pagos rechazados en la misma compra, **cuando** se procesa el tercero, **entonces** la compra pasa a cancelada y el inventario reservado se libera.
10. **Dado** un pago cancelado por el resultado de Wompi o una compra que pasa a cancelada, **cuando** se procesa, **entonces** el inventario reservado se libera.
11. **Dado** una notificación duplicada de pago, **cuando** se procesa, **entonces** el inventario no se descuenta dos veces.

---

### US-12 - Procesar pagos mediante Wompi Sandbox (Prioridad: P1)

Como comprador, quiero pagar con tarjeta mediante tokenización y transacciones de Wompi para completar la compra de forma segura sin salir de la plataforma.

**Por qué esta prioridad**: El pago es el evento que confirma la compra y determina la confirmación del inventario.

**Prueba independiente**: Se puede iniciar un checkout, obtener la configuración pública de tokenización, cifrar una tarjeta Sandbox con JWE y ejecutar `POST /payments/transactions`. Se verifica que el backend tokeniza en `/tokens/cards`, crea el cobro en `/transactions`, no recibe tarjeta en claro y no expone secretos ni el token `tok_*`.

**Reglas de negocio relacionadas**: BR-046, BR-047, BR-048, BR-049, BR-050, BR-051.

**Criterios de aceptación**:

1. **Dado** un checkout válido, **cuando** el comprador pulsa **Pagar**, **entonces** el backend crea el intento local `PENDING` con referencia única terminada en `-1`, tokeniza el JWE en `/tokens/cards` y crea el cobro en `/transactions` con el total en centavos COP y la firma de integridad SHA-256.
2. **Dado** un pago rechazado con reserva vigente y menos de tres intentos, **cuando** el comprador va a generar el siguiente intento, **entonces** el sistema valida el stock, informa si cada producto está disponible o no y, solo si todos están disponibles, crea una transacción nueva en la misma compra con referencia `-2` o `-3`.
3. **Dado** un producto no disponible en esa validación, **cuando** se informa al comprador, **entonces** no se genera la transacción siguiente y ese bloqueo no consume un intento.
4. **Dado** una compra abandonada, **cuando** el comprador quiere pagar de nuevo, **entonces** esa compra no se reabre y debe iniciar un checkout nuevo, que vuelve a validar el stock.
5. **Dado** tres intentos rechazados, **cuando** se procesa el tercero, **entonces** la compra pasa a cancelada, se libera el inventario y no se genera un cuarto intento.
6. **Dado** el formulario de tarjeta abierto, **cuando** el comprador lo cancela sin pulsar **Pagar**, **entonces** no se crea transacción ni se consume un intento.
7. **Dado** una tarjeta Sandbox, **cuando** el comprador paga, **entonces** el frontend cifra temporalmente los datos con JWE (`RSA-OAEP-256` + `A256GCM`) y no los persiste ni los transmite en claro al backend.
8. **Dado** el frontend, **cuando** se cargan los parámetros de pago, **entonces** los secretos de Wompi no se exponen.
9. **Dado** un pago, **cuando** se consulta su estado, **entonces** el estado puede ser pendiente, aprobado, rechazado o cancelado.
10. **Dado** un pago `PENDING` o una recarga del resultado, **cuando** se muestra el estado, **entonces** la compra no se confirma por la respuesta inicial ni por query params; la confirmación proviene del webhook validado de Wompi, complementada por polling automático durante hasta 5 minutos que consulta desde backend `GET /transactions/{id}`.

---

### US-13 - Recibir y procesar notificaciones de Wompi (Prioridad: P1)

Como sistema, quiero recibir y validar las notificaciones de Wompi para actualizar la compra y el inventario de forma segura e idempotente.

**Por qué esta prioridad**: Las notificaciones validadas son la fuente definitiva del resultado del pago y evitan confirmaciones falsas o descuentos duplicados.

**Prueba independiente**: Se pueden simular notificaciones válidas, inválidas y duplicadas, y verificar que solo las válidas actualizan la compra y que las duplicadas no repiten efectos.

**Reglas de negocio relacionadas**: BR-051, BR-052, BR-053, BR-058, BR-059, BR-060, BR-061.

**Criterios de aceptación**:

1. **Dado** una notificación válida de Wompi, **cuando** se procesa, **entonces** se actualizan la transacción y la compra, y se confirma o libera el inventario según el resultado.
2. **Dado** una notificación con firma o autenticidad inválida, **cuando** se procesa, **entonces** se rechaza y no se modifica el estado de la compra.
3. **Dado** una notificación duplicada, **cuando** se procesa, **entonces** el resultado es idempotente y no se duplican efectos sobre la compra ni el inventario.
4. **Dado** una notificación de una transacción desconocida, **cuando** se procesa, **entonces** se maneja de forma segura sin modificar compras ajenas.
5. **Dado** una notificación válida recibida después de una consulta que mostraba el pago pendiente, **cuando** se procesa, **entonces** el resultado del webhook prevalece como confirmación definitiva.

---

### US-14 - Recuperar el estado de una compra (Prioridad: P2)

Como comprador, quiero recuperar el estado de mi compra después de recargar o volver de Wompi para saber si el pago fue aprobado, rechazado, sigue pendiente o la compra quedó abandonada.

**Por qué esta prioridad**: La recuperación del estado evita incertidumbre cuando el comprador pierde la sesión o cierra la página durante el pago.

**Prueba independiente**: Se puede iniciar un pago, recargar o volver desde Wompi y verificar que el sistema consulta el estado de la transacción y muestra pendiente, aprobado, rechazado, cancelado o abandonada sin confirmar pagos pendientes ni reservas vencidas.

**Reglas de negocio relacionadas**: BR-053, BR-064, BR-065.

**Criterios de aceptación**:

1. **Dado** un comprador que recarga o vuelve de Wompi, **cuando** consulta su compra, **entonces** el sistema consulta el estado de la transacción y muestra el estado actual.
2. **Dado** un pago pendiente dentro del plazo de reserva, **cuando** se consulta la compra, **entonces** se muestra como pendiente de pago y no se presenta como aceptada ni como abandonada.
3. **Dado** un pago aprobado, rechazado o cancelado, **cuando** se consulta la compra, **entonces** el estado mostrado coincide con el resultado procesado.
4. **Dado** una reserva vencida sin webhook de pago aprobado, **cuando** se consulta la compra, **entonces** se muestra como abandonada.
5. **Dado** una compra abandonada que después recibe un webhook válido de pago aprobado, **cuando** se consulta, **entonces** se muestra como aceptada.
6. **Dado** un invitado, **cuando** recupera el estado de su propia compra mediante el mecanismo seguro, **entonces** puede consultarlo sin acceder a compras ajenas.

---

### US-15 - Consultar el historial y el detalle de compras (Prioridad: P2)

Como usuario registrado, quiero consultar mi historial y el detalle de mis compras para hacer seguimiento de mis pedidos.

**Por qué esta prioridad**: El historial y el detalle son necesarios para la confianza y el soporte posterior a la venta.

**Prueba independiente**: Se puede consultar el historial y el detalle de compras propias, verificar que solo se muestran las compras del usuario y que el acceso a compras ajenas se deniega.

**Reglas de negocio relacionadas**: BR-045, BR-062, BR-063, BR-064, BR-067.

**Criterios de aceptación**:

1. **Dado** un usuario con compras, **cuando** consulta su historial, **entonces** ve solo sus propias compras.
2. **Dado** un usuario, **cuando** consulta el detalle de una compra propia aceptada, **entonces** ve los productos, SKUs, cantidades, precios aplicados, total, estado de la compra y el estado de entrega.
3. **Dado** una compra aceptada, **cuando** se consulta la entrega, **entonces** el estado es en preparación, enviado o entregado.
4. **Dado** una entrega en preparación, **cuando** transcurren 30 minutos, **entonces** el proceso periódico la pasa a enviado.
5. **Dado** una entrega enviada, **cuando** transcurren otros 30 minutos, **entonces** el proceso periódico la pasa a entregado.
6. **Dado** un usuario, **cuando** intenta consultar una compra de otro usuario, **entonces** se deniega el acceso.
7. **Dado** un usuario sin compras, **cuando** consulta su historial, **entonces** se muestra un estado vacío sin errores.

---

### US-16 - Consultar compras como invitado (Prioridad: P2)

Como invitado, quiero consultar el estado de mis compras realizadas durante mi sesión para hacer seguimiento sin crear una cuenta.

**Por qué esta prioridad**: La consulta segura de compras propias permite completar la experiencia de compra como invitado sin exponer información de otros.

**Prueba independiente**: Se puede realizar una compra como invitado, consultar su estado mediante el mecanismo seguro y verificar que no es posible acceder a compras de otros ni vincular la compra automáticamente a una cuenta.

**Reglas de negocio relacionadas**: BR-020, BR-065, BR-066.

**Criterios de aceptación**:

1. **Dado** un invitado con una compra realizada, **cuando** consulta el estado mediante el enlace o token firmado y vigente, **entonces** puede ver el estado de su propia compra.
2. **Dado** un invitado, **cuando** intenta consultar una compra de otro invitado o de un usuario, **entonces** se deniega el acceso.
3. **Dado** un invitado que se registra, **cuando** completa el registro, **entonces** sus compras anteriores no se vinculan automáticamente por coincidencia de correo electrónico.
4. **Dado** un enlace o token de consulta inválido, expirado o manipulado, **cuando** se usa, **entonces** se deniega el acceso sin revelar información de la compra.

---

### Casos límite

- Un producto no tiene imágenes: se muestra la imagen predeterminada en catálogo, detalle, carrito y compra.
- Un producto no tiene SKU: la carga o la persistencia del catálogo rechaza el producto. No hay un panel administrativo para crearlo o editarlo.
- Dos productos comparten SKU: la segunda operación se rechaza y el SKU existente permanece único.
- El carrito está vacío: el checkout se rechaza.
- Un producto no está disponible o no tiene inventario suficiente: el checkout se rechaza completo.
- El precio cambió entre el carrito y el checkout: el sistema muestra el total actualizado y bloquea el pago hasta que el comprador confirme; los productos no disponibles se rechazan.
- Una notificación de pago se recibe dos veces: se procesa de forma idempotente.
- El pago no se confirma dentro de los 30 minutos configurables: la reserva se libera y la compra pasa a abandonada, sin descontar inventario. Si después llega un webhook válido con el pago aprobado, la compra pasa a aceptada, se revalida la disponibilidad y el inventario solo se descuenta si todos los productos están disponibles.
- El comprador cancela el formulario antes de pagar: no se crea transacción ni se consume un intento.
- Un pago es rechazado y quedan intentos: se mantiene la reserva, se valida el stock antes del siguiente intento y la nueva referencia termina en `-2` o `-3`. Si algún producto no está disponible, no se genera ese intento.
- Los tres intentos de una compra se rechazan: la compra pasa a cancelada, se libera el inventario y no hay un cuarto intento. El comprador no puede reabrir una compra abandonada para otro intento.
- La sesión de invitado dura 7 días y se renueva con el uso. Al expirar, esa identidad no recupera el carrito y un invitado nuevo empieza con otro.
- Un invitado inicia sesión con productos en el carrito y el usuario ya tenía uno: el carrito de invitado reemplaza al anterior, sin confirmación visual previa y sin combinar carritos distintos. Las líneas no disponibles se retiran y se informan. Si el carrito de invitado está vacío, se conserva el del usuario.
- Se agrega dos veces el mismo producto con atributos equivalentes: se actualiza la cantidad, no se duplica la línea.
- Una identidad intenta acceder al carrito o a las compras de otra: se deniega el acceso.
- Los datos iniciales se ejecutan dos veces: no se duplican SKU ni productos.
- Un producto tiene varias imágenes: se muestra la principal en el catálogo y la galería completa en el detalle.
- Wompi deja una transacción `PENDING` sin enviar el webhook: la compra permanece pendiente y el polling backend consulta el estado real antes de confirmarla.
- Llega una notificación de Wompi para una transacción desconocida: se maneja de forma segura sin modificar compras ajenas.
- Un producto del carrito cambia de precio o disponibilidad antes del pago: se muestra el total actualizado, se bloquea el pago hasta la confirmación explícita y se rechazan los productos no disponibles.
- Una compra conserva sus precios y SKUs aunque el catálogo cambie después: el detalle de la compra muestra los datos históricos.
- Una referencia de consulta de invitado es inválida o expirada: se deniega el acceso sin revelar datos.

## Requisitos

### Requisitos no funcionales

**Diseño responsive y Mobile First**

- La aplicación debe diseñarse siguiendo la metodología Mobile First.
- La interfaz debe adaptarse a móviles, tablets, laptops y pantallas de escritorio.
- La referencia mínima de compatibilidad será iPhone SE (2020) (viewport CSS de 375 × 667 px en orientación vertical).
- Ningún contenido debe generar desbordamiento horizontal no intencional.
- Los textos, botones, formularios, imágenes, tarjetas y componentes deben permanecer dentro de los límites visibles de la interfaz.
- Todas las interacciones deben funcionar correctamente en pantallas pequeñas.
- Los controles deben ser accesibles y utilizables mediante interacción táctil.
- Los formularios y procesos de checkout deben ser cómodos de completar desde un dispositivo móvil.
- No se debe sacrificar la experiencia móvil para favorecer el diseño de escritorio.

### Reglas de negocio

#### Catálogo y SKU

- **BR-001**: Todo producto DEBE tener un SKU obligatorio y único, distinto del identificador interno del sistema.
- **BR-002**: El SKU DEBE mostrarse en el detalle del producto y DEBE permitir identificarlo en el carrito, las compras, los pedidos y el inventario.
- **BR-003**: El catálogo DEBE mostrar el nombre, la descripción, el precio, la disponibilidad y la imagen principal de cada producto.
- **BR-004**: Solo los productos disponibles PUEDEN agregarse al carrito; la disponibilidad incluye las existencias.
- **BR-005**: Un producto agotado DEBE mostrarse como no disponible y NO DEBE poder agregarse al carrito.

#### Imágenes

- **BR-006**: Un producto PUEDE tener cero, una o varias imágenes asociadas; si tiene imágenes, DEBE existir una imagen principal.
- **BR-007**: El catálogo DEBE mostrar la imagen principal y el detalle DEBE permitir visualizar la galería de imágenes.
- **BR-008**: Si un producto no tiene imágenes, se DEBE mostrar una imagen predeterminada en todas las vistas.
- **BR-009**: Toda imagen DEBE estar asociada a un producto.

#### Identidad y acceso

- **BR-010**: Un visitante DEBE poder navegar y comprar sin registrarse.
- **BR-011**: El sistema DEBE crear o recuperar una identidad de invitado y emitir un JWT con `tokenType = GUEST`. La vigencia inicial es de 7 días y DEBE renovarse con el uso mientras no haya expirado. Al expirar, esa identidad NO DEBE recuperar el carrito.
- **BR-012**: El invitado DEBE poder navegar, gestionar su carrito, completar el checkout y consultar el estado de sus propias compras mediante un mecanismo seguro.
- **BR-013**: El JWT de invitado NO DEBE permitir consultar perfiles, historiales privados ni información de otros usuarios.
- **BR-014**: El sistema DEBE permitir el registro, el inicio y el cierre de sesión, y emitir un JWT con `tokenType = USER`. Cerrar sesión DEBE invalidar el token y NO DEBE eliminar el carrito del usuario.
- **BR-015**: El usuario DEBE poder consultar y actualizar su perfil, administrar su carrito y consultar su historial y el detalle de sus compras propias.
- **BR-016**: El sistema DEBE impedir el acceso a recursos pertenecientes a otros usuarios.
- **BR-017**: Los tokens GUEST y USER DEBEN distinguirse mediante `tokenType` (con `sub`/`userId` para identificar al usuario logeado); los permisos por ruta NO DEBEN viajar en el JWT sino validarse desde base de datos. Un token GUEST NO DEBE sustituir a un token USER en rutas sin permiso asignado.
- **BR-018**: La autorización DEBE validarse en el backend y NO DEBE depender únicamente de restricciones del frontend.
- **BR-019**: Las contraseñas DEBEN almacenarse exclusivamente con Argon2id (memoria 64 MiB, 3 iteraciones, paralelismo 1, salt de 16 bytes y hash de 32 bytes) y cumplir la política de 12 a 128 caracteres. Los secretos JWT y de pagos NO DEBEN exponerse en la interfaz, en logs ni en el repositorio.
- **BR-020**: NO SE DEBEN asociar automáticamente compras de invitado a una cuenta por coincidencia de correo electrónico.
- **BR-021**: La transferencia de carrito de invitado a usuario durante inicio de sesión o registro DEBE recibir el JWT vigente mediante `Authorization: Bearer`, validar ambos tokens/identidades, asociar el carrito de invitado al usuario, revalidar precios y disponibilidad, e invalidar la identidad anónima anterior cuando corresponda.
- **BR-022**: Si el usuario ya tenía un carrito y el carrito de invitado tiene productos, el carrito de invitado DEBE reemplazarlo sin confirmación visual previa; el inicio de sesión es la acción explícita y se DEBE mostrar el resultado. NO DEBEN combinarse automáticamente carritos distintos. Las líneas duplicadas dentro del carrito transferido DEBEN combinar cantidades. Las líneas no disponibles DEBEN retirarse e informarse. Un carrito de invitado vacío NO DEBE reemplazar el carrito del usuario.
- **BR-023**: NO SE DEBEN transferir automáticamente compras finalizadas ni historiales de compras de invitados al usuario.

#### Carrito

- **BR-024**: El carrito DEBE pertenecer a una identidad de invitado o a un usuario; cada identidad DEBE tener como máximo un carrito activo.
- **BR-025**: El carrito DEBE persistir en el backend, conforme a PostgreSQL y TypeORM definidos en la Constitución, y DEBE recuperarse tras recargar o reabrir la aplicación dentro de la vigencia de la identidad.
- **BR-026**: Vuex DEBE gestionar el estado visual del carrito en el frontend; el backend DEBE ser la fuente de verdad de precios, cantidades permitidas y disponibilidad.
- **BR-027**: El carrito DEBE permitir agregar, eliminar, modificar cantidades y consultar múltiples productos.
- **BR-028**: Las cantidades DEBEN ser mayores o iguales a uno y NO DEBEN superar las existencias disponibles.
- **BR-029**: Se DEBEN evitar líneas duplicadas del mismo producto con atributos equivalentes; en ese caso se DEBE actualizar la cantidad.
- **BR-030**: Cada línea DEBE identificar el producto, su SKU, la cantidad y el precio de referencia.
- **BR-031**: Agregar un producto al carrito NO DEBE descontar ni reservar inventario.
- **BR-032**: El backend DEBE recalcular y validar precios, cantidades y totales; NO SE DEBE confiar en cálculos exclusivos del frontend.
- **BR-033**: Si cambian el precio o la disponibilidad, se DEBE mostrar el total actualizado, bloquear el pago hasta que el comprador confirme explícitamente y rechazar los productos no disponibles.
- **BR-034**: El total del carrito DEBE ser el subtotal de los productos, calculado con la cantidad y el precio de cada línea. En esta versión NO aplican costo de envío ni cargos base.

#### Checkout

- **BR-035**: El checkout DEBE procesar el carrito completo como una única compra.
- **BR-036**: El checkout DEBE rechazar carritos vacíos.
- **BR-037**: El checkout DEBE validar productos, precios, cantidades y existencias.
- **BR-038**: El checkout DEBE capturar los datos de contacto y entrega.
- **BR-039**: El backend DEBE calcular el total final como el subtotal de productos. En esta versión NO DEBEN sumarse envío ni cargos base.
- **BR-040**: Se DEBE crear una compra con múltiples líneas de detalle y una transacción de pago por el total en cada intento. Cada intento DEBE tener una referencia única terminada en `-1`, `-2` o `-3`. Se permiten tres intentos. Si los tres se rechazan, la compra DEBE pasar a cancelada.
- **BR-041**: La compra DEBE conservar en la orden los datos de contacto y dirección de entrega, y en sus líneas producto, SKU, nombre, descripción, imagen principal, cantidad y precio al momento de realizarse, aunque el catálogo o el perfil del usuario cambien después.
- **BR-042**: Se DEBE reservar inventario de todos los productos de forma consistente; NO DEBE existir confirmación parcial por falta de inventario.
- **BR-043**: El pago DEBE iniciarse con Wompi; la compra y la transacción DEBEN actualizarse según el resultado; el inventario DEBE confirmarse o liberarse según corresponda.
- **BR-044**: Al confirmar el checkout y generar el intento inicial, el carrito DEBE pasar a estado `CHECKOUT` sin importar el desenlace del pago, habilitando un carrito nuevo `ACTIVE` para compras futuras; la interfaz DEBE mostrar el resultado final de la compra.
- **BR-045**: Se DEBEN distinguir compra, línea de compra, transacción, reserva y entrega, con estados independientes. La compra puede estar pendiente de pago, aceptada, abandonada o cancelada. El pago puede estar pendiente, aprobado, rechazado o cancelado. La reserva puede estar activa, liberada o confirmada. La entrega de una compra aceptada puede estar en preparación, enviado o entregado. Abandonada NO equivale a aceptada ni a cancelada.

#### Pagos con Wompi

- **BR-046**: Wompi DEBE usarse exclusivamente en modo Sandbox mediante tokenización `/tokens/cards` y transacciones `/transactions`; NO DEBE utilizarse Widget Checkout Web.
- **BR-047**: Al pulsar **Pagar**, el backend DEBE crear el intento local `PENDING` con referencia única terminada en `-n`, tokenizar el JWE en `/tokens/cards` y crear el cobro en `/transactions` con total en centavos COP y firma SHA-256. Antes de generar el intento 2 o 3, DEBE validar el stock e informar si cada producto está disponible. Si alguno no lo está, NO DEBE generar esa transacción ni consumir el intento. Cancelar el formulario antes de pagar NO DEBE consumir intentos. El comprador NO DEBE reabrir una compra abandonada.
- **BR-048**: El frontend DEBE cifrar temporalmente los datos de tarjeta con JWE (`RSA-OAEP-256` + `A256GCM`), NO DEBE persistirlos, registrarlos en logs ni transmitirlos en claro al backend. El token `tok_*` NO DEBE exponerse al frontend.
- **BR-049**: Los secretos de integración de Wompi NO DEBEN exponerse en el frontend.
- **BR-050**: Los estados de pago DEBEN incluir pendiente, aprobado, rechazado y cancelado.
- **BR-051**: Una respuesta inicial `PENDING`, una recarga o query params NO DEBEN confirmar un pago; la confirmación definitiva DEBE provenir del webhook validado de Wompi, complementada durante hasta 5 minutos con polling automático y verificación directa en backend contra `GET /transactions/{id}`.
- **BR-052**: Las notificaciones de Wompi DEBEN validarse y procesarse de forma idempotente, sin duplicar efectos.
- **BR-053**: Se DEBE permitir consultar el estado de la transacción, recuperar el estado de la compra después de recargar y sincronizar automáticamente el estado real en Wompi si el webhook aún no responde.

#### Inventario

- **BR-054**: El inventario DEBE registrar las existencias disponibles y las reservas.
- **BR-055**: Antes del pago se DEBE validar la existencia de todos los productos.
- **BR-056**: Se DEBEN reservar todas las cantidades y prevenir que dos compras consuman las mismas unidades.
- **BR-057**: La reserva DEBE durar 30 minutos de forma inicial y ese plazo DEBE ser configurable. Si no llega un webhook válido de pago aprobado dentro del plazo, la reserva DEBE liberarse y la compra DEBE pasar a abandonada, sin descontar inventario. Si después llega un webhook válido con el pago aprobado, la compra DEBE pasar a aceptada y se DEBE revalidar la disponibilidad. El inventario SOLO DEBE descontarse si todos los productos están disponibles. El comprador NO DEBE reabrir esa compra para un nuevo intento.
- **BR-058**: Un pago aprobado DEBE pasar la compra a aceptada. El inventario DEBE descontarse una sola vez y solo cuando todos los productos estén disponibles. Una segunda aprobación de otro intento NO DEBE descontarlo de nuevo.
- **BR-059**: Un rechazo con intentos pendientes y reserva vigente NO DEBE liberar el inventario. La compra DEBE liberar el inventario cuando pasa a cancelada, por tres rechazos o por un pago cancelado, o cuando la reserva expira y la compra pasa a abandonada.
- **BR-060**: Si falta inventario para un producto, la compra completa DEBE rechazarse.
- **BR-061**: Las notificaciones duplicadas NO DEBEN descontar inventario dos veces.

#### Compras, historial y entrega

- **BR-062**: Una compra DEBE poder existir sin una cuenta de usuario asociada; una compra autenticada DEBE quedar asociada al usuario correspondiente.
- **BR-063**: Una compra DEBE conservar los datos de producto, SKU, cantidad y precio del momento de la compra.
- **BR-064**: Un usuario DEBE poder consultar su historial y el detalle de sus compras propias con productos, SKUs, estados y entrega.
- **BR-065**: Un invitado DEBE poder consultar el estado de sus propias compras mediante un enlace o token firmado, único, impredecible y con expiración, mostrado después del checkout, sin acceder a compras ajenas.
- **BR-066**: Una compra de invitado NO DEBE vincularse automáticamente a una cuenta por coincidencia de correo electrónico.
- **BR-067**: La compra aceptada con inventario descontado DEBE registrar la entrega. El estado inicial DEBE ser en preparación. Un proceso periódico DEBE avanzarlo cada 30 minutos, de en preparación a enviado y de enviado a entregado. Si una compra aceptada tardía presenta `unavailable_skus` sin inventario descontado, NO DEBE generarse entrega automática. NO DEBE incluirse seguimiento de transportadora.

### Requisitos funcionales

#### Catálogo

- **FR-001**: El sistema DEBE permitir consultar el catálogo de productos disponibles con nombre, descripción, precio, disponibilidad e imagen principal.
- **FR-002**: El sistema DEBE permitir consultar el detalle de un producto con su SKU, descripción, precio, disponibilidad e imágenes.
- **FR-003**: Todo producto DEBE tener un SKU obligatorio, único y visible, distinto del identificador interno.
- **FR-004**: El SKU DEBE identificar el producto en el carrito, las compras, los pedidos y el inventario.
- **FR-005**: El sistema DEBE rechazar, al cargar o persistir el catálogo, un producto sin SKU o con SKU duplicado. Esta versión NO incluye un panel ni un CRUD administrativo de productos.
- **FR-006**: El sistema DEBE asociar una o varias imágenes a un producto y definir una imagen principal cuando existan imágenes.
- **FR-007**: El catálogo DEBE mostrar la imagen principal y el detalle DEBE mostrar la galería de imágenes.
- **FR-008**: El sistema DEBE mostrar una imagen predeterminada cuando un producto no tenga imágenes.
- **FR-009**: El sistema DEBE incluir datos iniciales del catálogo obtenidos desde `https://dummyjson.com/products?limit=30`, generando automáticamente SKU únicos deterministas y stock inicial en inventario, asegurando al menos un producto con múltiples imágenes y al menos un producto sin imágenes, sin duplicar datos al reejecutarse.

#### Identidad y acceso

- **FR-010**: Un visitante DEBE poder navegar y comprar sin registrarse.
- **FR-011**: El sistema DEBE crear o recuperar una identidad de invitado, emitir un JWT de tipo GUEST con vigencia de 7 días renovable con el uso, y asociarla a su carrito. Al expirar, NO DEBE recuperar ese carrito.
- **FR-012**: El invitado DEBE poder navegar, gestionar su carrito, completar el checkout y consultar sus propias compras.
- **FR-013**: El token de invitado NO DEBE permitir acceder a perfiles, historiales privados ni información de otros usuarios.
- **FR-014**: El sistema DEBE permitir el registro, el inicio y el cierre de sesión de usuarios, y emitir un JWT de tipo USER. Cerrar sesión DEBE invalidar el token y conservar el carrito.
- **FR-015**: El usuario DEBE poder consultar y actualizar su perfil, administrar su carrito y consultar su historial y el detalle de sus compras.
- **FR-016**: El sistema DEBE impedir el acceso a recursos de otros usuarios y validar la autorización en el backend.
- **FR-017**: Los tokens GUEST y USER DEBEN distinguirse mediante `tokenType` (e incluir `sub`/`userId` en tokens USER); los permisos por ruta DEBEN almacenarse en base de datos y no viajar en el JWT. Un token GUEST NO DEBE sustituir a un token USER en rutas sin permiso asignado.
- **FR-018**: Las contraseñas DEBEN almacenarse exclusivamente con Argon2id y cumplir la política de 12 a 128 caracteres. Los secretos de autenticación y pagos NO DEBEN exponerse en la interfaz, en logs ni en el repositorio.
- **FR-019**: El sistema NO DEBE asociar automáticamente compras de invitado a una cuenta por coincidencia de correo electrónico.
- **FR-020**: El sistema DEBE transferir el carrito de invitado a la cuenta autenticada cuando llegue un JWT `GUEST` en `Authorization: Bearer` durante inicio de sesión o registro, validando ambos tokens/identidades, revalidando precios y disponibilidad, pasando el carrito `ACTIVE` previo del usuario a `REPLACED` solo si el carrito de invitado tiene productos, retirando las líneas no disponibles y combinando solo líneas duplicadas dentro del carrito transferido. Un carrito de invitado vacío NO DEBE reemplazar el del usuario. NO DEBE pedir confirmación visual previa.
- **FR-021**: El sistema NO DEBE transferir automáticamente compras finalizadas ni historiales de invitado.

#### Carrito

- **FR-022**: El sistema DEBE crear o recuperar el carrito de la identidad actual.
- **FR-023**: El carrito DEBE permitir agregar, eliminar, modificar cantidades y consultar múltiples productos.
- **FR-024**: Las cantidades DEBEN ser mayores o iguales a uno y no superar las existencias disponibles.
- **FR-025**: El carrito DEBE evitar líneas duplicadas de productos equivalentes y actualizar la cantidad en su lugar.
- **FR-026**: Cada línea DEBE identificar producto, SKU, cantidad y precio de referencia.
- **FR-027**: Agregar un producto al carrito NO DEBE descontar ni reservar inventario.
- **FR-028**: El carrito DEBE persistir en el backend y recuperarse tras recargar o reabrir la aplicación dentro de la vigencia de la identidad.
- **FR-029**: El backend DEBE recalcular y validar precios, cantidades y totales; NO DEBE confiar en el frontend.
- **FR-030**: El sistema DEBE mostrar el total actualizado cuando cambien el precio o la disponibilidad, bloquear el pago hasta que el comprador confirme explícitamente y rechazar los productos no disponibles.
- **FR-031**: El total del carrito DEBE ser el subtotal de productos. En esta versión NO DEBEN aplicarse envío ni cargos base.

#### Checkout

- **FR-032**: El checkout DEBE procesar el carrito completo como una única compra y rechazar carritos vacíos.
- **FR-033**: El checkout DEBE validar productos, precios, cantidades y existencias.
- **FR-034**: El checkout DEBE capturar los datos de contacto y entrega.
- **FR-035**: El backend DEBE calcular el total final como el subtotal de productos. En esta versión NO DEBEN sumarse envío ni cargos base.
- **FR-036**: El sistema DEBE crear una compra con múltiples líneas y una transacción de pago por el total en cada intento, con referencia `-1`, `-2` o `-3`, hasta tres intentos. Al tercer rechazo la compra DEBE quedar cancelada.
- **FR-037**: La compra DEBE conservar en la orden los datos de contacto y dirección de entrega, y en sus líneas SKU, nombre, descripción, imagen principal, cantidad y precio al momento de la compra.
- **FR-038**: El sistema DEBE reservar inventario de todos los productos de forma consistente y evitar confirmaciones parciales.
- **FR-039**: El sistema DEBE iniciar el pago con Wompi, actualizar la compra y la transacción según el resultado, y confirmar o liberar el inventario.
- **FR-040**: Al confirmar el checkout y generar el pago inicial, el carrito DEBE pasar a estado `CHECKOUT` sin importar el desenlace del pago, y el sistema DEBE mostrar el resultado final de la compra.
- **FR-041**: El sistema DEBE distinguir los estados de compra, pago, reserva y entrega. La compra puede estar pendiente de pago, aceptada, abandonada o cancelada. La entrega de una compra aceptada DEBE avanzar de en preparación a enviado y de enviado a entregado cada 30 minutos. Abandonada NO DEBE presentarse como aceptada ni como cancelada.

#### Pagos

- **FR-042**: El sistema DEBE usar Wompi Sandbox mediante JWE, tokenización `/tokens/cards` y transacciones `/transactions`, sin Widget Checkout Web.
- **FR-043**: Al pulsar **Pagar**, el backend DEBE crear el intento local, tokenizar el JWE y crear la transacción con referencia única, total en centavos COP y firma de integridad SHA-256. Antes del intento 2 o 3 DEBE validar el stock, informar la disponibilidad de cada producto y no generar la transacción si alguno no está disponible. Cancelar el formulario antes de pagar NO DEBE consumir intentos.
- **FR-044**: El frontend DEBE cifrar temporalmente los datos de tarjeta con JWE y NO DEBE persistirlos, registrarlos ni transmitirlos en claro al backend.
- **FR-045**: Los secretos de Wompi NO DEBEN exponerse en el frontend.
- **FR-046**: El sistema DEBE gestionar los estados de pago pendiente, aprobado, rechazado y cancelado.
- **FR-047**: Una respuesta `PENDING`, una recarga o query params NO DEBEN confirmar el pago; la confirmación definitiva DEBE provenir del webhook validado de Wompi, complementada durante hasta 5 minutos con polling automático y verificación backend por ID de transacción.
- **FR-048**: El sistema DEBE validar y procesar las notificaciones de Wompi de forma idempotente.
- **FR-049**: El sistema DEBE permitir consultar el estado de la transacción, recuperar el estado de la compra y sincronizar automáticamente el estado real en Wompi si el webhook no responde.

#### Inventario

- **FR-050**: El sistema DEBE registrar existencias y reservas de inventario.
- **FR-051**: El sistema DEBE validar las existencias de todos los productos antes del pago.
- **FR-052**: El sistema DEBE reservar todas las cantidades y prevenir que dos compras consuman las mismas unidades.
- **FR-053**: La reserva DEBE durar 30 minutos de forma inicial, con plazo configurable. Al vencer sin pago aprobado, DEBE liberarse y la compra DEBE quedar abandonada. Un webhook válido posterior de pago aprobado DEBE pasar la compra a aceptada y revalidar la disponibilidad.
- **FR-054**: Un pago aprobado DEBE pasar la compra a aceptada. El inventario DEBE descontarse una sola vez solo si todos los productos están disponibles.
- **FR-055**: Un rechazo con intentos pendientes y reserva vigente NO DEBE liberar el inventario. El inventario DEBE liberarse cuando la compra pasa a cancelada o a abandonada.
- **FR-056**: La falta de inventario para un producto DEBE rechazar la compra completa.
- **FR-057**: Las notificaciones duplicadas NO DEBEN descontar inventario dos veces.

#### Compras e historial

- **FR-058**: Una compra DEBE poder existir sin cuenta de usuario; una compra autenticada DEBE asociarse al usuario.
- **FR-059**: El usuario DEBE poder consultar su historial y el detalle de sus compras propias con productos, SKUs, cantidades, precios, estados y entrega.
- **FR-060**: El invitado DEBE poder consultar el estado de sus compras propias mediante un enlace o token firmado, único, impredecible y con expiración, sin acceder a compras ajenas.
- **FR-061**: El sistema NO DEBE vincular automáticamente compras de invitado a una cuenta por coincidencia de correo.
- **FR-062**: La compra aceptada con inventario descontado DEBE iniciar la entrega en preparación. Un proceso periódico DEBE pasarla a enviado y luego a entregado, con 30 minutos entre cada avance. Las compras aceptadas tardías con `unavailable_skus` sin inventario descontado NO DEBEN generar entrega automática. NO DEBE haber seguimiento de transportadora.

### Requisitos no funcionales

- **NFR-001**: La aplicación DEBE aplicar buenas prácticas OWASP, validar entradas con listas blancas, proteger credenciales, aplicar Helmet, CORS con allowlist, límites de cuerpo y errores genéricos sin información sensible.
- **NFR-002**: La autenticación DEBE usar JWT con `tokenType` GUEST o USER, validación de `issuer`, `audience`, allowlist de algoritmo, expiración, renovación y revocación por `tokenVersion`. El token USER DEBE tener un TTL máximo de 15 minutos; el GUEST, 7 días.
- **NFR-003**: Los secretos JWT y de integración de pagos DEBEN mantenerse exclusivamente en variables de entorno o gestores de secretos y NUNCA DEBEN incluirse en el repositorio, imágenes o logs.
- **NFR-004**: La persistencia DEBE usar PostgreSQL y TypeORM, con operaciones consistentes para evitar la sobreventa.
- **NFR-005**: El frontend DEBE ser responsive y mostrar mensajes claros de error, carga, vacío y confirmación.
- **NFR-006**: La interfaz DEBE aplicar criterios básicos de accesibilidad: navegación por teclado, etiquetas claras y contraste legible.
- **NFR-007**: Las operaciones críticas de checkout, pago, inventario y notificaciones DEBEN ser idempotentes y tolerantes a reintentos.
- **NFR-008**: Las pruebas DEBEN automatizarse con Jest en frontend y backend, con cobertura superior al 80 % y énfasis en flujos críticos.
- **NFR-009**: La API DEBE documentarse con Swagger/OpenAPI, incluyendo autenticación Bearer JWT y esquemas de seguridad.
- **NFR-010**: La documentación funcional y técnica DEBE estar en español; los nombres técnicos, comandos y librerías pueden conservarse en inglés.
- **NFR-011**: Los importes DEBEN gestionarse en pesos colombianos (COP) y en unidades menores para evitar errores de redondeo.
- **NFR-012**: La aplicación DEBE evitar el almacenamiento y registro de datos sensibles de tarjetas. La captura temporal en frontend DEBE cifrarse con JWE antes de salir del navegador; el backend NO DEBE recibir PAN ni CVV en claro.

### Requisitos de seguridad

Los requisitos SEC son obligatorios y complementan los NFR. Se validan en el backend y forman parte de los criterios de aceptación de las historias de identidad, checkout y pagos.

- **SEC-001**: Las contraseñas DEBEN usar Argon2id con memoria `65536 KiB`, iteraciones `3`, paralelismo `1`, salt de `16` bytes y hash de `32` bytes. Los parámetros DEBEN ser configurables y validados al arranque.
- **SEC-002**: La política de contraseñas DEBE aceptar entre `12` y `128` caracteres imprimibles y rechazar contraseñas comunes o filtradas. NO DEBEN imponerse reglas de composición que reduzcan la entropía.
- **SEC-003**: La recuperación de contraseña DEBE usar un token aleatorio de al menos `32` bytes, almacenado solo como hash, de un solo uso y con expiración de `30` minutos. La solicitud y el canje DEBEN estar limitados por tasa y no DEBEN revelar si el correo existe.
- **SEC-004**: El login DEBE limitar intentos por IP y por cuenta. Tras `5` intentos fallidos, la cuenta DEBE bloquearse temporalmente durante `15` minutos o aplicar un backoff equivalente.
- **SEC-005**: Los JWT DEBEN validar `issuer`, `audience`, expiración y una allowlist de algoritmos (`HS256` o `RS256`). NO SE DEBE aceptar `alg: none` ni algoritmos no permitidos.
- **SEC-006**: El token USER NO DEBE persistirse en `localStorage`; PUEDE mantenerse en memoria o `sessionStorage`. El token GUEST PUEDE persistirse en `localStorage` con expiración y bajo una CSP estricta. Ningún token DEBE viajar en la URL, en logs ni en mensajes de error.
- **SEC-007**: El backend DEBE aplicar Helmet con CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` y HSTS en producción.
- **SEC-008**: CORS DEBE usar una allowlist explícita de orígenes y NUNCA `*` con credenciales.
- **SEC-009**: El cuerpo de las peticiones DEBE limitarse a `100 kb` por defecto; autenticación y webhook DEBEN tener límites específicos.
- **SEC-010**: Los DTO DEBEN validarse con `class-validator` y `ValidationPipe` con `whitelist: true`, `forbidNonWhitelisted: true` y `transform: true`.
- **SEC-011**: Los errores DEBEN devolver `{ code, message, details }` sin stack traces, rutas internas, SQL ni secretos. Los códigos `429` y `413` DEBEN estar soportados.
- **SEC-012**: Se DEBE aplicar rate limiting por IP y por identidad: login `5`/minuto, registro `3`/hora, recuperación `3`/hora, checkout `10`/minuto y webhook `100`/minuto. Las respuestas `429` DEBEN incluir `Retry-After`.
- **SEC-013**: El webhook DEBE validar el checksum de Wompi en tiempo constante antes de procesar el evento.
- **SEC-014**: El webhook DEBE validar que `reference`, `amount_in_cents` y `currency` coincidan con la transacción y la orden almacenadas. Una discrepancia DEBE rechazarse y auditarse.
- **SEC-015**: El webhook DEBE ser idempotente y resistente a replay; los eventos duplicados NO DEBEN duplicar efectos.
- **SEC-016**: Los secretos de JWT, Wompi y base de datos NUNCA DEBEN exponerse en el frontend, repositorio, imágenes o logs.
- **SEC-017**: Se DEBEN auditar registro, login exitoso/fallido, logout, cambio/restablecimiento de contraseña, bloqueo de cuenta, checkout, intentos de pago, webhooks y accesos denegados, sin PII ni secretos.
- **SEC-018**: Cada petición DEBE tener un `correlationId` y logs estructurados sin contraseñas, tokens, PAN, CVV ni secretos.
- **SEC-019**: Todo el tráfico DEBE usar HTTPS/TLS y HSTS en producción.
- **SEC-020**: La base de datos NO DEBE estar expuesta públicamente y DEBE usar credenciales de mínimo privilegio.
- **SEC-021**: Las dependencias e imágenes DEBEN escanearse en CI; las vulnerabilidades críticas DEBEN bloquear el despliegue.
- **SEC-022**: Las pruebas DEBEN cubrir Argon2id, política de contraseñas, recuperación, bloqueo por intentos, JWT, rate limiting, CORS, límites de cuerpo, Helmet, errores genéricos, checksum, monto/moneda/referencia, replay e idempotencia.
- **SEC-023**: Registro, login y recuperación DEBEN responder con mensajes genéricos para evitar enumeración de cuentas.
- **SEC-024**: Cambiar o restablecer la contraseña DEBE incrementar `token_version` y revocar todas las sesiones anteriores.

### Entidades clave

> Esta sección describe conceptos de negocio. No define tablas, columnas, módulos ni estructura de implementación.

- **Product**: producto del catálogo con SKU obligatorio y único, nombre, descripción, precio y disponibilidad.
- **ProductImage**: imagen asociada a un producto; una de ellas puede ser la principal.
- **Inventory**: existencias disponibles y reservas por producto.
- **InventoryReservation**: reserva de una compra. Sus estados son activa, liberada y confirmada.
- **Cart**: carrito de una identidad de invitado o de un usuario.
- **CartItem**: línea del carrito con producto, SKU, cantidad y precio de referencia.
- **GuestSession**: identidad anónima con vigencia inicial de 7 días, renovable con el uso, y carrito asociado.
- **UserAccount**: cuenta registrada que permite autenticación, perfil e historial.
- **Customer**: datos de contacto y entrega del comprador.
- **Purchase/Order**: compra con múltiples líneas, total y relación con la identidad del comprador. Sus estados son pendiente de pago, aceptada, abandonada y cancelada.
- **OrderItem**: línea de compra con producto, SKU, cantidad y precio aplicado.
- **Transaction**: transacción de pago asociada a una compra, con estado pendiente, aprobado, rechazado o cancelado, referencia terminada en `-1`, `-2` o `-3` y monto del total. Una compra admite hasta tres transacciones de intento.
- **Delivery**: entrega de una compra aceptada. Sus estados son en preparación, enviado y entregado.

### Restricciones de la Constitución

- El frontend DEBE construirse con Vue 3, TypeScript, Vue Router, Vuex 4, PrimeVue 4, Tailwind CSS, SCSS con SMACSS, Axios y Jest.
- El backend DEBE construirse con NestJS, TypeScript, Clean Architecture, Arquitectura Hexagonal, ROP, TypeORM, PostgreSQL, Swagger/OpenAPI y Jest.
- La autenticación DEBE usar JWT de invitado y de usuario con el claim `tokenType`.
- El carrito DEBE persistir en PostgreSQL y Vuex DEBE gestionar solo el estado visual del frontend.
- Los pagos DEBEN usar Wompi Sandbox mediante JWE, tokenización `/tokens/cards` y transacciones `/transactions`, sin Widget Checkout Web.
- La cobertura de pruebas DEBE ser superior al 80 % en frontend y backend.
- La documentación DEBE estar en español y la API DEBE documentarse con Swagger/OpenAPI.
- El despliegue DEBE realizarse en AWS con una infraestructura sencilla y de bajo costo.

## Criterios de éxito

### Resultados medibles

- **SC-001**: El 100 % de los productos del catálogo tiene un SKU único; no existen SKU duplicados.
- **SC-002**: El 100 % de las vistas de detalle muestran el SKU; los productos con imágenes muestran la imagen principal y la galería; los productos sin imágenes muestran la imagen predeterminada.
- **SC-003**: El 100 % de los productos sin SKU o con SKU duplicado se rechaza al cargar o persistir el catálogo.
- **SC-004**: Un invitado puede completar una compra sin registrarse en menos de 5 minutos.
- **SC-005**: Un usuario registrado puede completar un checkout con varios productos en menos de 5 minutos.
- **SC-006**: El 100 % de los pagos confirmados se confirma únicamente mediante la notificación validada de Wompi o su verificación directa en backend contra la API de Wompi; ningún pago se confirma solo por una respuesta `PENDING`, una recarga o query params del navegador.
- **SC-007**: No se producen casos de sobreventa en las pruebas de compras concurrentes.
- **SC-008**: El 100 % de las notificaciones duplicadas se procesa de forma idempotente, sin descuentos duplicados de inventario.
- **SC-009**: El 100 % de las transferencias con un carrito de invitado que tiene productos reemplaza el carrito previo del usuario y no combina carritos distintos. Un carrito de invitado vacío conserva el carrito del usuario.
- **SC-010**: El 100 % de los intentos de acceso no autorizado a carritos o compras de otros usuarios se deniega.
- **SC-011**: Los datos iniciales incluyen al menos un producto con múltiples imágenes y uno sin imágenes; al reejecutarse, no generan SKU ni productos duplicados.
- **SC-012**: El 100 % de los checkouts válidos inicia el intento `-1` con el total calculado por el backend. La tasa de aprobación de Wompi no es un criterio de éxito del sistema.
- **SC-013**: El 100 % de los carritos activos se recupera después de recargar la aplicación dentro de la vigencia de la identidad.
- **SC-014**: El 100 % de las compras conserva contacto, dirección de entrega, SKU, nombre, descripción, imagen principal, cantidad y precio del momento de la compra después de cambios posteriores en el catálogo o el perfil.
- **SC-015**: El 100 % de las reservas vencidas sin pago aprobado libera el inventario y deja la compra abandonada. Si después llega un webhook válido de pago aprobado, la compra pasa a aceptada y el inventario se descuenta una sola vez solo cuando todos los productos están disponibles.
- **SC-016**: El 100 % de las consultas de compras de invitado mediante un enlace o token firmado y vigente permite ver solo la compra propia y deniega el acceso a compras ajenas.

## Fuera de alcance

- Panel administrativo.
- CRUD de productos desde una interfaz de administración.
- Múltiples proveedores de pago.
- Pagos reales; la integración es exclusivamente Sandbox.
- Cupones, descuentos promocionales o programas de fidelización.
- Marketplace o venta multi-vendedor.
- Aplicación móvil nativa.
- Transferencia automática de compras o historiales de invitado a cuentas de usuario.
- Vinculación automática de compras anónimas por coincidencia de correo electrónico.

## Pendiente para la planificación técnica

Estas decisiones no cambian el comportamiento funcional ya aclarado. Deben resolverse en `/speckit.plan`:

1. **SKU**: longitud, formato y reglas de generación. La obligatoriedad y la unicidad ya se validan al cargar y persistir el catálogo.
2. **Imágenes**: formatos permitidos, cantidad máxima, tamaño máximo y almacenamiento. La regla funcional ya exige una imagen principal cuando hay imágenes y la imagen predeterminada cuando no hay.
3. **Rendimiento y accesibilidad**: métricas verificables de tiempo de respuesta y de accesibilidad, además de los criterios básicos ya definidos.
4. **Mecanismo del proceso de entrega**: la planificación debe elegir cómo ejecutar el avance cada 30 minutos. El comportamiento ya está definido: en preparación, enviado y entregado.
5. **Renovación del JWT de invitado**: la planificación debe elegir el mecanismo. El comportamiento ya está definido: 7 días, renovable con el uso mientras no haya expirado.
6. **Seguridad**: los parámetros de Argon2id, los TTL de JWT, los límites de rate limiting y el almacenamiento de tokens quedan fijados en la Constitución y en los requisitos SEC.

## Supuestos

- La implementación utiliza el stack y la arquitectura definidos en la Constitución; esta especificación describe el comportamiento funcional y no la estructura de implementación.
- La moneda del proyecto es COP y los importes se gestionan en unidades menores.
- La integración de pagos se realiza con Wompi en modo Sandbox; no se generan cargos reales.
- La confirmación definitiva del pago se recibe mediante el webhook validado de Wompi; la consulta de estado complementa la verificación.
- Los endpoints administrativos quedan fuera del alcance inicial.
- La administración del catálogo mediante una interfaz de usuario queda fuera del alcance inicial; el catálogo inicial se carga mediante datos iniciales.
- Cada identidad de invitado o usuario tiene como máximo un carrito activo.
- El JWT de invitado dura 7 días y se renueva con el uso mientras no haya expirado. Al expirar, el carrito de esa identidad no se transfiere a un invitado nuevo.
- La reserva de inventario dura 30 minutos de forma inicial y ese valor es configurable. Al vencer sin pago aprobado, la compra queda abandonada. Un webhook válido posterior de pago aprobado la pasa a aceptada y revalida la disponibilidad.
- El enlace o token de consulta de compras de invitado es firmado, único, impredecible y con expiración; su vigencia inicial es de 30 días y es configurable. Esa vigencia es independiente del JWT de invitado.
- El almacenamiento, el formato, el tamaño y la cantidad máxima de imágenes se definen en la planificación técnica. Si hay imágenes, una es la principal; si no hay, se muestra la predeterminada.
- El formato, la longitud y las reglas de generación del SKU se definen en la planificación técnica. La obligatoriedad y la unicidad se validan al cargar y persistir el catálogo.
- No hay seguimiento de transportadora. La entrega de una compra aceptada avanza por un proceso periódico: en preparación, enviado y entregado, cada 30 minutos.
- En esta versión el total es solo el subtotal de productos. No hay costo de envío ni cargos base.
- No se vinculan automáticamente compras anónimas a cuentas por coincidencia de correo electrónico.
- Los datos iniciales se ejecutan en entornos de desarrollo y prueba, y deben ser seguros de reejecutar.
- La seguridad se implementa con Argon2id, JWT endurecido, rate limiting, Helmet, CORS con allowlist, límites de cuerpo, validación estricta de DTO y auditoría, conforme a la Constitución y a los requisitos SEC.
- La recuperación de contraseña forma parte del alcance inicial mediante token de un solo uso con expiración y sin enumeración de cuentas.
- Cada intento de pago crea una transacción por el total de la compra. La referencia termina en `-1`, `-2` o `-3`. Hay tres intentos. El tercero rechazado deja la compra cancelada. El comprador no puede reabrir una compra abandonada. Un webhook válido de pago aprobado sí puede pasarla a aceptada.
