'use client';

import { useEffect, useState } from 'react';
import { rawBtIntent } from './thermal';

export function PrintReceipt({ rows, logo }) {
  const [android, setAndroid] = useState(false);
  const [notice, setNotice] = useState('');
  useEffect(() => setAndroid(navigator.userAgentData?.platform === 'Android'
    || /Android/i.test(navigator.userAgent)), []);

  function printSystem() {
    setNotice('');
    try {
      window.print();
    } catch {
      setNotice('La impresión del sistema no está disponible. Descarga el PDF para imprimirlo.');
    }
  }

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
      <button type="button" className="mode-button" onClick={android ? printBluetooth : printSystem}>
        {android ? 'Imprimir por Bluetooth (RawBT)' : 'Imprimir recibo'}
      </button>
      {android && (
        <button type="button" className="mode-button action-link-secondary" onClick={printSystem}>
          Imprimir con el sistema
        </button>
      )}
      {android && <small>RawBT recibe el contenido del recibo. Si no abre, prueba la impresión del sistema o descarga el PDF.</small>}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
