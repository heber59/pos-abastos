# 0033. Continuidad e integridad de las migraciones PostgreSQL

## Decisión

La lista de migraciones aplicadas debe coincidir con el comienzo de la lista de archivos disponibles. El migrador detecta números duplicados y compara los hashes aplicados antes de ejecutar una migración pendiente. Se conserva el bloqueo por sesión y cada cambio pendiente se ejecuta en su propia transacción.

La migración 019 relaciona cada alta por invitación con el negocio de la invitación y exige importes finitos para compras, ventas y abonos de ventas. Valida también las filas existentes. Si una base existente incumple estas reglas, la migración falla sin aplicar 019. El operador debe revisar y corregir los datos con respaldo antes de reintentar.
