export function logoBox(logo, maxWidth, maxHeight) {
  const scale = Math.min(maxWidth / logo.naturalWidth, maxHeight / logo.naturalHeight);
  return {
    width: Math.max(1, Math.round(logo.naturalWidth * scale)),
    height: Math.max(1, Math.round(logo.naturalHeight * scale)),
  };
}
