const types = ['image/jpeg', 'image/png', 'image/webp'];
const limit = 65536;

export async function prepareImage(file) {
  if (!(file instanceof File) || !file.size || !types.includes(file.type)) {
    throw new Error('Selecciona una imagen JPEG, PNG o WebP.');
  }
  if (file.size <= limit) return file;

  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No se pudo preparar la imagen.');
    for (const size of [900, 640, 420, 280]) {
      const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.72));
      if (blob && blob.size <= limit && types.includes(blob.type)) {
        return new File([blob], 'producto', { type: blob.type });
      }
    }
    throw new Error('No se pudo reducir la imagen a 64 KiB.');
  } finally {
    bitmap.close();
  }
}
