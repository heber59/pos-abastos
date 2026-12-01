# 0022 · Venta operativa en efectivo

- Fecha: 2026-12-01.
- Rol: desarrollo de API.
- Historia: [HU-04](HU-04-seguimiento.md).
- Siguiente responsable: evaluación independiente.

`GET /caja/efectivo` devuelve el método y destino activos de efectivo o
`{ "available": false }`. El administrador puede enviar `POST /caja/efectivo`
con un objeto vacío para agregar Efectivo y Caja. El servicio conserva la
configuración previa y deja las cuentas inactivas como están.

`POST /caja/ventas` recibe `saleId`, `customerId` y líneas con
`productId`, `formatId`, `quantity`, `unitPrice` y
`effectiveBaseQuantity` cuando corresponda. Confirma el importe total en
la caja configurada. PostgreSQL registra el efectivo localmente, conserva
la fecha de registro UTC y aplica las salidas en la misma transacción.
El servidor resuelve negocio y actor con la sesión y consulta al cliente,
catálogo y configuración desde ese ámbito.

La transacción estabiliza la lectura de configuración y bloquea los
productos ordenados antes de calcular los movimientos. El reintento con
la misma clave, actor y datos devuelve la venta ya confirmada, incluso
si luego cambia la configuración. Una clave usada con datos diferentes
retorna 409. `GET /caja/ventas/:id` permite releer desde el mismo negocio.

Este incremento admite la liquidación total en efectivo en una sola caja.
La interfaz, las imágenes, los abonos y las otras formas de pago van en
entregas separadas.

Pasaron la compilación, 38 pruebas unitarias y 14 integraciones PostgreSQL
19.0 local. El recorrido HTTP habilitó la caja como administrador, registró
una venta de 2,5 kg como vendedor y confirmó saldo de 7.500 g. Se verificaron
el reintento, la colisión de clave, el rechazo por stock insuficiente y el
aislamiento de la relectura. El clúster temporal se apagó.
