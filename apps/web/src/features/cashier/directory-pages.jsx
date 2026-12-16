import Link from 'next/link';
import styles from './directory-pages.module.css';

export function pageNumber(value) {
  return typeof value === 'string' && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : 1;
}

export function DirectoryPages({ label, page, pages }) {
  if (!pages || pages < 2) return null;
  const first = Math.max(1, Math.min(page - 2, pages - 4));
  function arrow(target, symbol, name) {
    return target < 1 || target > pages
      ? <span aria-hidden="true">{symbol}</span>
      : <Link scroll={false} href={'?pagina=' + target} aria-label={name}>{symbol}</Link>;
  }
  return (
    <nav className={styles.pages} aria-label={'Páginas de ' + label}>
      <small aria-live="polite">Página {page} de {pages}</small>
      {arrow(page - 1, '←', 'Página anterior')}
      {Array.from({ length: Math.min(5, pages) }, (_, i) => first + i).map(number => (
        <Link key={number} scroll={false} href={'?pagina=' + number} aria-label={'Página ' + number}
          aria-current={page === number ? 'page' : undefined}>{number}</Link>
      ))}
      {arrow(page + 1, '→', 'Página siguiente')}
    </nav>
  );
}
