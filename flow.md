# Flujo de trabajo de agentes

Todos los roles leen y aplican [AGENTS.md](AGENTS.md). El coordinador lo
incluye al asignar trabajo y cada agente confirma su lectura al entregar.
Cada entrega usa una rama descriptiva y commits explicativos. El agente
responsable abre un PR que explica qué hizo, comprueba el límite de 1.000 líneas
cambiadas y lo deja para revisión y decisión de integración del usuario humano.

## Roles y contexto

El coordinador incluye las [skills de trabajo](AGENTS.md#skills-de-trabajo)
al asignar una HU, sus criterios o su revisión. Desarrollo y evaluación
aplican la skill de dependencias cuando la entrega incorpora o cambia versiones.

| Rol | Responsabilidad |
| --- | --- |
| Coordinador | Mantiene el [README](README.md) como referencia de la meta y carga el [backlog](HU/README.md) al iniciar y cuando cambie. Ordena el trabajo por dependencias, crea los agentes de desarrollo necesarios y asigna a cada uno una HU o criterios concretos. |
| Desarrollo | Lee la HU asignada, la [arquitectura](arquitectura.md), la [estructura de carpetas](estructura-carpetas.md) y los ADR relacionados antes de empezar. Implementa y comprueba su parte y entrega evidencia al evaluador. |
| Evaluador | Revisa de manera independiente el trabajo recibido. Ejecuta el flujo real y las pruebas que correspondan, compara los resultados con cada criterio de aceptación y documenta lo aprobado, lo fallido y lo que quedó sin verificar. |
| UX/UI | Define con el usuario los fundamentos de diseño y revisa la calidad de las interfaces entregadas. Documenta los hallazgos y confirma las correcciones. |
| Responsable de HU | Mantiene el backlog, registra hallazgos, decide si ajustar una HU o crear otra y es el único rol que cierra historias. |

## Contexto progresivo, Agent Skills y cambios mínimos

- Las skills de repositorio siguen el formato abierto [Agent Skills](https://agentskills.io/):
  una descripción específica y las instrucciones en `SKILL.md`. El coordinador
  elige las pertinentes por tarea y cada agente carga solo esas, con las fuentes
  y los ADR que exijan los criterios. Las reglas de `AGENTS.md` siguen vigentes.
- Para investigar fallos complejos, cambios entre módulos o impacto de un PR,
  usa [pos-contexto-grafo](.agents/skills/pos-contexto-grafo/SKILL.md) antes de
  recorrer archivos. Localiza símbolos con el índice Graphify de
  [src/graphify](src/graphify/README.md) y consultas cortas; verifica lo encontrado
  en el código. No cargues el grafo entero. Si falta la herramienta o el índice
  está obsoleto, usa búsqueda acotada y deja constancia. Regenera tras cambios
  estructurales pertinentes o si una tarea de alto impacto necesita un índice vigente.
- Adoptamos el enfoque de [Ponytail](https://github.com/DietrichGebert/ponytail):
  entender primero, reutilizar lo existente y elegir la solución mínima que
  cumple los criterios. Añade dependencias o abstracciones solo si justificas
  su necesidad. No reduzcas permisos, seguridad, integridad de datos, pruebas,
  manejo de errores ni accesibilidad para ahorrar líneas o tokens.
- El evaluador contrasta fuentes, criterios y pruebas de manera independiente;
  ni el resultado del grafo ni la simplicidad del diff sustituyen la evidencia.
  La aprobación e integración humana y el límite de PR siguen siendo obligatorios.

## Acuerdo de UX/UI

Consultar los [fundamentos de UX/UI e inicio](adr/0003-fundamentos-ux-ui.md)
al diseñar, implementar y evaluar pantallas.

Antes de consolidar pantallas o componentes compartidos, el agente de UX/UI
consulta al usuario y acuerda con él la paleta y sus usos, tipografía, espaciado,
controles básicos y sus estados, accesibilidad y comportamiento según el tamaño
de pantalla. Registra el acuerdo y los pendientes en un ADR. Puede revisar
propuestas mientras espera respuestas y retomar la conversación al surgir
decisiones nuevas. En las entregas revisa recorridos, consistencia, legibilidad,
navegación por teclado y estados de carga, error y operación sin conexión
cuando apliquen.

## Ciclo de una HU

1. **Preparar.** El responsable de HU mantiene el identificador, los criterios de
   aceptación, las dependencias y el estado en el backlog. El coordinador
   distribuye criterios, identifica archivos o interfaces compartidos y ordena
   las integraciones para evitar cambios simultáneos incompatibles.
2. **Desarrollar.** Cada agente trabaja su parte y entrega al evaluador la HU y
   los criterios cubiertos, el diff o commit, los pasos o comandos para verificar,
   los resultados y los pendientes. Registra la entrega en el ADR de seguimiento.
3. **Verificar.** El evaluador comprueba cada criterio en el entorno disponible
   y registra los resultados esperados y observados. UX/UI revisa los cambios
   visibles. Si una comprobación queda bloqueada, se registra el motivo y la
   historia sigue abierta.
4. **Resolver.** Si evaluación o UX/UI encuentran fallos o divergencias,
   reportan al responsable de HU el criterio afectado, cómo observar el problema
   y la evidencia. El responsable devuelve la HU a desarrollo para corrección,
   ajusta sus criterios si hace falta aclararlos o crea una HU enlazada para
   alcance adicional. Consulta al usuario si la decisión cambia el alcance o
   una regla de negocio. El coordinador reasigna el trabajo y se repite la
   verificación. Si el hallazgo incumple un criterio vigente, la HU original
   sigue abierta hasta resolverlo y verificarlo.
5. **Cerrar.** El responsable de HU verifica que todos los criterios tengan
   evidencia favorable y que UX/UI haya aprobado los cambios visibles, cuando
   corresponda. Tras la revisión humana y la integración del PR, actualiza el
   backlog y enlaza el ADR con la evidencia y el cierre.

Estados del backlog: pendiente, en desarrollo, en revisión, requiere cambios,
bloqueada y cerrada.

Cualquier agente puede conversar con otro o consultar al usuario en cualquier
etapa. Cada agente registra en [adr/](adr/README.md) el trabajo que hizo, los
traspasos, las verificaciones, los bloqueos y las decisiones, con fecha, rol,
HU, evidencia y estado. El backlog conserva el estado actual de cada HU.
