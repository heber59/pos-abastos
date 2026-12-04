# 0039. Portada de AlPos Sistem y un solo acceso público

`/acceso` autentica a una persona del negocio si se incluye un identificador. Si el campo se deja vacío, autentica contra la cuenta de operador. Cada envío consulta un solo ámbito y los errores de credenciales tienen el mismo mensaje. El servidor solo emite la cookie que corresponde a la sesión autenticada y elige el destino. El personal conserva su área de sesión y caja. El acceso antiguo de operador redirige al formulario común.

Para cambiar de cuenta desde el formulario público, primero se cierra la sesión activa. El límite del proxy sobre `/acceso` se comparte por IP entre ambos tipos de ingreso. Los controles y permisos de cada API se conservan.

La portada y los metadatos usan AlPos Sistem como marca del producto. El nombre configurable del negocio sigue perteneciendo al comercio. El control de tema conserva la preferencia del dispositivo y la selección local. La tarjeta de contacto se publica sin enlaces hasta que se defina el canal oficial.

La revisión UX verificó la acción única de ingreso y el nombre accesible del botón de tema. Su hallazgo sobre cambio de cuenta se resolvió exigiendo el cierre previo y se separó la ayuda del nombre accesible del campo Negocio. Chrome con HTTPS en Compose aislado comprobó la portada a 360, 390 y 768 px, la preferencia después de recargar, dos administradores y un operador con el mismo usuario, el rechazo cruzado, las cookies correspondientes y los permisos de vendedor.
