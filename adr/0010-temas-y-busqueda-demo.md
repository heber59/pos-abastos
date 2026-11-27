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
La copia de prueba devolvió HTTP 200 en `/catalogo` con el selector, la
búsqueda y los datos leídos de NestJS. La revisión visual en navegador
queda pendiente.
