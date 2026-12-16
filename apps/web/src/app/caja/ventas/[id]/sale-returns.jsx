import { randomUUID } from 'node:crypto';
import { cashierData } from '../../../../features/cashier/server';
import { cop, saleDateTime } from '../../values';
import { ReturnForm } from './return-form';

export async function SaleReturns({ token, saleId, sale, administrator, expanded }) {
  const { data, error } = await cashierData('/caja/ventas/' + encodeURIComponent(saleId) + '/devoluciones', { token });
  if (error) return <p role="alert">No se pudieron consultar las devoluciones. {error}</p>;
  if (!administrator && !data.notes.length) return null;
  const lines = sale.lines.map(({ productName, movement }) => ({
    name: productName, sold: movement.normalizedQuantity, unit: movement.baseUnit === 'g' ? 'g' : 'unidades',
  }));
  const id = randomUUID();
  return (
    <section className="demo-card sale-returns">
      <h2>Devoluciones</h2>
      {data.notes.map(note => {
        const { name, unit } = lines[note.line - 1];
        return (
          <article key={note.id}>
            <strong>{name} · {saleDateTime(note.date)}</strong>
            <p>{note.reason}</p>
            <p>Devolvió {note.quantity} {unit} · {note.restock ? 'Regresó al stock' : 'Sin reingreso al stock'}</p>
            {note.discount !== '0'
              ? <p>Descuento {cop(note.discount)} · Deuda reducida {cop(note.credit)} · Reembolso {cop(note.refund)}</p>
              : <p>Se entregaron {note.replacement} {unit} del mismo producto.</p>}
            {administrator && <p>Pérdida informativa {cop(note.loss)}</p>}
          </article>
        );
      })}
      {data.notes.length > 0 && <p><strong>Total ajustado {cop(data.total)}</strong> · Saldo {cop(data.pending)}</p>}
      {administrator && <ReturnForm expanded={expanded} key={id} id={id} lines={lines} saleId={saleId} />}
    </section>
  );
}
