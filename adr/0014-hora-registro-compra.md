# 0014 · Hora de registro de compras

- **Fecha:** 2026-11-28.
- **Rol:** desarrollo de API.
- **HU relacionada:** HU-02.
- **Rama:** `feat/primer-cliente-hora-registro-compra`.

El servidor de base de datos asigna el instante de inserción mediante
`clock_timestamp()`. La migración 008 crea primero una columna
`timestamptz` que admite nulos y aplica después el valor predeterminado.
Así preserva las compras existentes sin inferir una hora a partir de
su fecha operativa. El repositorio devuelve el instante en UTC con
microsegundos. El campo acompaña la compra y sus entradas en la
transacción existente.

Se comprobó que una compra anterior conserva fecha, importes y líneas
y devuelve `registeredAt: null`. Para una compra nueva, el instante
devuelto se verifica entre dos lecturas del reloj de PostgreSQL con
precisión de microsegundos y un desfase de sesión distinto de UTC.
También se comprobó la reversión y se repitieron las pruebas de
confirmación, inventario y compras de solo inserción.

Pasaron la instalación congelada, la compilación, 24 pruebas unitarias
y 7 integraciones contra PostgreSQL 19.0. El clúster temporal se detuvo.
Evaluación independiente recibe la entrega. La hora efectiva y su
presentación quedan pendientes de la definición del negocio.

## Evaluación independiente

El 2026-11-28, desde una copia limpia de `cadcc86`, la instalación
congelada conservó `bun.lock`. Pasaron la compilación, 24 pruebas unitarias
y siete integraciones en un PostgreSQL 19.0 local aislado que se detuvo
al terminar.

Se verificó que el valor anterior a la migración sigue en `null` y que el
nuevo instante corresponde al reloj del servidor, con microsegundos y en UTC
incluso con otra zona de sesión. Se preservaron la fecha operativa, los datos
previos y la prohibición de reescritura. La prueba confirmó que un rollback
revierte la inserción completa. Se aprueba el alcance de hora de registro
para revisión humana. La hora efectiva sigue pendiente.
