# 0027 · Alta de negocio e invitación al primer administrador

- Fecha: 2026-12-01.
- Rama: `feat/plataforma-invita-negocio`.
- Siguiente responsable: evaluación independiente.

El [servicio de invitación](../apps/api/src/modules/platform/business-invitation-service.ts)
verifica cada operación con la sesión del operador global. El operador
puede registrar el identificador y el nombre de un negocio nuevo, emitir
la invitación del primer administrador, revocarla o reenviarla. El alta
rechaza identificadores ya conocidos en la plataforma o en membresías
del sistema existente.

La [migración 016](../apps/api/src/database/migrations/016-business-invitations.sql)
conserva el negocio, el operador, el destinatario y un hash SHA-256 del
token aleatorio. Una invitación está vigente si su vencimiento es futuro
y carece de fecha de revocación. Reenviar revoca la última fila sin revocar
e inserta la nueva en la misma transacción. El índice garantiza una sola
invitación sin revocar por negocio.

El servicio entrega el enlace por `InvitationDelivery` después de
confirmar la transacción. Usa un origen configurado y confiable, HTTPS
o HTTP en la dirección local `127.0.0.1` para pruebas. Coloca el
token en el fragmento de la ruta `/invitacion`. Si la entrega falla, la
invitación queda registrada y el llamador recibe un error sin el enlace
ni el mensaje del proveedor. El operador puede reenviarla. Un reenvío
invalida enlaces anteriores aunque lleguen más tarde al destinatario.
La implementación de la interfaz de entrega y su proveedor quedan
pendientes.

El alta y el reenvío comparten el bloqueo por negocio del alta inicial
desde CLI. El futuro consumo de invitación debe volver a comprobar con
ese bloqueo que la invitación siga vigente y que no exista una membresía
del negocio. Así se evita crear un segundo administrador si el CLI
inicializó un negocio después de emitir la invitación. El consumo, la
creación de credenciales y las rutas HTTP quedan para otro incremento.

Se verificaron la instalación congelada, la compilación, 38 pruebas
unitarias y 16 integraciones en PostgreSQL 19.0. La prueba de invitaciones
capturó el mensaje en memoria y comprobó alcance global, alta, código
almacenado solo como hash, vencimiento, reenvío, revocación y fallo de
entrega recuperable. El clúster temporal se detuvo al finalizar.
