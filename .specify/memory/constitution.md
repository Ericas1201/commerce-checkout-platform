<!--
Informe de Impacto de Sincronización
Cambio de versión: 2.2.0 → 2.3.0

Secciones añadidas:
- Catálogo de productos (SKU, Imágenes, Seeders y Escenarios de aceptación)

Secciones modificadas:
- 5. Reglas de negocio (SKU e imágenes en la visualización del producto)
- 7. Persistencia (imágenes de producto)
- 9. Calidad y pruebas (pruebas de SKU, imágenes y seeders)
- 10. Documentación y despliegue (historias de usuario del catálogo)
- Modelo de dominio (Product con SKU único y ProductImage)

Principios modificados:
- 5. Reglas de negocio
- 7. Persistencia
- 9. Calidad y pruebas
- 10. Documentación y despliegue

Secciones eliminadas:
- Ninguna.

Decisiones pendientes para la especificación:
- Formato, longitud y reglas de generación o validación del SKU.
- Formatos de imagen permitidos, tamaño máximo y almacenamiento.
- Criterio para definir o cambiar la imagen principal.
- Alcance y entorno de ejecución de los seeders.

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

Wompi DEBE integrarse exclusivamente mediante Sandbox y Wompi Widget Checkout Web.

Se DEBE definir un puerto PaymentGateway y un adaptador WompiSandboxAdapter.

NO SE DEBEN almacenar números completos de tarjetas ni CVV. Se DEBEN utilizar los mecanismos de tokenización y seguridad establecidos por Wompi.

Se DEBEN controlar solicitudes duplicadas, reintentos y consistencia de transacciones e inventario.

La generación de la referencia única, el monto total en centavos COP, la firma de integridad SHA-256 y la confirmación mediante webhook DEBEN cumplir la sección Integración con Wompi Widget Checkout Web.

### 7. Persistencia

Se DEBE utilizar PostgreSQL y TypeORM.

Se DEBEN definir entidades, relaciones, migraciones, índices y restricciones.

Se DEBEN contemplar, como mínimo, productos, imágenes de producto, inventario, clientes, transacciones, detalles de transacciones, entregas, reservas de inventario, carritos, líneas de carrito, compras, líneas de compra, sesiones de invitado y cuentas de usuario cuando sean necesarias.

Se DEBE prevenir la sobreventa mediante operaciones consistentes y transacciones de base de datos.

La persistencia del carrito DEBE cumplir la sección Persistencia del carrito.

### 8. Seguridad

La aplicación DEBE aplicar buenas prácticas OWASP, incluyendo:

- Validar entradas.
- Proteger credenciales mediante variables de entorno.
- No almacenar datos sensibles de tarjetas.
- No exponer secretos en el repositorio.
- Evitar información sensible en logs.
- Validar notificaciones de pago.
- Utilizar HTTPS en despliegue.

Los secretos JWT y de integración de pagos DEBEN mantenerse exclusivamente en variables de entorno o gestores de secretos. La autorización DEBE validarse en el backend y NO DEBE depender únicamente de restricciones del frontend.

La autenticación y la autorización DEBEN cumplir la sección Estrategia de autenticación.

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
- Pago mediante Wompi Widget Checkout.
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
- Permitir administrar el carrito asociado al usuario.
- Permitir consultar el historial de compras propias.
- Permitir consultar el detalle y estado de las compras propias.
- Impedir el acceso a recursos pertenecientes a otros usuarios.

La autenticación DEBE utilizar Guards de NestJS y validación de claims y permisos.

Las contraseñas DEBEN almacenarse mediante hash seguro, nunca en texto plano.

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
10. Procesar el pago mediante Wompi Widget Checkout.
11. Confirmar o liberar inventario según el resultado.
12. Actualizar el estado de la compra y sus detalles.
13. Limpiar el carrito cuando corresponda según el resultado del proceso.

Una compra DEBE poder incluir varios productos y una transacción de pago DEBE representar el cobro del total de esa compra.

Se DEBEN diferenciar las entidades Purchase/Order, OrderItem, Transaction, Cart y CartItem.

### Integración con Wompi Widget Checkout Web

Se DEBE mantener obligatoriamente la integración oficial documentada en https://docs.wompi.co/docs/colombia/widget-checkout-web/.

El backend DEBE generar la referencia única de la compra, calcular el monto total en centavos COP y generar la firma de integridad SHA-256 con el secreto de Wompi.

El backend DEBE entregar al frontend los parámetros necesarios para abrir el widget.

El widget DEBE procesar el pago del valor total de la compra, incluyendo los conceptos de envío y cargos que correspondan.

El frontend DEBE utilizar el widget oficial de Wompi y NO DEBE capturar directamente datos de tarjetas.

Los secretos de integridad NUNCA DEBEN exponerse en el frontend.

La redirección del navegador NO confirma un pago.

El resultado definitivo DEBE establecerse mediante el webhook validado de Wompi.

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

**Versión**: 2.3.0 | **Ratificada**: 2026-11-28 | **Última modificación**: 2026-11-28
