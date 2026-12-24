'use client';

import { useRef, useState } from 'react';

async function thumbnail(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)
    throw new Error('Formato o tamaño');
  const image = await createImageBitmap(file);
  try {
    const side = Math.min(image.width, image.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 256, 256);
    ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 256, 256);
    for (const quality of [.86, .7, .5]) {
      const url = canvas.toDataURL('image/jpeg', quality);
      if (url.length < 75000 && url.startsWith('data:image/jpeg;base64,')) return url;
    }
    throw new Error('Tamaño');
  } finally {
    image.close();
  }
}

export function ProfileEditor({ data, submit, saving }) {
  const picker = useRef(null);
  const [name, setName] = useState(data.name);
  const [description, setDescription] = useState(data.description ?? '');
  const [phone, setPhone] = useState(data.phone ?? '');
  const [photo, setPhoto] = useState(data.photo ?? '');
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const changedPhoto = photo !== (data.photo ?? '');

  async function choose(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    setReading(true);
    setError('');
    try { setPhoto(await thumbnail(file)); }
    catch { setError('No se pudo abrir la foto. Elige un JPG, PNG o WebP de hasta 10 MB.'); }
    finally { setReading(false); }
  }

  return <form action={submit} className="profile-editor">
    <div className="profile-identity">
      <span className="profile-avatar" aria-hidden="true">
        {photo ? <img src={photo} alt="" /> : data.name.slice(0,1).toUpperCase()}
      </span>
      <div>
        <h2>{data.name}</h2>
        <p>@{data.login} · {data.business}</p>
        <input hidden type="file" accept="image/jpeg,image/png,image/webp" ref={picker} onChange={choose} />
        {changedPhoto && <input type="hidden" name="photo" value={photo} />}
        <div className="photo-actions">
          <button type="button" disabled={reading || saving} onClick={() => picker.current.click()}>
            {reading ? 'Preparando…' : photo ? 'Cambiar foto' : 'Añadir foto'}
          </button>
          {photo && <button type="button" disabled={reading || saving} onClick={() => { setPhoto(''); setError(''); }}>Quitar foto</button>}
        </div>
      </div>
    </div>
    {error && <small role="alert">{error}</small>}
    <label>Nombre visible<input name="name" autoComplete="name" required maxLength={64}
      value={name} onChange={event => setName(event.target.value)} /></label>
    <label>Teléfono (opcional)<input name="phone" type="tel" autoComplete="tel" maxLength={32}
      value={phone} onChange={event => setPhone(event.target.value)} /></label>
    <label>Descripción de factura (opcional)
      <textarea name="description" rows={3} maxLength={500} value={description}
        onChange={event => setDescription(event.target.value)} />
      <small>Aparece antes de los productos en las nuevas ventas que confirmes.</small>
    </label>
    {data.email && <small>Correo de recuperación · {data.email}</small>}
    <button className="mode-button" disabled={saving || reading || !name.trim()}>{saving ? 'Guardando…' : 'Guardar cambios'}</button>
  </form>;
}
