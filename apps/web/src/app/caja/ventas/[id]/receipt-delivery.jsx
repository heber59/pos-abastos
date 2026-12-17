'use client';

import { useEffect, useState } from 'react';
import { PrintReceipt } from './print-receipt';
import { ShareReceipt } from './share-receipt';

export function ReceiptDelivery({ rows, id, src }) {
  const [loaded, setLoaded] = useState(null);
  useEffect(() => {
    if (!src) return;
    let active = true;
    const image = new Image();
    image.src = src;
    image.decode().then(
      () => { if (active) setLoaded({ src, image }); },
      () => { if (active) setLoaded({ src, image: null }); },
    );
    return () => { active = false; };
  }, [src]);

  if (src && loaded?.src !== src) return <p role="status">Preparando recibo…</p>;
  const logo = src ? loaded.image : null;
  return <>
    {src && !logo && <p role="status">El logo no está disponible. Puedes entregar el recibo sin él.</p>}
    <PrintReceipt rows={rows} logo={logo} />
    <ShareReceipt rows={rows} id={id} logo={logo} />
  </>;
}
