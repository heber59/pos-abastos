'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './transfer-photo.module.css';

export function TransferPhoto({ photo, onPhoto, locked }) {
  const video = useRef(null);
  const input = useRef(null);
  const stream = useRef(null);
  const request = useRef(0);
  const [camera, setCamera] = useState('closed');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);

  useEffect(() => () => {
    request.current++;
    stream.current?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function stopCamera() {
    request.current++;
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
    setReady(false);
    setCamera('closed');
  }

  async function openCamera() {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('La cámara requiere una conexión segura y un navegador compatible. Puedes adjuntar una foto.');
      return;
    }
    const current = ++request.current;
    setCamera('opening');
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (request.current !== current || !video.current) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream.current = media;
      video.current.srcObject = media;
      setCamera('open');
    } catch {
      if (request.current !== current) return;
      stopCamera();
      setError('No se pudo acceder a la cámara. Revisa el permiso o adjunta una foto.');
    }
  }

  function takePhoto() {
    const source = video.current;
    if (!source?.videoWidth || !source.videoHeight) return;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1280 / Math.max(source.videoWidth, source.videoHeight));
    canvas.width = Math.round(source.videoWidth * scale);
    canvas.height = Math.round(source.videoHeight * scale);
    const context = canvas.getContext('2d');
    if (!context) {
      setError('No se pudo capturar la foto.');
      return;
    }
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    stopCamera();
    const current = request.current;
    canvas.toBlob((blob) => {
      if (request.current !== current) return;
      if (!blob) {
        setError('No se pudo capturar la foto.');
        return;
      }
      if (input.current) input.current.value = '';
      onPhoto(new File([blob], 'comprobante.jpg', { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.86);
  }

  return (
    <fieldset className={styles.photo} disabled={locked}>
      <legend>Foto del comprobante</legend>
      {camera === 'closed' ? (
        <button type="button" onClick={openCamera}>{photo ? 'Tomar otra foto' : 'Activar cámara'}</button>
      ) : (
        <>
          <video ref={video} className={styles.preview} autoPlay muted playsInline onLoadedData={() => setReady(true)} />
          {camera === 'opening' && <p role="status">Esperando acceso a la cámara…</p>}
          <button type="button" disabled={!ready} onClick={takePhoto}>Tomar foto</button>
          <button type="button" onClick={stopCamera}>Cerrar cámara</button>
        </>
      )}
      {photo && preview && <img className={styles.preview} src={preview} alt="Foto del comprobante capturada" />}
      {error && <p role="alert" className="catalog-error">{error}</p>}
      <label>Adjuntar una foto
        <input ref={input} name="transferPhoto" type="file" accept="image/jpeg,image/png,image/webp" required={!photo}
          onChange={(event) => {
            if (!event.target.files?.length) return;
            onPhoto(null);
            setError('');
            stopCamera();
          }} />
      </label>
      <small>Disponible durante 24 horas.</small>
    </fieldset>
  );
}
