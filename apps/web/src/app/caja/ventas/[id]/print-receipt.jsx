'use client';

import { useEffect, useState } from 'react';
import { rawBtIntent } from './thermal';

export function PrintReceipt({ rows }) {
  const [android, setAndroid] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => setAndroid(/Android/i.test(navigator.userAgent)), []);

  function printBluetooth() {
    try {
      const url = rawBtIntent(rows);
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
      <details>
        <summary>Configurar impresora de 58 mm</summary>
        <p>En Android, vincula la PT-210 por Bluetooth. Selecciona la impresora en{' '}
          <a href="https://play.google.com/store/apps/details?id=ru.a402d.rawbtprinter"
            target="_blank" rel="noopener noreferrer">RawBT</a> con el perfil ESC/POS de 384 puntos y haz una prueba.
          Al imprimir por Bluetooth, RawBT recibe el contenido del recibo.</p>
        <p>Para imprimir con el sistema, elige el rollo de 58 mm, escala 100 %, sin márgenes, encabezados ni pies de página.</p>
      </details>
    </div>
  );
}
