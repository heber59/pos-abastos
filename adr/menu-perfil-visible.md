# Menú del negocio y perfil visibles en páginas largas

- Fecha: 2026-12-24.
- Estado: revisión humana.

Problema reproducido con el usuario de demostración: a 1920 × 945, el perfil
quedaba en y=1211 en Resumen y y=4288 en Historial porque la fila del grid
crecía con el contenido. El área del negocio en escritorio ahora usa el
alto dinámico de la ventana, descontando la altura real de la cabecera y del
aviso sin conexión con flexbox. La sección de contenido desplaza por separado;
si faltan píxeles para los enlaces del menú, solo ellos desplazan. Los
controles de contraer, perfil y salir de pantalla completa no se encogen.
El modo móvil mantiene el flujo vertical y la impresión no aplica el layout
de pantalla.

Verificación local: 25 tests web y build correctos; navegador con datos
ficticios y perfil visible en Resumen, Historial, Inventario, Devoluciones,
Ventas, Clientes y Perfil, antes y después del desplazamiento, a 1920×945,
1280×720 y 1024×600. También navegación desde historial desplazado a resumen,
contraer/expandir, pantalla completa y prueba móvil 390×844 sin desbordamientos.
No se modificaron API, migraciones, acceso ni datos productivos.

El catálogo operativo ya crea productos por Kilogramo (base gramos, factor
1000, venta habilitada). Los productos de la antigua prueba local se habían
creado con unidad y ninguna presentación. Se creó un negocio ficticio adicional
por kilos con 12 productos y clientes, 60 kg por producto, sin borrar el
negocio previo; los datos de prueba no forman parte del PR.
