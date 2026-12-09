# 0042 · Destino del acceso al negocio

- Fecha: 2026-12-04.
- Alcance: HU-03, inicio de sesión del personal.

En Docker se reprodujo el ingreso permitido de un administrador. La acción de
Next entregó la cookie local y redirigió a la misma ruta del formulario.
Una consulta independiente a Caja con esa cookie confirmó la sesión.

Tras verificar las credenciales del negocio, el ingreso dirige a Caja.
Mi sesión sigue enlazada desde Caja para consultar el rol o dar de alta a
un vendedor autorizado. El operador conserva la plataforma como destino.
