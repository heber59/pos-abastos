const types = ['image/jpeg', 'image/png', 'image/webp'];

export async function prepareImage(file, limitKiB = 128) {
  const limit = limitKiB * 1024;
  if (!(file instanceof File) || !file.size || !types.includes(file.type)) {
    throw new Error('Selecciona una imagen JPEG, PNG o WebP.');
  }
  if (file.size <= limit) return file;

  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No se pudo preparar la imagen.');
    for (const size of [900, 640, 420, 280, 192]) {
      const scale = Math.min(1, size / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const type of ['image/webp', 'image/jpeg']) {
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, 0.75))
          .catch(() => null);
        if (blob?.size && blob.size <= limit && types.includes(blob.type)) {
          return new File([blob], 'producto', { type: blob.type });
        }
      }
    }
    throw new Error(`No se pudo reducir la imagen a ${limitKiB} KiB.`);
  } finally {
    bitmap.close();
  }
}
