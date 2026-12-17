'use client';

import { useEffect, useState } from 'react';
import { rawBtIntent } from './thermal';

export function PrintReceipt({ rows, logo }) {
  const [android, setAndroid] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => setAndroid(/Android/i.test(navigator.userAgent)), []);

  function printBluetooth() {
    try {
      const url = rawBtIntent(rows, logo);
      setNotice('Comprueba la salida en la impresora antes de repetir. Si RawBT no abre, revisa la configuración.');
      window.location.href = url;
    } catch {
      setNotice('No se pudo preparar el recibo para RawBT. Usa la impresión del sistema.');
    }
  }

  return (
    <div className="receipt-print">
      <button type="button" className="mode-button" onClick={android ? printBluetooth : () => window.print()}>
        {android ? 'Imprimir por Bluetooth' : 'Imprimir recibo'}
      </button>
      {android && (
        <button type="button" className="mode-button action-link-secondary" onClick={() => window.print()}>
          Imprimir con el sistema
        </button>
      )}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
