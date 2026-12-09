# 0043 · Inicio del administrador de negocio

- Fecha: 2026-12-09.
- Alcance: HU-02, HU-03 y resumen inicial de HU-06.

Después de iniciar sesión, el administrador ve las ventas registradas
durante el día de Bogotá y el stock por producto. El servidor deriva el
negocio de la sesión y autoriza el resumen de ventas solo para administración.
El vendedor sigue ingresando a Caja. El acceso de operador sigue en Plataforma.

El inicio reutiliza la preparación de caja para crear productos e ingresar
stock mediante compras. Crear vendedor se mantiene como acción secundaria.
Queda por definir si préstamos se refiere a compras y ventas a crédito con
abonos del alcance actual o a un producto financiero separado.

El menú lateral reúne Ventas, Resumen, Productos, Inventario y Medios de
pago. Productos reúne el alta y las fotos. Inventario registra compras y
enlaza las existencias del resumen. Medios de pago incluye la activación
de efectivo. En pantallas estrechas el menú se coloca encima del contenido.

## Acciones de Mi negocio

- Fecha: 2026-12-09.
- Rol: UX/UI y desarrollo.
- Estado: para revisión.

El estilo general de enlaces de contenido asignaba a Nueva venta el color del
texto de página encima del fondo del botón. En Neutro el contraste resultante
era de 1,16:1 en claro y 1,12:1 en oscuro.

Nueva venta usa el botón sólido del tema. Crear producto e Ingresar stock
comparten su forma y sombra suave, con fondo de superficie y borde visible.
Las tres acciones conservan la semántica de enlace, el foco visible y una
altura mínima de 44 px. En pantallas angostas se apilan a todo el ancho.

La compilación web pasó. La revisión de los valores CSS para los cuatro
temas en ambos modos dio mínimos de 7,26:1 para el texto de la acción
principal, 14,74:1 para el texto de las secundarias, 7,38:1 para el borde
secundario y 6,34:1 para el foco sobre el fondo de página.
