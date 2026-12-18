'use client';

import { useEffect, useState } from 'react';
import { receiptFile } from './receipt-pdf';

export function ShareReceipt({ rows, id, logo }) {
  const [prepared, setPrepared] = useState(null);
  const [notice, setNotice] = useState('');
  const [sharing, setSharing] = useState(false);

  // Preparar la copia antes del toque conserva la activación que requiere Web Share.
  useEffect(() => {
    let url;
    setNotice('');
    try {
      const file = receiptFile(rows, id, logo);
      url = URL.createObjectURL(file);
      const native = Boolean(navigator.share && navigator.canShare?.({ files: [file] }));
      setPrepared({ rows, file, url, native });
    } catch {
      setPrepared({ rows, error: true });
    }
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [rows, id, logo]);

  if (prepared?.rows !== rows) return <p role="status">Preparando PDF…</p>;
  if (prepared.error) return <p role="alert">No se pudo crear el PDF. Prueba la impresión del sistema.</p>;

  async function share() {
    setSharing(true);
    setNotice('');
    try {
      await navigator.share({ files: [prepared.file], title: rows.find(row => row.kind === 'heading')?.text || 'AlPos' });
    } catch (error) {
      if (error.name !== 'AbortError') setNotice('No se pudo compartir. Descarga el PDF y adjúntalo en tu aplicación.');
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="receipt-print">
      {prepared.native && <button type="button" className="mode-button" disabled={sharing} onClick={share}>
        Compartir PDF
      </button>}
      <a className="mode-button action-link action-link-secondary" href={prepared.url} download={prepared.file.name}>
        Descargar PDF
      </a>
      {!prepared.native && <small>Descarga el PDF para adjuntarlo en WhatsApp o en tu correo.</small>}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
