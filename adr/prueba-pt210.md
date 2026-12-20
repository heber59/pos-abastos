# HU-04 · Importes por producto y prueba de impresión

2026-12-20 · Desarrollo y revisión visual · codex/importes-prueba-pt210.
Leídos AGENTS.md, flow.md, pos-desarrollo y pos-revision.

Con varios productos se muestra el importe con la misma función COP del total.
Se retiraron la muestra, la ruta y el enlace del perfil por decisión del usuario. Solo se imprimen comprobantes e informes reales.
Se conserva RawBT en Android y la salida del sistema o PDF como alternativa.
La foto permite distinguir Bluetooth y carga USB. No confirma modelo ni USB de datos.

En apps/web pasaron bun run build y 24 pruebas con bun run test, incluido el
formato de transporte RawBT a 384 puntos y el rechazo de recibos demasiado largos.
Chrome con datos de prueba a 360 px mostró 12.500 y 25.000, total 37.500.
A 1024 px con identificación Android mostró Bluetooth, sistema y PDF.
En escritorio Chrome generó un PDF con la impresión del sistema.
Pendientes evaluación independiente, revisión humana, pruebas físicas de
papel, Bluetooth, iOS y lanzamiento de RawBT desde la aplicación instalada.
No hay confirmación de entrega desde RawBT. Comprobar la salida antes de repetir.
