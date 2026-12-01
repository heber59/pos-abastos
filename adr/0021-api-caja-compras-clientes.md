# 0021 · API de caja, compras y clientes

- Fecha: 2026-12-01.
- Rol: desarrollo de API.
- Historias: [HU-01](HU-01-seguimiento.md), [HU-02](HU-02-seguimiento.md) y [HU-03](HU-03-seguimiento.md).
- Siguiente responsable: evaluación independiente.

Las rutas operativas de caja derivan el negocio y el rol de la sesión
verificada. Administradores y vendedores pueden consultar productos y stock,
registrar clientes y buscar por cédula exacta. El listado devuelve hasta
100 productos ordenados por identificador y permite continuar con `after`.
La consulta por cédula conserva todas las coincidencias del negocio.

La compra requiere un administrador. El cuerpo incluye clave de operación,
fecha, importe pagado, vencimiento al quedar deuda y líneas con identificadores
del catálogo. El servicio resuelve productos del mismo negocio y confirma
compra y stock en la misma transacción. Una clave duplicada da 409. La lectura
por clave permite comprobar el estado tras un reintento. El instante de
registro UTC se asigna en PostgreSQL.

La venta en efectivo y su configuración se entregan en una rama dependiente.

Se aplicaron AGENTS.md y flow.md. Pasaron 38 pruebas unitarias y 14
integraciones PostgreSQL 19.0. El recorrido HTTP comprobó la compra de 10 kg,
el saldo exacto de 10.000 g, la lectura tras repetir la clave, los permisos
y el aislamiento de productos y clientes. PostgreSQL temporal se detuvo.
