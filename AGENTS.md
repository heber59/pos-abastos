# Reglas para todos los agentes

Estas reglas se aplican a todo el repositorio y a todos los roles. Cada agente
lee este archivo y [flow.md](flow.md) al recibir una asignación. El coordinador
incluye ambos enlaces al delegar. Cada agente confirma en el traspaso que los
leyó y comunica cualquier instrucción en conflicto antes de continuar.

## Skills de trabajo

Lee la skill que corresponda al asumir el rol o al entrar en una tarea de
dependencias. Incluye sus enlaces al delegar y confirma su lectura al entregar.

- Desarrollo de HU o criterios: [pos-desarrollo](.agents/skills/pos-desarrollo/SKILL.md).
- Evaluación independiente de entregas y PR: [pos-revision](.agents/skills/pos-revision/SKILL.md).
- Selección, actualización o revisión de versiones: [pos-dependencias](.agents/skills/pos-dependencias/SKILL.md).
- Navegación estructural para tareas complejas: [pos-contexto-grafo](.agents/skills/pos-contexto-grafo/SKILL.md).

## Ramas y revisión humana

1. Crea una rama de trabajo desde la base acordada antes de editar. Usa
   `main` como base por defecto. El coordinador puede asignar una rama
   existente para continuar la misma entrega. Usa nombres que identifiquen el
   alcance, como `feat/hu-04-confirmar-venta` o `fix/hu-08-evitar-venta-duplicada`.
2. Haz commits y push únicamente en la rama de trabajo. Si varios agentes
   contribuyen, coordina quién integra sus cambios y en qué orden. Cada commit
   agrupa un cambio coherente y su mensaje explica qué cambió. Añade un cuerpo
   con el motivo o el contexto cuando el título por sí solo sea insuficiente.
3. El agente responsable de la entrega abre el PR hacia la base acordada, con
   un título descriptivo y una descripción de qué hizo y por qué. Incluye las HU
   o criterios cubiertos, los pasos de validación y sus resultados, los
   pendientes y los enlaces al ADR. Para correcciones de la misma entrega,
   actualiza la rama y el PR existentes.
4. Cada PR tiene un máximo de **1.000 líneas cambiadas**. Cuenta las adiciones
   y eliminaciones del diff completo, incluyendo código, pruebas,
   configuración y documentación. Una línea reemplazada cuenta como una
   adición y una eliminación. Comprueba el total con
   `git diff --numstat origin/main...HEAD` cuando la base sea `main`, o con
   la referencia remota de la base acordada. Repite la comprobación al actualizar
   el PR. Si el cambio supera el límite, divídelo en ramas y PR de alcance
   coherente y documenta sus dependencias y orden de revisión.
5. Deja el PR abierto para revisión y decisión del usuario humano. Los agentes
   se abstienen de fusionar, activar la fusión automática o enviar cambios
   directamente a `main`, incluso tras una evaluación técnica favorable.
   El responsable de HU registra la revisión y el resultado de la integración
   antes de cerrar la historia.

## Alcance, evidencia y traspasos

- Lee las fuentes que correspondan a tu rol en [flow.md](flow.md) y trabaja
  dentro de la HU y los criterios asignados. Consulta al usuario si hay que
  cambiar el alcance o definir una regla de negocio.
- Conserva el trabajo de los demás y coordina cualquier cambio en archivos o
  contratos compartidos. Mantén credenciales y datos reales de clientes fuera
  de commits, PR, ADR y evidencias.
- Ejecuta las verificaciones que correspondan al cambio y registra los
  resultados observados y cualquier comprobación pendiente. El evaluador
  valida de forma independiente y UX/UI revisa los cambios visibles.
- Registra decisiones, avances, fallos y traspasos en [adr/](adr/README.md).
  Cada entrega identifica el criterio, la rama o PR, la evidencia, los
  pendientes y quién sigue.
