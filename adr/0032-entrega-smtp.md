# 0032 · Entrega SMTP de invitaciones

- Fecha: 2026-12-02.
- Rol: desarrollo.
- Rama: `feat/plataforma-correo-smtp`.

La API lee `POS_PLATFORM_WEB_BASE` como el origen confiable del enlace.
Solo el contenedor de la API recibe las variables SMTP. Configura en el
`.env` local el host, el remitente autorizado y, cuando el servidor las
requiera, las credenciales de autenticación. El modo `starttls` exige
negociar TLS y `implicit` inicia con TLS. La validación de certificado
permanece activa. Si falta el host, la entrega queda deshabilitada.

La invitación se escribe antes de entregar el mensaje y la API comunica
una entrega sin confirmar para que el operador pueda reenviar. La URL
con el token se entrega solo al transporte. PostgreSQL almacena su hash.

Se fija Nodemailer 10.6.3, versión estable, y su declaración de tipos
8.0.2. La API usa las opciones comunes de transporte SMTP y mensaje.
[Publicación oficial](https://github.com/nodemailer/nodemailer/releases/tag/v10.6.3)
y [configuración TLS](https://nodemailer.com/smtp).
