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
