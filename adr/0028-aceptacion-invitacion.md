# 0028 · Aceptación de la invitación administrativa

- Fecha: 2026-12-01.
- Rol: desarrollo de API.
- Rama: `feat/plataforma-acepta-invitacion`.
- Siguiente responsable: evaluación independiente.

La [aceptación interna](../apps/api/src/modules/platform/business-invitation-service.ts)
recibe token, usuario y contraseña. Obtiene el negocio del hash de la
invitación. Después de preparar la credencial, comparte el bloqueo de
aprovisionamiento de la CLI y vuelve a comprobar que la invitación siga
vigente y que el negocio carezca de miembros.

La transacción consume la invitación, crea un administrador activo y su
credencial scrypt, y añade un evento de alta asociado a la invitación.
La auditoría distingue el alta por invitación del aprovisionamiento de
PostgreSQL. El servicio devuelve la URL `/acceso` del origen configurado
al aceptar. No devuelve el correo, los identificadores internos ni una
sesión. El nuevo administrador inicia sesión por el flujo existente.

Las interfaces HTTP y web quedan para un incremento posterior.

Pasaron 38 pruebas unitarias y 16 integraciones PostgreSQL. Con datos
ficticios se verificaron la caducidad, la revocación, el reemplazo del
token al reenviar, el uso único concurrente, la reversión al fallar
auditoría y el inicio de sesión del administrador creado.
