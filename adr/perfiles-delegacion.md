# HU-07 · Delegación de perfiles

2026-12-18 · Desarrollo · codex/perfiles · En revisión

La sesión exige acceso a perfiles. El SQL de creación, edición y baja verifica que el actor siga activo y bloquea su fila durante la escritura. El delegado solo gestiona otros vendedores del negocio con permisos actuales y solicitados contenidos en los suyos. La cuenta principal queda fuera de los destinos. Los perfiles antiguos sin permisos explícitos conservan ventas, clientes y stock.

En apps/api compiló tsc -p tsconfig.json y pasaron aserciones sobre el acceso de principal y perfil antiguo. Se comprobó la sintaxis de test/delegation-postgres.integration.cjs. Queda para evaluación independiente ejecutar node --test test/delegation-postgres.integration.cjs en una base descartable con POS_TEST_DATABASE_URL, ausente localmente.

Coordinación y evaluación · 18 de diciembre. HU-03/07. Leídos AGENTS.md,
flow.md, los Markdown raíz y las skills pos-desarrollo y pos-revision.
El usuario autorizó delegación limitada a los permisos propios. La web
filtra navegación y formularios. La API comprueba cada operación y mantiene
separadas las deudas a proveedores de los préstamos a clientes. Traslados
exige también identidad vinculada y autorización en ambos negocios.
Se mantienen las restricciones de edición de clientes y anulación de ventas
ajenas que ya distinguían al administrador.

Pasaron 46 pruebas de API, 22 web, compilación web y 21 integraciones en
PostgreSQL 19, incluida delegación. Se amplió y repitió catalog-http con
accesos válidos y denegados para las once áreas nuevas. Chrome a 320 px con
datos sintéticos mostró únicamente Ventas y Perfiles en el formulario de
un delegado con esos accesos. Pendiente revisión humana y dispositivos reales.
