import { merchantHeader, wrap } from './logo-box.js';

// Páginas A5 a tres píxeles por punto. La capa de dibujo usa puntos PDF.
const width = 420;
const height = 595;
const margin = 26;
const usable = width - 2 * margin;
const contentTop = 50;
const contentEnd = height - 46;
const green = '#12563c';
const ink = '#192e27';
const secondary = '#445d54';

function font(size, bold) {
  return (bold ? 'bold ' : '') + size + 'px sans-serif';
}

function layout(context, { text, kind, amount }) {
  const size = kind === 'merchant' ? 20 : kind === 'total' ? 15 : kind === 'heading' ? 13 : 11;
  const bold = ['merchant', 'section', 'total', 'item'].includes(kind);
  const labelFont = font(size, bold);
  const valueFont = font(size, true);
  const measure = value => context.measureText(value).width;
  context.font = valueFont;
  const amountWidth = amount ? measure(amount) : 0;
  const separate = amountWidth > usable * 0.55;
  const limit = !amount || separate ? usable : usable - amountWidth - 12;
  context.font = labelFont;
  const lines = wrap(text, measure, limit).map(label => ({ label, labelFont }));
  if (amount) {
    if (separate) lines.push({});
    Object.assign(lines.at(-1), { amount, valueFont });
  }
  const before = ['total', 'footer', 'section'].includes(kind) ? 12 : kind === 'item' ? 6 : 2;
  const lineHeight = size + 5;
  return { lines, kind, before, lineHeight, space: before + lines.length * lineHeight };
}

export function paginate(context, rows, headerHeight = 0) {
  const blocks = rows.map(row => layout(context, row));
  const pages = [[]];
  let y = contentTop + headerHeight;
  for (const [index, block] of blocks.entries()) {
    const { kind, lines, before, lineHeight, space } = block;
    const keepPair = ['section', 'item', 'merchant'].includes(kind);
    const group = space + (keepPair ? blocks[index + 1]?.space ?? 0 : 0);
    if (y > contentTop && (y + space > contentEnd ||
        (group <= contentEnd - contentTop && y + group > contentEnd))) {
      pages.push([]);
      y = contentTop;
    }
    y += before;
    for (const line of lines) {
      if (y + lineHeight > contentEnd) {
        pages.push([]);
        y = contentTop;
      }
      pages.at(-1).push({ ...line, kind, y });
      y += lineHeight;
    }
  }
  return pages;
}

function draw(context, lines, page, count, logo, header, title) {
  context.fillStyle = '#fff';
  context.fillRect(0, 0, width, height);
  context.textBaseline = 'top';
  function print(text, x, y, color, style, align = 'left') {
    context.font = style;
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(text, x, y, usable);
  }
  context.fillStyle = green;
  context.fillRect(0, 0, width, 5);
  if (header && page === 1) {
    const { box, logoTop, textTop, center } = header;
    context.drawImage(logo, margin, contentTop + logoTop, box.width, box.height);
    header.lines.forEach((line, i) => print(line, margin + center, contentTop + textTop + i * 25,
      green, font(20, true), 'center'));
  } else {
    print('AlPos Sistem', margin, 20, green, font(12, true));
  }
  print(title, width - margin, 22, secondary, font(9, true), 'right');
  for (const { label, labelFont, amount, valueFont, kind, y } of lines) {
    if (kind === 'total') {
      context.fillStyle = '#e0f3e7';
      context.fillRect(margin - 6, y - 5, usable + 12, 26);
    }
    if (kind === 'section') {
      context.fillStyle = '#a9cabb';
      context.fillRect(margin, y - 6, usable, 0.8);
    }
    const color = ['merchant', 'total', 'section'].includes(kind) ? green
      : ['info', 'amount'].includes(kind) ? secondary : ink;
    const centered = ['heading', 'footer'].includes(kind);
    if (label) print(label, centered ? width / 2 : margin, y, color, labelFont, centered ? 'center' : 'left');
    if (amount) print(amount, width - margin, y, kind === 'total' ? green : ink, valueFont, 'right');
  }
  context.fillStyle = '#cedbd5';
  context.fillRect(margin, height - 36, usable, 0.8);
  print('alposistem.com', margin, height - 26, secondary, font(9));
  print('Página ' + page + ' de ' + count, width - margin, height - 26, secondary, font(9), 'right');
}

// PDF con una imagen JPEG por página. Las cadenas de los usuarios solo se dibujan
// en el lienzo y nunca se interpolan en el flujo de comandos ni en el nombre.
export function encodePdf(pageCount, jpeg) {
  const chunks = [];
  const offsets = [0];
  let size = 0;
  function append(part) {
    chunks.push(part);
    size += typeof part === 'string' ? part.length : part.byteLength;
  }
  function object(id, body, bytes) {
    offsets[id] = size;
    append(id + ' 0 obj\n<< ' + body);
    if (bytes) {
      append(' /Length ' + bytes.byteLength + ' >>\nstream\n');
      append(bytes);
      append('\nendstream');
    } else append(' >>');
    append('\nendobj\n');
  }
  append('%PDF-1.4\n%');
  append(Uint8Array.of(255, 255, 255, 255));
  append('\n');
  object(1, '/Type /Catalog /Pages 2 0 R');
  const pageIds = Array.from({ length: pageCount }, (_, i) => 4 + 2 * i);
  object(2, '/Type /Pages /Count ' + pageCount + ' /Kids [' + pageIds.map(id => id + ' 0 R').join(' ') + ']');
  object(3, '', new TextEncoder().encode(`q ${width} 0 0 ${height} 0 0 cm /Image Do Q`));
  pageIds.forEach((id, i) => {
    object(id, `/Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] `
      + `/Resources << /XObject << /Image ${id + 1} 0 R >> >> /Contents 3 0 R`);
    object(id + 1, `/Type /XObject /Subtype /Image /Width ${width * 3} /Height ${height * 3} `
      + '/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode', jpeg(i));
  });
  const start = size;
  append('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
  for (const offset of offsets.slice(1)) append(String(offset).padStart(10, '0') + ' 00000 n \n');
  append(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  return new Blob(chunks, { type: 'application/pdf' });
}

export function receiptFile(rows, id, logo) {
  const canvas = document.createElement('canvas');
  canvas.width = width * 3;
  canvas.height = height * 3;
  const context = canvas.getContext('2d', { alpha: false });
  context.scale(3, 3);
  context.font = font(20, true);
  const header = logo && rows[0]?.kind === 'merchant'
    ? merchantHeader(logo, rows[0].text, text => context.measureText(text).width, usable, 25)
    : null;
  const pages = header ? paginate(context, rows.slice(1), header.height + 6) : paginate(context, rows);
  const title = rows.find(row => row.kind === 'heading')?.text.toUpperCase() ?? 'ALPOS';
  const pdf = encodePdf(pages.length, i => {
    draw(context, pages[i], i + 1, pages.length, logo, header, title);
    const data = canvas.toDataURL('image/jpeg', 0.92);
    if (!data.startsWith('data:image/jpeg;base64,')) throw new Error('Imagen no disponible');
    return Uint8Array.from(atob(data.split(',')[1]), char => char.charCodeAt(0));
  });
  const reference = id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  return new File([pdf], 'Recibo-AlPos-' + reference + '.pdf', { type: pdf.type });
}
