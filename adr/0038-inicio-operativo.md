# 0038 · Inicio operativo del primer cliente

- **Estado:** propuesta para revisión humana.
- **Roles:** coordinación, responsable de HU y UX/UI.
- **Alcance:** [primer cliente](../HU/primer-cliente.md) y
  [acuerdo UX/UI](0003-fundamentos-ux-ui.md).

## Opciones y acceso

El inicio operativo presenta tarjetas para los módulos implementados que la
persona puede usar según su sesión y su negocio. Ventas aparece primero
cuando está disponible. El orden y los permisos se conservan en móvil. Los
módulos pendientes se identifican en el backlog.

Cada opción abre una pantalla operativa. Dentro de ella se muestran acciones
como **Nuevo producto**, **Registrar compra** o **Registrar abono** cuando el
rol permite realizarlas. El catálogo de módulos se incorpora con la aplicación.
El administrador configura los datos del negocio dentro de las pantallas
correspondientes, como medios de pago, destinos y motivos de merma.

La API obtiene el negocio y el rol de la sesión autorizada y comprueba cada
operación. Al abrir una lista sin registros, la web explica qué se puede
hacer y ofrece la acción de creación si la persona tiene permiso. Los fallos
de conexión y los errores de validación se muestran en su propio estado.

## Estado y siguientes incrementos

El recorrido de acceso, preparación de caja y venta simple en efectivo
ya se verificó con PostgreSQL. La evidencia está en el
[ADR 0035](0035-validacion-primer-cliente.md). La propuesta de tarjetas por
permiso permite incorporar las pantallas que falten según los criterios del
primer cliente, entre ellas cartera, mermas y tablero.

Para aceptar cada opción, verificar que un rol autorizado pueda completar el
recorrido desde el inicio, que el guardado pueda recuperarse y que un rol sin
permiso reciba un rechazo de la API.
