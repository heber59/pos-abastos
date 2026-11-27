# HU-01 · Configurar productos y unidades

## 2026-11-27 · Dominio de catálogo

- Rol: desarrollo de API.
- Rama: `feat/hu-01-productos-formatos`.
- Alcance: [criterios de HU-01](../HU/README.md#hu-01--configurar-productos-y-unidades)
  en las [reglas del dominio](../apps/api/src/modules/catalog/product.ts).
- Siguiente responsable: evaluación independiente.

El producto define su nombre, unidad base y formatos de compra y venta. Se
representan los pesos en gramos y los conteos en unidades. Los factores de
formatos de equivalencia fija se declaran respecto a la unidad base. Un
formato de peso variable requiere el peso total efectivo en gramos, además
de la cantidad registrada de empaques.

El dominio recibe valores decimales inequívocos como texto con punto decimal.
La interfaz convertirá entradas locales como `1,250 kg` y `1.250 g` a
valores canónicos antes de llamar al dominio. Las conversiones usan aritmética
exacta y producen un snapshot serializable con la identificación y el nombre
del formato, unidad base, cantidad declarada, factor aplicado o peso efectivo,
y cantidad normalizada. La edición devuelve una configuración nueva y mantiene
el identificador del producto.

Desarrollo leyó AGENTS.md, flow.md y la skill de desarrollo. La entrega
prepara el catálogo para su exposición y persistencia posteriores.

En `apps/api`, `bun run test` compiló el dominio y pasó las siete [pruebas
unitarias](../apps/api/test/catalog.test.cjs) con Node.js 26.13.1. Las pruebas
verificaron compras y ventas por formato, gramos y kilogramos, unidades por
caja, peso variable, rechazo de entradas inválidas, precisión y conservación
de los valores históricos al editar.

## 2026-11-27 · Evaluación independiente del dominio

- Rol: evaluación independiente.
- Evidencia: `e7e68ca` en `feat/hu-01-productos-formatos`.
- Resultado: aprobado dentro del alcance del dominio, pendiente de revisión humana.

Evaluación aplicó AGENTS.md, flow.md y la skill de revisión. En una copia
limpia de `git archive e7e68ca`, Windows con Node.js 26.13.1 y Bun 1.4.5
ejecutó `bun install --frozen-lockfile` con el mismo hash de `bun.lock`.
`bun run test` compiló y pasó las siete pruebas. Se comprobaron conversiones,
habilitación por operación, cantidades inválidas y exactas, peso efectivo y
conservación del snapshot después de editar. El diff contra `8b775d4` pasó
`git diff --check` y sumó 353 líneas en la entrega de desarrollo.

Siguen pendientes la exposición, la persistencia y la validación de entradas
localizadas en interfaz. Al integrar movimientos con saldo, corresponde
acordar cómo se cambia de unidad base si ya existe historial. El siguiente
responsable es coordinación para presentar el incremento a revisión humana.

## 2026-11-27 · Seguimiento y traspaso de HU-01

- Rol: responsable de HU.
- Evidencia: evaluación independiente del dominio en `b419fbc`.
- Estado de la historia: [en desarrollo](../HU/README.md#hu-01--configurar-productos-y-unidades).

Tras leer AGENTS.md y flow.md, se registra la aprobación técnica del dominio
dentro de su alcance. Coordinación entrega el incremento al usuario para
revisión humana. Desarrollo continúa con la persistencia del catálogo y
traspasa su evidencia al evaluador. Quedan pendientes la exposición con
permisos de administrador y la interfaz. El cierre requiere verificar los
criterios completos y registrar la integración tras la revisión humana.

- [0008 · Servicio de aplicación del catálogo](0008-servicio-catalogo.md)
