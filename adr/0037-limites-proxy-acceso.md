# 0037. Límites de solicitudes en el proxy de acceso

La configuración NGINX de referencia aplica un presupuesto por IP y ruta a los POST de acceso del personal, del operador y de aceptación de invitaciones. La señal 429 queda en un registro dedicado con fecha y estado. Next y Nest mantienen sus propios controles de credenciales. El proxy recibe tráfico público y entrega solicitudes a la web ligada a la interfaz local.

En NGINX 1.30.8 y Compose aislado, `nginx -t` aceptó los archivos. Una secuencia de 16 POST ficticios a `/acceso` devolvió 3 respuestas 429 y dejó el registro de rechazo. El GET de acceso siguió disponible, el POST de operador conservó su presupuesto separado y caja redirigió al acceso sin limitar la solicitud original. La prueba de límite usó HTTP local y el candidato ya había completado el recorrido HTTPS con certificado de laboratorio. El dominio definitivo requiere su propia verificación HTTPS.
