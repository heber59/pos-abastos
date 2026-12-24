# Roadmap del operador · Configuración por negocio

Propuesta para revisar antes de desarrollar. Afecta a [HU-01 a HU-08](README.md). La primera prueba de éxito será configurar un fruver que venda manzanas por cajas y bandejas y otro que las venda al peso, sin cambiar código ni afectar sus ventas anteriores.

## Punto de partida

El [panel de plataforma](../apps/web/src/app/plataforma/page.jsx) ya permite crear negocios, vincular cuentas, consultar administradores, contar vendedores activos y revisar actividad. La ampliación empezaría en cada fila de **Negocios**, con una acción **Configurar** que conserve siempre visibles el nombre y código del negocio elegido.

El [modelo de producto](../apps/api/src/modules/catalog/product.ts) cuenta unidades o gramos. La entrada de stock acepta unidades o kilogramos y las presentaciones de venta pueden convertir cantidades mediante un factor. Por tanto, vender cajas de contenido fijo ya se puede representar por conteo. Falta permitir al operador configurar esa política por negocio, elegir qué opciones ve el equipo y simular su efecto.

## 1. Ficha de configuración y publicación segura

- Al crear un negocio, ofrecer una plantilla editable de fruver, comercio por unidades o bodega. Al abrir uno existente, partir de su operación actual. Cada plantilla se copia una vez para que las modificaciones posteriores sean independientes.
- Separar la ficha en **Operación**, **Productos y unidades**, **Equipo**, **Comprobantes** e **Historial**. Mostrar los valores vigentes junto a los cambios pendientes.
- Permitir guardar borrador, simular una operación, revisar diferencias y publicar con motivo. Registrar negocio, operador, fecha, versión y valores anteriores y nuevos. Restaurar una versión genera otra publicación y conserva el historial.
- Validar en la API el rol de operador, el negocio destinatario y la versión editada. Si otro operador publicó cambios, exigir volver a comparar. El administrador gestiona las opciones delegadas dentro de los límites publicados. El vendedor conserva sus permisos individuales.

**Prueba de salida.** Guardar un borrador para A deja su caja intacta. Publicarlo cambia solo A, incluso si B comparte administrador. Un vendedor que intente publicar recibe una denegación. Dos publicaciones simultáneas de la misma versión producen un solo cambio.

## 2. Unidades por producto y simulador de stock

Elegir una política predeterminada para productos nuevos y permitir excepciones por producto. La vista previa debe mostrar qué escribe el vendedor, cuánto sale del inventario y cómo se imprime el recibo. Los factores de esta tabla son ejemplos para validar con cada negocio.

| Producto y negocio | Stock inicial | Venta simulada | Resultado esperado |
| --- | --- | --- | --- |
| Manzanas en fruver A | 120 piezas | 1 caja de 24 y 2 bandejas de 6 | Quedan 84 piezas. Caja ofrece solo caja y bandeja |
| Manzanas en fruver B | 10 kg | 1,25 kg | Quedan 8.750 g, mostrados como 8,75 kg |
| Bebidas en tienda C | 48 botellas | 1 paquete de 6 y 2 botellas | Quedan 40 botellas |

- Mantener las compras en la unidad de entrada del producto. En A se ingresan 120 unidades. Las presentaciones se reservan para ventas. Mostrar en el editor la equivalencia de cada presentación y permitir exigir cantidades enteras por empaque.
- Bloquear factores nulos o negativos y combinaciones incompatibles. Si una caja varía de contenido, pedir al responsable decidir si se contará el contenido real o se controlará el empaque por separado. Evitar equivalencias ficticias entre peso y piezas.
- Conservar producto, unidad, presentación, factor y cantidad de cada movimiento. Cambiar una caja de 24 a 20 afecta ventas futuras. Una devolución sobre la venta original usa 24. Bloquear cambios de unidad base con movimientos hasta acordar una migración con conteo físico.

**Prueba de salida.** Reproducir la tabla en API y tablet. Reimprimir una venta anterior tras cambiar el factor y verificar el descuento original. Probar stock insuficiente y un carrito abierto durante la publicación. Ante un cambio incompatible, conservar el carrito y pedir revisión antes de confirmar.

## 3. Operación, acceso y comprobantes

| Opción del operador | Control que se debe verificar |
| --- | --- |
| Habilitar venta rápida | Sin cliente solo se confirma una venta completamente pagada. Se imprime y se omite el correo |
| Activar préstamos de venta y cartera de compras por separado | Toda deuda exige cliente o proveedor según corresponda. Al desactivar nuevas deudas, conservar consulta y abonos de las pendientes |
| Habilitar devoluciones | Exigir venta, motivo y decisión sobre reingreso. Mostrar la nota en el historial y separar la pérdida informativa del reembolso o reposición |
| Delegar funciones al administrador | Los permisos del vendedor se limitan a funciones activas. Validar también las solicitudes directas a la API |
| Configurar comprobantes | Simular impresión de 58 mm y envío por correo. Mostrar si falta configurar el servicio sin revelar credenciales |

**Prueba de salida.** Cambiar de negocio desde la misma cuenta y comprobar que navegación, acciones y API aplican los permisos del destino. Repetir la prueba en una sesión abierta antes de revocar permisos.

## 4. Bodega vinculada y reposición

Conservar la bodega como negocio independiente. Priorizar existencias y alertas de mínimos por producto. El operador habilitaría destinos concretos y equivalencias verificadas entre productos de origen y destino. Compartir administrador por sí solo no autoriza movimientos.

**Prueba de salida.** Con 12 kg de pera en bodega y 3 kg en tienda, trasladar 2 kg a precio cero deja 10 y 5 kg. Ambas partes muestran la misma referencia, autor y fecha. La caja y la deuda quedan iguales. Un reintento no duplica stock. Si falla la recepción, impedir un movimiento parcial. Rechazar destinos ajenos y unidades incompatibles.

Antes de desarrollar, acordar quién autoriza cada extremo, si existe tránsito pendiente de recepción y cómo se transfiere el costo contable cuando el precio cobrado es cero.

## Orden de entrega y piloto

1. Validar con el operador las plantillas, campos delegables y reglas pendientes. Documentar decisiones en ADR y dividir cada fase en criterios del backlog.
2. Publicar primero la ficha versionada y después el simulador en dos negocios de prueba. Comparar inventario, recibos y saldos antes y después de restaurar una configuración.
3. Habilitar cada función de operación cuando su módulo esté disponible. Probar tablet, teclado, ambos temas y reintentos. Para ventas pendientes sin conexión, conservar la versión capturada y señalar conflictos al sincronizar.
4. Pilotar la bodega con una sola tienda. Ampliar destinos tras conciliar cantidades, costos e historial en ambos negocios.

## Control comercial de suscripciones

En revisión: [ADR 0050](../adr/0050-suscripciones-operador.md).
