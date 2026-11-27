import { Product } from '../catalog/product';

export function createDemoProduct(): Product {
  return Product.create('producto-demo', {
    name: 'Naranja',
    baseUnit: 'g',
    formats: [{
      id: 'caja-demo',
      name: 'Caja de 10 kg',
      purchaseEnabled: true,
      saleEnabled: true,
      kind: 'fixed',
      factorToBase: '10000',
    }],
  });
}
