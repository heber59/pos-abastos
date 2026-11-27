'use server';

import { catalogRequest } from '../../features/catalog-demo/api';

export async function saveProduct(id, product) {
  try {
    const item = await catalogRequest(id ? '/' + encodeURIComponent(id) : '', {
      method: id ? 'PUT' : 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(product),
    });
    return { item };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'No se pudo guardar el producto.' };
  }
}
