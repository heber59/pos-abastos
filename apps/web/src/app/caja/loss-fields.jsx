export function LossFields({ unit }) {
  return (
    <>
      <label>Merma opcional ({unit === 'kg' ? 'kg' : 'unidades'})
        <input name="loss" inputMode="decimal" placeholder="0" />
      </label>
      <label>Destino de la merma
        <select name="destination">
          <option value="discard">Producto perdido</option>
          <option value="donate">Banco de alimentos</option>
        </select>
      </label>
      <small>Solo ingresa al stock la cantidad aprovechable. El valor de la compra se conserva.</small>
    </>
  );
}
