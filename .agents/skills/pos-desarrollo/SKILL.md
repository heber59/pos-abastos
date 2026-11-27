---
name: pos-desarrollo
description: Implementa una historia o criterios asignados de POS Abastos teniendo en cuenta el alcance y las reglas operativas de caja, inventario y sincronización.
---

# Desarrollo de POS Abastos

Lee [AGENTS.md](../../../AGENTS.md), el [flujo](../../../flow.md), la
[meta](../../../README.md), la [HU asignada](../../../HU/README.md), la
[arquitectura](../../../arquitectura.md), la
[estructura de carpetas](../../../estructura-carpetas.md) y los ADR relevantes.
Si la entrega incorpora o actualiza dependencias, aplica
[pos-dependencias](../pos-dependencias/SKILL.md).

Trabaja en los criterios asignados y sigue sus dependencias. Si una regla de
negocio está abierta o el trabajo requiere ampliar alcance, eleva la pregunta
al responsable de HU y al usuario según el flujo. Mantén las decisiones y
los traspasos en el ADR de seguimiento.

Al implementar, verifica las reglas que correspondan a la HU:

- Aplica permisos en la API y verifica qué acciones aparecen según el rol.
- Conserva unidades base, factores históricos y precisión de cantidades y
  montos según los criterios de la historia.
- Confirma venta, pagos o saldo y salidas de inventario en una sola operación.
  Verifica que reintentos y confirmaciones duplicadas no repitan efectos.
- Preserva el historial al corregir compras, inventario o ventas. Distingue
  cobros de cartera y ventas al calcular caja, stock y utilidad.
- En ventas sin conexión, conserva lo capturado, identifica el último stock
  conocido y deja visibles los conflictos de sincronización.
- En cambios visibles, aplica el [acuerdo de UX/UI](../../../adr/0003-fundamentos-ux-ui.md)
  y entrega ejemplos verificables en los dispositivos y modos afectados.

Entrega al evaluador la HU, el diff o commit, datos de prueba, pasos para
reproducir y resultados. El agente responsable publica el PR con las reglas
de [AGENTS.md](../../../AGENTS.md), incluido el límite de 1.000 líneas.
