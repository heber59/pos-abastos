# 0034. Credenciales PostgreSQL por servicio

El proyecto Compose usa un clúster PostgreSQL dedicado. El usuario inicial de la imagen ejecuta un servicio de preparación que crea tres roles reservados del POS. La API usa `pos_runtime` para las operaciones de negocio. `pos_migrator` conserva la propiedad del esquema de la aplicación y aplica cambios. El comando de alta y rotación del operador usa `pos_provisioner` y recibe permisos sobre las tablas de credenciales y sesiones del operador.

Para actualizar una instalación existente, conserva `POSTGRES_USER`, `POSTGRES_DB` y `POSTGRES_PASSWORD` del volumen y configura tres contraseñas nuevas y distintas en el `.env` local. Haz respaldo antes de actualizar. Compose espera la preparación de roles y la migración antes de iniciar la API. La preparación cambia la propiedad de las tablas conocidas y conserva sus datos. No la ejecutes en un clúster compartido con otra instalación del POS. Usa `docker compose up --build --force-recreate` cuando cambies las contraseñas de estos tres roles para volver a ejecutar la preparación y reiniciar sus consumidores.

El rol de la API puede consultar y agregar eventos de acceso. Las modificaciones al historial se rechazan por permisos y por el trigger existente. Cualquier migración que agregue tablas o operaciones debe actualizar los permisos explícitos del script `database-roles.mjs`.
