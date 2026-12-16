// Preferir filas completas y tarjetas casi cuadradas, sin reducir el área táctil.
export function gridColumns(count, width, height) {
  const max = Math.min(count, Math.max(1, Math.floor((width + 8) / 144)));
  let best = max;
  let score = Infinity;
  for (let columns = 1; columns <= max; columns++) {
    const rows = Math.ceil(count / columns);
    const rowHeight = (height - (rows - 1) * 8) / rows;
    if (rowHeight < 112) continue;
    const ratio = (width - (columns - 1) * 8) / columns / rowHeight;
    const cost = Math.abs(Math.log(ratio / 1.08)) + 1.4 * (rows * columns - count) / count;
    if (cost < score) {
      best = columns;
      score = cost;
    }
  }
  return best;
}
