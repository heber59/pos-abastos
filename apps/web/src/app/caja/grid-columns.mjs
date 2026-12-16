export function catalogLayout(count, width, requestedPage) {
  const pages = Math.max(1, Math.ceil(count / 9));
  const page = Math.min(pages, Math.max(1, requestedPage));
  const start = (page - 1) * 9;
  const separate = count >= 6 || width < 720;
  const columns = separate ? 3 : 2;
  const rows = Math.max(1, Math.ceil(Math.min(count - start, 9) / columns));
  return { separate, columns, rows, page, pages, start };
}
