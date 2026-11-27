# 0009 · Catálogo editable de demostración

- **Fecha:** 2026-11-27.

- **Rol:** coordinación y desarrollo.
- **HU relacionada:** HU-01.

La [demostración local](0008-demo-integrada.md) añade un recorrido de catálogo
en [localhost:3000/catalogo](http://127.0.0.1:3000/catalogo). Permite listar,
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

## Integración sobre main

La rama `feat/catalogo-demo-en-main` parte de `be66a89` e incorpora el commit
`8c05bbc` del PR #17. Conserva el arranque general del [README](../README.md)
y añade los pasos para activar el catálogo. La web usa el puerto 3000 y se
conecta a la API demo en el 3011 mediante `POS_DEMO_API_URL`. La ruta de salud
del arranque normal de la API sigue disponible en el 3001.

La verificación en una copia limpia instaló las dependencias con los
archivos de bloqueo, compiló ambas aplicaciones y pasó las 21 pruebas
unitarias de la API. Con servicios temporales propios en los puertos
3410 y 3411, la web mostró el producto inicial Naranja y una Pera de
prueba creada mediante la API. Ambos procesos de prueba se detuvieron
al finalizar.

## Revisión de edición y avisos

UX/UI detectó que cambiar la unidad base podía convertir un formato de
peso variable o reinterpretar la equivalencia de un formato fijo. El
formulario conserva la unidad y los formatos si el borrador tiene algún
formato. La alerta indica que se deben quitar los formatos y volver a
agregarlos con sus equivalencias después de cambiar la unidad. Esta
restricción corresponde al formulario de la demostración.

Los errores se anuncian como alertas y se distinguen con un icono y una
superficie naranja. Las confirmaciones se anuncian como estados. Los
pares de texto y fondo para alertas tienen contraste de 8,56:1 en claro
y 10,50:1 en oscuro. La web se compiló en una copia temporal después
del ajuste.

La evaluación técnica independiente repitió instalación congelada, compilación
y las 21 pruebas. Verificó por HTTP el alta, la edición y el rechazo de una
revisión obsoleta. UX/UI volvió a probar la corrección en Chrome. Con un formato
fijo y otro variable, el bloqueo preservó la unidad, los tipos y el factor.
Editar el nombre siguió funcionando y el cambio de unidad se habilitó al
retirar todos los formatos. Se verificó el foco con teclado, el contraste en
claro y oscuro y la vista a 320 px. Las comprobaciones usaron procesos locales
propios en puertos alternos, detenidos al terminar.

El responsable de HU confirmó que el ajuste corresponde al formulario demo.
HU-01 sigue en desarrollo para el flujo autorizado y su conexión operativa.
