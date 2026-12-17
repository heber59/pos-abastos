import { logoBox } from './logo-box.js';

// PT-210: 48 mm imprimibles a 8 puntos por milímetro.
const width = 384;
const bytesPerLine = width / 8;
const inset = 6;
const available = width - 2 * inset;

export function wrapText(text, measure) {
  const lines = [];
  let line = '';
  for (const word of text.trim().split(/\s+/)) {
    if (line && measure(line + ' ' + word) > available) {
      lines.push(line);
      line = '';
    }
    if (line) line += ' ';
    for (const character of word) {
      if (measure(line + character) > available) {
        lines.push(line);
        line = '';
      }
      line += character;
    }
  }
  return [...lines, line];
}

function drawTicket(rows, logo) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const measure = value => context.measureText(value).width;
  const commands = [];
  const box = logo && logoBox(logo, 240, 96);
  let y = box ? box.height + 12 : 4;
  for (const { kind, text, amount } of rows) {
    const centered = ['merchant', 'heading', 'footer'].includes(kind);
    const size = kind === 'total' ? 29 : kind === 'merchant' ? 27 : 21;
    const bold = ['merchant', 'total', 'section', 'item'].includes(kind);
    const font = (bold ? 'bold ' : '') + size + 'px sans-serif';
    context.font = font;
    if (['section', 'total', 'footer'].includes(kind)) {
      y += 8;
      commands.push({ rule: true, y });
      y += 8;
    }
    if (kind === 'item') y += 5;
    for (const part of wrapText(text, measure)) {
      commands.push({ text: part, font, align: centered ? 'center' : 'left', y });
      y += size + 6;
    }
    if (amount) {
      context.font = 'bold ' + size + 'px sans-serif';
      const amountWidth = measure(amount);
      if (measure(text) + amountWidth + 12 <= available) y -= size + 6;
      commands.push({ text: amount, font: context.font, align: 'right', y });
      y += size + 6;
    }
    // Evita truncar un comprobante largo en el transporte de Android.
    if (y > 7000) throw new RangeError('Usa impresión del sistema');
  }
  canvas.height = y + 8;
  context.fillStyle = 'white';
  context.fillRect(0, 0, width, canvas.height);
  if (box) context.drawImage(logo, (width - box.width) / 2, 4, box.width, box.height);
  context.fillStyle = 'black';
  context.textBaseline = 'top';
  for (const command of commands) {
    if (command.rule) {
      context.fillRect(inset, command.y, available, 2);
      continue;
    }
    context.font = command.font;
    context.textAlign = command.align;
    const x = command.align === 'center' ? width / 2 : command.align === 'right' ? width - inset : inset;
    context.fillText(command.text, x, command.y, available);
  }
  return context.getImageData(0, 0, width, canvas.height);
}

// ESC/POS GS v 0. La impresora solo recibe píxeles, incluso en nombres con caracteres de control.
export function rasterBytes({ data, height }) {
  const output = [0x1b, 0x40];
  for (let start = 0; start < height; start += 128) {
    const count = Math.min(128, height - start);
    output.push(0x1d, 0x76, 0x30, 0, bytesPerLine, 0, count, 0);
    for (let pixel = start * width; pixel < (start + count) * width; pixel += 8) {
      let byte = 0;
      for (let bit = 0; bit < 8; bit++) {
        const i = (pixel + bit) * 4;
        if (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2] < 160) byte |= 128 >> bit;
      }
      output.push(byte);
    }
  }
  return Uint8Array.from([...output, 10, 10, 10]);
}

export function rawBtIntent(rows, logo) {
  const bytes = rasterBytes(drawTicket(rows, logo));
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return 'intent:base64,' + btoa(binary) + '#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;';
}
