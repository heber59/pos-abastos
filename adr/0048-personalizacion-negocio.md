# 0048 · Personalización por negocio y tamaño de imágenes

17 de diciembre de 2026 · Desarrollo, coordinación y revisión · En revisión
Rama `codex/marca-negocio` · HU-01 y HU-04 · [Acuerdo visual](0003-fundamentos-ux-ui.md)

## Decisión y uso

El operador abre Plataforma → Negocios, despliega el negocio y elige
**Personalizar marca**. Puede editar el nombre visible en menú y recibos,
subir o quitar el logo y previsualizar Neutro, Mercado, Cielo y Startup.
Guardar conserva el identificador y los permisos. Al recargar el portal,
el personal ve la marca de su sesión. La preferencia claro/oscuro sigue
siendo local. Las acciones principales usan el color de la paleta y los
controles secundarios mezclan un 8 % con la superficie.

Esta entrega habilita la edición desde plataforma a petición del usuario.
La API de caja solo consulta la marca del negocio activo. La revisión evita
que dos operadores sobrescriban cambios simultáneos. Si hay conflicto,
recargar y revisar la última versión antes de guardar.

Las fotos de producto y logos admiten 128 KiB tras la compresión. El doble
del límite previo da margen para fotos detalladas. La carga JSON admite
192 KiB por la expansión de base64. Se intenta WebP y JPEG a tamaños
decrecientes. Los comprobantes siguen en 64 KiB. Aplicar la migración
041 antes de habilitar la carga de productos de mayor tamaño.

## Plan propuesto para el operador

1. **Color propio.** Permitir un color de marca hexadecimal, derivar tintes
   claros y oscuros y ofrecer restaurar la paleta inicial. Comprobar contraste
   de texto y foco antes de publicar y mantener los colores de alerta.
2. **Recibos.** Previsualizar logo, contacto y pie opcional en papel y PDF.
   Definir con el negocio qué se conserva al reimprimir una venta histórica.
3. **Menú e inicio.** Dejar ordenar accesos y elegir la primera pantalla por
   rol. Mostrar únicamente módulos permitidos y probar cambios de negocio.
4. **Control de cambios.** Mostrar autor, fecha y diferencias de cada revisión,
   permitir restaurar una versión como revisión nueva y probar concurrencia.

Cada etapa requiere validar la vista móvil y de escritorio, el aislamiento
entre dos negocios y la recuperación de valores por defecto.

## Evidencia y traspaso

- Se leyeron AGENTS.md, flow.md, pos-desarrollo y pos-revision según el rol.
- Compilaciones de API y web correctas. Pasaron 44 pruebas de API y 18 de web.
  La verificación HTTP aislada aceptó 131072 bytes y rechazó 131073.
- Revisión independiente de permisos y UX. Se ajustaron el tinte de regreso,
  la longitud del nombre y la restricción de referencias externas en la vista previa.
- Chrome con API simulada, 375 y 1280 px. Se verificaron las ocho combinaciones
  de modo y paleta sin desbordamiento horizontal, carga de PNG, guardado y
  lectura del logo y Cielo al entrar al negocio.
- Pendiente en un entorno con PostgreSQL descartable ejecutar las integraciones
  de catálogo y plataforma. Aquí faltó POS_TEST_DATABASE_URL y Docker estaba
  detenido. Pendiente revisión visual humana del contraste y decisión de integración.
- Se retiraron las dos guías solicitadas de la raíz y se conservaron los enlaces
  históricos de los ADR a la revisión anterior.
