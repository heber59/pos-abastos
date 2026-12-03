# 0029 · Auditoría de accesos

- Fecha: 2026-12-02.
- Rama: `feat/plataforma-auditoria`.
- Siguiente responsable: evaluación independiente.

La [migración 018](../apps/api/src/database/migrations/018-access-audit.sql)
crea una bitácora de solo inserción. Cada evento identifica el tipo de actor,
el instante UTC, la acción de iniciar sesión, el recurso sesión y el resultado.
El evento concedido al personal incorpora el identificador interno de la persona
y el negocio de la membresía verificada. Los rechazos se registran sin los
identificadores declarados en la solicitud. La tabla usa columnas tipadas y
carece de campos para contraseñas, correos, tokens o metadatos libres.

El acceso de personal en `POST /acceso/sesion` y la fachada interna
`PlatformAccessService.signIn` registran un evento por resultado evaluado.
Si falla la escritura de auditoría se revierte también la emisión de sesión.
Una solicitud mal formada o limitada antes de verificar credenciales queda
fuera de este registro. El futuro controlador de plataforma debe usar la
fachada y aplicar límites de intentos antes de invocarla.

La consulta interna resuelve un token global vigente. Admite filtro por
identificador de negocio y cursor exclusivo por identificador de evento,
en orden descendente. El cursor se usa con el mismo filtro de la página
anterior. Las sesiones de personal carecen de acceso a esta consulta.

Pasaron instalación congelada, compilación, 38 pruebas unitarias y 16
integraciones con PostgreSQL 19.0 en un clúster temporal propio. La prueba
HTTP usa dos negocios ficticios y comprueba acceso, filtros, cursor,
revocación del operador, inmutabilidad y reversión de la sesión si falla
la inserción de auditoría. El clúster se detuvo al finalizar.
