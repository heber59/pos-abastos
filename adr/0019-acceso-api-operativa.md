# 0019 · API privada de acceso del personal

- Fecha: 2026-11-30.
- Rol: desarrollo de API.
- Rama: `feat/hu-03-api-acceso-operativo`.
- Historias: [HU-03](HU-03-seguimiento.md) y [HU-01](HU-01-seguimiento.md).
- Siguiente responsable: evaluación independiente.

El [módulo operativo](../apps/api/src/operational-app.module.ts) usa los
parámetros PostgreSQL del entorno cuando se configura `PGHOST`. Mantiene
el modo de salud sin base y el módulo de demostración por separado. El
arranque nativo conserva la interfaz local. En Compose la API queda en
las redes privadas del proyecto.

- `POST /acceso/sesion` recibe `businessId`, `login` y `password`. Devuelve
  un token opaco con ocho horas de vigencia. Un acceso rechazado recibe
  un mensaje genérico.
- `GET /acceso/sesion` devuelve el negocio, la identidad y el rol vigentes.
  `DELETE /acceso/sesion` revoca el token en PostgreSQL.
- `POST /acceso/vendedores` recibe `login` y `password` y exige una sesión
  administrativa activa. El alta toma el negocio y el actor de la sesión.

Las rutas que requieren sesión reciben `Authorization: Bearer` para uso
entre servidores o en localhost. La respuesta de inicio es la única que
incluye el token. Se usa `Cache-Control: no-store` en las respuestas de acceso.
Se reutilizan [el aprovisionamiento local](0018-credenciales-personal.md)
y [las sesiones revocables](0016-sesiones-personal.md).

Antes de derivar contraseñas se admiten cinco intentos por minuto por
negocio y usuario normalizado y cuatro derivaciones simultáneas por proceso.
El mapa tiene un máximo de 2.048 claves. Este límite resguarda una sola
instancia. El servidor web y su cookie HTTP-only van en otra entrega.

## Verificación

Se aplicaron AGENTS.md, flow.md y la skill de desarrollo. Pasaron la
compilación, 38 pruebas unitarias y 14 integraciones en PostgreSQL 19.0.
El recorrido HTTP en un clúster temporal propio comprobó el aprovisionamiento
interno, inicio de administrador, alta e inicio de vendedor, permisos,
aislamiento de negocios, catálogo, revocación, mensajes de acceso
genéricos, ausencia de caché y la respuesta 429 al exceder el límite. Las aplicaciones y el
clúster temporal se cerraron al terminar.

### Evaluación independiente

El 2026-11-30, desde una copia limpia de 7a27d30, la instalación congelada
conservó el archivo de bloqueo y pasaron la compilación, 38 pruebas unitarias
y 14 integraciones con PostgreSQL 19.0 local. La integración HTTP verificó
el acceso de administrador, el alta y acceso de vendedor, la denegación por
rol, la revocación, la ausencia de caché y el límite de intentos. El contexto
del alta procede de la sesión y el cuerpo se limita a usuario y contraseña.
El clúster aislado se detuvo al terminar.
