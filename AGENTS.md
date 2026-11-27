# Reglas para todos los agentes

Estas reglas se aplican a todo el repositorio y a todos los roles. Cada agente
lee este archivo y [flow.md](flow.md) al recibir una asignación. El coordinador
incluye ambos enlaces al delegar. Cada agente confirma en el traspaso que los
leyó y comunica cualquier instrucción en conflicto antes de continuar.

## Ramas y revisión humana

1. Crea una rama de trabajo desde la base acordada antes de editar. Usa
   `main` como base por defecto. El coordinador puede asignar una rama
   existente para continuar la misma entrega.
2. Haz commits y push únicamente en la rama de trabajo. Si varios agentes
   contribuyen, coordina quién integra sus cambios y en qué orden.
3. Abre un pull request por entrega hacia la base acordada. Incluye alcance,
   HU o criterios cubiertos, validaciones ejecutadas con su resultado,
   pendientes y enlaces al ADR. Para correcciones de la misma entrega,
   actualiza la rama y el PR existentes.
4. Deja el PR abierto para revisión y decisión del usuario humano. Los agentes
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
