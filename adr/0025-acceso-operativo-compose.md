# 0025 · Portada y acceso operativo con Compose

- Fecha: 2026-12-01.
- Rol: desarrollo.
- Rama: `fix/compose-acceso-operativo`.
- Estado: evaluado, pendiente de revisión humana.

El servidor de Next.js recibe `POS_OPERATIONAL_API_URL=http://api:3001`
en [Compose](../compose.yaml). La API escucha en la interfaz del contenedor
y permanece accesible solo en la red del proyecto. La web publica en
`127.0.0.1` y usa el mismo origen para la cookie de desarrollo. El puerto
predeterminado es 3000 y `POS_WEB_PORT` mantiene ambos valores alineados
si se usa otro puerto. La cookie HTTPS conserva su comportamiento.

La portada del modo operativo muestra **Sistema a la medida para tu
negocio**. Ofrece iniciar sesión o abrir la caja cuando ya hay sesión válida.
La ruta `/catalogo` sigue disponible en modo demo. El administrador de un
negocio real prepara productos desde la caja.

El [README](../README.md#primera-cuenta) describe cómo crear el primer
administrador con la CLI dentro del contenedor de la API. El Dockerfile ya
incluye el script. La contraseña se entrega por entrada estándar y el
administrador queda en el PostgreSQL del proyecto de Compose.

## Verificación

Se aplicaron AGENTS.md y flow.md. Docker Engine Linux 29.9.3 validó la
configuración, construyó las imágenes e inició los servicios con un
proyecto, volumen y puerto temporales. La CLI de la imagen creó un
administrador ficticio por entrada estándar. Un cliente HTTP recorrió la
portada, envió el formulario de Next.js y conservó la cookie para regresar
a la portada y abrir la caja. También se verificó que `/catalogo` respondiera
404 con Compose operativo. Se retiraron los contenedores, redes y volumen
de la prueba al terminar.

Evaluación independiente repitió desde una copia limpia la validación de
Compose, el build y el arranque con PostgreSQL, API y Next saludables.
La primera cuenta ficticia, el formulario de ingreso y la caja autenticada
funcionaron. `/catalogo` respondió 404 en modo operativo.

UX/UI corrigió el contraste del enlace de ingreso. Chrome comprobó el
enlace y su foco con teclado, a 360 y 768 px en claro y oscuro. El enlace
mantuvo 44 px de altura, contraste mayor a 15:1 y abrió `/acceso`.
