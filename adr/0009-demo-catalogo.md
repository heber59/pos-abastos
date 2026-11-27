# 0009 · Catálogo editable de demostración

- **Fecha:** 2026-11-27.

- **Rol:** coordinación y desarrollo.
- **HU relacionada:** HU-01.

La [demostración local](0008-demo-integrada.md) añade un recorrido de catálogo
en [localhost:3010/catalogo](http://127.0.0.1:3010/catalogo). Permite listar,
crear y editar productos, su unidad base y sus formatos fijos o de peso
variable. La web utiliza la API NestJS y la API aplica el servicio y las
validaciones del dominio de catálogo.

La API utiliza un repositorio en memoria en el modo demo. Los datos son
ficticios y se pierden al reiniciar la API. La ruta usa el mismo arranque
local y explícito de la primera demostración. Este recorrido queda separado
de las sesiones y del almacenamiento PostgreSQL de la aplicación operativa.

## Verificación

La API compiló y aprobó 21 pruebas unitarias. En un proceso de prueba
separado, la coordinación comprobó el producto inicial, el alta con un
formato fijo y uno de peso variable, la edición a revisión 2 y su lectura
desde el listado. Comprobó el error 400 en un formato de peso variable
asignado a unidades y 409 al editar con una revisión obsoleta.

La evaluación independiente confirmó HTTP 200 y el producto Naranja en
la web local. La instancia de presentación conserva los datos iniciales.
