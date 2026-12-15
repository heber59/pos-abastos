# 0046 · Acceso común y negocios del administrador

2026-12-14 · HU-03 · Desarrollo y coordinación · `codex/acceso-negocios` desde main.

El formulario común sustituye al enlace de operador. Sin código de negocio se comprueba
primero la credencial de plataforma y después la del personal. Un código explícito restringe
la búsqueda al negocio indicado. Solo se emite una sesión y un evento por intento.
Se mantienen las cookies separadas, el control de intentos y la API privada de plataforma.

El operador puede desplegar cada negocio, consultar su número de vendedores activos
y crear otra sucursal con una cuenta administrativa existente. Se registra en una transacción
sin reenviar contraseñas ni crear invitaciones. El alta por invitación sigue disponible.
La asignación se realiza por identidad de origen incluso al partir de una sucursal.
El selector de cabecera ya existente resuelve los permisos de cada membresía.

Desarrollo y coordinación leyeron AGENTS.md, flow.md y pos-desarrollo. Se retiraron la
variante de formulario, el campo oculto y la elección de API por parte del cliente.
La primera corrida local falló al conectar antes del arranque de PostgreSQL. Con el
servidor listo pasaron platform-http y business-invitations en PostgreSQL 19, incluidos
conteo, roles, carreras y cambio a una tercera sucursal. Pendiente revisión UX e integración humana.
