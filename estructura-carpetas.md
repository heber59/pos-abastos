# Estructura de carpetas

## Documentación actual

| Ruta | Contenido |
| --- | --- |
| `README.md` | Meta del producto y entradas a la documentación. |
| `HU/README.md` | Backlog, criterios, dependencias y estado de las historias. |
| `flow.md` | Roles, traspasos, revisión y cierre. |
| `AGENTS.md` | Reglas comunes de trabajo, ramas, PR y revisión humana. |
| `.agents/skills/` | Skills de desarrollo POS, revisión, dependencias y contexto estructural. |
| `src/graphify/` | Índice local generado, huella de fuentes y herramienta de navegación para agentes. No se empaqueta en producción. |
| `arquitectura.md` | Componentes, límites y decisiones técnicas vigentes o pendientes. |
| `estructura-carpetas.md` | Ubicación de la documentación y del código. |
| `adr/` | Decisiones, avances, evidencias y seguimiento de las HU. |
| `costos.md` | Estimación de infraestructura. |

## Ubicaciones propuestas para la implementación

| Ruta | Contenido |
| --- | --- |
| `apps/web/src/app/` | Rutas y composición de pantallas de Next.js. |
| `apps/web/src/features/` | Componentes y lógica de interfaz propios de cada área funcional, incluida la captura sin conexión. |
| `apps/web/src/components/ui/` | Componentes visuales compartidos y estilos base acordados con UX/UI. |
| `apps/api/src/modules/` | Módulos NestJS con los controladores, servicios y reglas del dominio correspondiente. |
| `apps/api/src/database/` | Configuración de persistencia y migraciones, según la herramienta elegida. |
| `apps/api/test/` | Pruebas de integración de la API. Las unitarias pueden vivir junto al módulo que comprueban. |
| `infra/` | Archivos de contenedores y despliegue cuando se incorporen. |

Crear cada carpeta al incorporar su primer contenido. Si el framework o el
proyecto requiere otra ubicación, actualizar esta guía y registrar el motivo
en el ADR correspondiente.
