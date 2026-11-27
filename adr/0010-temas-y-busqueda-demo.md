# 0010 · Temas y búsqueda de la demo

- **Fecha:** 2026-11-27.
- **Rol:** coordinación y desarrollo.
- **HU relacionadas:** HU-01 y HU-03.

En el arranque local de la demo, la barra permite previsualizar Neutro,
Mercado, Cielo y Startup. El navegador conserva esta elección y el modo
claro u oscuro de forma independiente. La selección compartida por negocio
se implementará con las sesiones y la configuración operativa.

El catálogo filtra por nombre de producto y de formato, sin distinguir
mayúsculas ni tildes. Conserva el borrador que se está editando y avisa
cuando el filtro queda sin coincidencias.

## Verificación

Se comprobaron las ocho combinaciones de tokens. El contraste mínimo fue
7,26:1 para texto y 6,34:1 para foco. Se comprobó de forma aislada que
el selector guarda y restaura la paleta sin alterar el modo oscuro.
Al reaplicar el cambio sobre `fb236e7` se conservaron el bloqueo del cambio
de unidad con formatos y su alerta. Se compilaron NestJS y Next.js en una
copia temporal después de `bun install --frozen-lockfile` en ambos servicios.
La demo devolvió HTTP 200 en `/catalogo` desde esa copia.

En Chrome a 375 px comprobamos fondos distintos para las cuatro paletas
en ambos modos, la persistencia tras recargar y la ausencia de
desplazamiento horizontal. Los filtros por «CAJÁ DE 10 KG» y «NARÁNJA»
encontraron Naranja. El aviso sin coincidencias conservó el borrador y el
intento de cambiar la unidad mantuvo Gramos y mostró la alerta. La prueba
no registró errores de página.

Desarrollo confirmó la lectura de AGENTS.md, flow.md y las guías locales de
Next.js. La rama `feat/actualiza-paletas-tras-catalogo` queda a cargo de
coordinación para la revisión del PR.

## Evaluación independiente

Desde una copia limpia de `bd5176a` se verificaron instalación congelada,
compilación de ambas aplicaciones y HTTP 200 en el catálogo. En Chrome se
comprobaron las ocho combinaciones, el cambio con teclado, la persistencia
al recargar y la ausencia de desbordamiento a 320 y 1280 px. Los contrastes
mínimos medidos fueron 7,26:1 en el botón, 14,74:1 en texto principal y
7,05:1 en el foco medido sobre la cabecera.

La búsqueda por nombre y formato encontró Naranja con mayúsculas y tildes.
El filtro sin coincidencias conservó el borrador y la alerta al intentar
cambiar la unidad con formatos. Los procesos temporales de prueba se
detuvieron. La evaluación pasa a revisión humana después del PR #19.
