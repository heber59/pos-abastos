---
name: pos-revision
description: Evalúa de forma independiente entregas y PR de POS Abastos contra los criterios de aceptación, las reglas del POS y el flujo de revisión humana.
---

# Revisión de POS Abastos

Lee [AGENTS.md](../../../AGENTS.md), el [flujo](../../../flow.md), la
[HU](../../../HU/README.md) y los ADR relacionados. Usa la
[arquitectura](../../../arquitectura.md) y la
[estructura](../../../estructura-carpetas.md) si cambia el diseño técnico.

1. Contrasta cada criterio con el diff y ejecuta el recorrido real en el
   entorno disponible. Registra por criterio lo esperado, lo observado y
   la evidencia. Incluye casos de error, permisos, reintentos o consistencia
   de datos cuando la historia los afecte. Distingue los resultados comprobados
   de los que quedaron pendientes y explica cualquier bloqueo.
2. Revisa que el alcance del PR corresponda a la HU, la rama sea descriptiva,
   los commits expliquen los cambios y el PR detalle qué se hizo, por qué, qué
   se verificó y dónde está el ADR. Suma adiciones y eliminaciones del diff
   completo contra la base remota acordada. Si supera 1.000 líneas, pide
   dividir la entrega en PR revisables y comprobar nuevamente cada diff.
3. Si cambian versiones o dependencias, aplica
   [pos-dependencias](../pos-dependencias/SKILL.md) y verifica la evidencia
   oficial. Si hay cambios visibles, solicita la revisión dedicada de UX/UI
   antes del cierre de la HU.
4. Registra el resultado en el ADR. Reporta los hallazgos al responsable de
   HU con el criterio afectado, pasos de reproducción y evidencia. Repite
   la comprobación tras las correcciones. La integración del PR queda a cargo
   del usuario humano y el cierre de la HU sigue el flujo.
