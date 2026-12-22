# 0049 · Contexto estructural y cambios mínimos

- **Fecha:** 2026-12-22.
- **Rol:** desarrollo del flujo de trabajo; no corresponde a una HU funcional.
- **Rama:** `codex/alpos-graphify-agent-workflow`.
- **Estado:** en revisión; integración humana pendiente.

## Decisión

Añadir un índice de código [Graphify](../src/graphify/README.md) y una
[skill de contexto](../.agents/skills/pos-contexto-grafo/SKILL.md) al flujo
de agentes. Consultar relaciones y definiciones antes de explorar cambios
complejos reduce la lectura innecesaria; no sustituye las fuentes, los
criterios ni la revisión independiente. Las skills se cargan según la tarea y
se adopta el enfoque de reutilización y mínima solución de Ponytail sin
sacrificar seguridad, integridad, errores, accesibilidad ni pruebas.

Graphify es una herramienta separada del runtime. Se fija la versión estable
[0.9.132 (PyPI, 20 de diciembre de 2026)](https://pypi.org/project/graphifyy/0.9.132/)
con procedencia verificada por PyPI desde
[Graphify-Labs/graphify](https://github.com/Graphify-Labs/graphify).
Se incluye `tree-sitter-sql==0.3.13` para migraciones. La instalación y la
extracción se comprobaron aisladamente con Python 3.12. El proceso
usa únicamente AST local y los archivos de código permitidos por Git;
no incorpora datos reales ni ejecuta modelos. La huella permite comprobar
vigencia sin volver a construir el índice. No se instala un hook del repositorio
ni una dependencia de producción.

## Evidencia

- Base: `5b84c9ef5c48b528bcb557be7e548685736a4a58` de main; ejecución en copia aislada.
- `python src/graphify/refresh.py`: 317 fuentes, 1.796 nodos, 4.965 aristas;
  informe de Graphify declara **0 tokens** de entrada y salida; ningún
  modelo configurado. Seis archivos no aportan símbolos según el extractor.
- `python src/graphify/refresh.py --check`: índice vigente.
- `graphify def CashSaleService --graph src/graphify/graph.json`:
  `apps/api/src/modules/cashier/cash-sale-service.ts:27`.
- Consulta acotada de `CashSaleService` (700 tokens, profundidad 1): siete
  nodos; referencias de `CashierController`, constructor y método de confirmación.
- `graphify def prevent_sale_rewrite --graph src/graphify/graph.json`:
  `apps/api/src/database/migrations/009-sales.sql:21`.
- Rutas verificadas relativas y sin coincidencias de patrones de credenciales.
  La eficacia real de ahorro de tokens en futuras tareas aún no está medida.

La entrega modifica herramientas y documentación, no código operativo de
AlPos ni producción. El agente evaluador y el usuario humano conservan la
revisión e integración.
