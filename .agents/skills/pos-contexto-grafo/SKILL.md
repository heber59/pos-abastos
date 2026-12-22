---
name: pos-contexto-grafo
description: Localiza dependencias y fuentes del POS Abastos con Graphify antes de cambios complejos, investigaciones de fallos o revisiones entre módulos; limita el contexto y conserva las reglas operativas.
---

# Contexto estructural de AlPos

1. Lee la HU y [flow.md](../../../flow.md); identifica la tarea y sus criterios.
   Consulta [el índice de navegación](../../../src/graphify/README.md).
   Si está disponible, ejecuta la comprobación de vigencia del índice.
2. Si el cambio atraviesa módulos o su impacto no está claro, busca símbolos
   concretos con `graphify def`, `graphify callers`, `graphify tests` o una consulta
   de hasta 800 tokens y profundidad 1–2 específica para la tarea. No leas
   `graph.json` completo ni copies todo el reporte al contexto. Si la
   herramienta falta o el índice no coincide con el código actual, usa
   búsqueda textual acotada y verifica las rutas; regenera según la guía
   cuando corresponda.
3. Las aristas inferidas son hipótesis. Contrasta los archivos y líneas
   pertinentes con el código, la HU, el esquema y los ADR. Para caja y
   ventas, confirma el recorrido desde la API y los efectos en inventario,
   pagos, cartera y persistencia según lo que realmente cambie.
4. Reutiliza componentes, repositorios y contratos existentes antes de añadir
   abstracciones o dependencias. Mantén los permisos, precisión decimal,
   transacciones, idempotencia, historial, accesibilidad y pruebas requeridas.
5. Entrega al evaluador el impacto observado y las pruebas; no trates el
   grafo como sustituto de la evaluación independiente ni de la revisión humana.
