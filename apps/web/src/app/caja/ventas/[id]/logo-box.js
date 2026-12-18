export function logoBox(logo, maxWidth, maxHeight) {
  const scale = Math.min(maxWidth / logo.naturalWidth, maxHeight / logo.naturalHeight);
  return {
    width: Math.max(1, Math.round(logo.naturalWidth * scale)),
    height: Math.max(1, Math.round(logo.naturalHeight * scale)),
  };
}

export function wrap(text, measure, limit) {
  const lines = [];
  let line = '';
  for (const word of text.trim().split(/\s+/)) {
    if (line && measure(line + ' ' + word) > limit) {
      lines.push(line);
      line = '';
    }
    if (line) line += ' ';
    for (const character of word) {
      if (line && measure(line + character) > limit) {
        lines.push(line);
        line = '';
      }
      line += character;
    }
  }
  return [...lines, line];
}

// Coordenadas en puntos PDF o píxeles de la impresora.
export function merchantHeader(logo, name, measure, available, lineHeight) {
  const box = logoBox(logo, available * .28, lineHeight * 2);
  const left = box.width + Math.round(lineHeight * .5);
  const lines = wrap(name, measure, available - left);
  const textHeight = lines.length * lineHeight;
  const height = Math.max(box.height, textHeight);
  return {
    box, lines, height, center: (available + left) / 2,
    logoTop: (height - box.height) / 2,
    textTop: (height - textHeight) / 2,
  };
}
