# AlPos en tablet, recibos y catálogo

2026-12-16 · Rama `codex/pwa-tablet` sobre `codex/legal-alpos` (#97). En revisión.

## Alcance y decisiones

- HU-01. El administrador confirma el retiro reversible. La migración 037 conserva las referencias y el nombre. Se bloquea el producto durante la validación de existencias y pedidos pendientes. Retiro y restauración registran actor e historial. Las devoluciones que muevan existencias requieren restaurar el producto primero.
- HU-04. El navegador dibuja las líneas del recibo original en páginas A5. El PDF se prepara en memoria antes del toque. El usuario elige destino con Web Share o descarga el archivo. No hay envío automático. La imagen preserva la tipografía y el texto no es seleccionable.
- Instalación. Manifiesto, iconos y ventana independiente desde /acceso. El service worker responde a fallos de navegación con un aviso estático. No persiste datos privados ni reintenta cobros. Las ventas sin conexión de HU-08 quedan pendientes.

## Evidencia y traspaso

Coordinación, catálogo y PDF leyeron AGENTS.md, flow.md y pos-desarrollo. QA independiente leyó AGENTS.md, flow.md y pos-revision.

- API con Bun y PostgreSQL temporal. 43 pruebas unitarias y 20 de integración aprobadas después de corregir la sintaxis de una prueba de catálogo. Web con Bun, 15 aprobadas.
- Docker Compose local en 3410 compiló, migró y levantó los servicios. Acceso, manifiesto, worker e iconos respondieron 200.
- Chrome en 360 y 1024 px sin desbordes en acceso y perfil. Sin errores de instalabilidad. Aviso de desconexión sin datos de sesión. Selector simulado con PDF válido y descarga A5 revisada con Poppler.
- Pendientes de revisión humana y prueba en Android físico por HTTPS. Instalar, abrir desde el icono y comprobar WhatsApp y correo con una venta de prueba. Sin despliegue en producción.
- QA creó un producto sin stock, confirmó su desaparición del catálogo y lo restauró desde Eliminados en la demo local. Sin desbordes a 360 y 1024 px.

## Ajuste de navegación · PR #98

El nombre y la inicial enlazan a /caja/perfil para administradores y vendedores. El perfil reúne los datos, la selección de negocio, la contraseña y el único botón de instalación de AlPos. La flecha contrae únicamente el menú. El icono derecho de la cabecera usa la pantalla completa cuando el navegador la admite.

Se reconstruyó la web de la demo local y pasaron las 15 pruebas web.
QA independiente verificó acceso, perfil, flecha y cabecera a 360 y 1024 px sin desbordes. Chrome permitió entrar y salir de pantalla completa. La emulación móvil bloqueó la solicitud y mostró el aviso previsto. Falta Android físico.
