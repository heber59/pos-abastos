# Perfil editable y navegación en tablet

2026-12-16 · codex/perfil-foto sobre codex/pwa-tablet (#98). En revisión humana.

## Criterios y decisiones

- El personal autenticado modifica su propio nombre visible, teléfono y foto. Los dos últimos son opcionales. La misma cuenta conserva su perfil entre negocios vinculados. El login y el correo de recuperación no cambian desde este formulario.
- La vista previa recorta el centro a 256 × 256 y genera un JPEG local. Solo al guardar se envía la miniatura. El servidor valida estructura, dimensiones y límite de 55 KiB sin decodificar los píxeles. La migración 038 y los permisos permiten actualizar ambos campos. Al quitar la foto vuelve la inicial.
- La barra autenticada ocupa el ancho disponible. Los controles se alinean a la derecha. La flecha lateral circular mantiene un área táctil de 44 px y respeta la preferencia de movimiento reducido.
- Coordinación y API leyeron AGENTS.md, flow.md y pos-desarrollo. La revisión independiente aplica pos-revision y el acuerdo de UX/UI del ADR 0003.

## Evidencia

Docker Compose reconstruyó la demo en 3410. Pasaron 43 pruebas de API, 20 de integración en PostgreSQL temporal y 15 web. La prueba de cuenta vinculada valida cambios, eliminación, conservación de campos omitidos y rechazo de entradas inválidas.

Pendientes de revisión humana y comprobación en tablet física. No se desplegó en producción.
QA confirmó guardado y eliminación tras recarga con una imagen de prueba. Se restauraron los datos originales. Chrome sin desbordes en 48 combinaciones de 360, 1024 y 1920 px, menú abierto y cerrado, cuatro paletas y dos modos emulados.
