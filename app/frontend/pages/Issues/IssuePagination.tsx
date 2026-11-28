import { Link } from '@inertiajs/react';
import { Fragment } from 'react';

interface PageLink {
  text: string;
  href: string | null;
  accessKey: string | null;
}

export interface Pagination {
  previous: PageLink | null;
  next: PageLink | null;
  pages: { number: number; href: string | null }[];
  items: string;
  perPage: { size: number; href: string | null }[];
  perPageBefore: string;
  perPageAfter: string | null;
}

function PageDirection({ direction, link }: { direction: 'previous' | 'next'; link: PageLink }) {
  return (
    <li className={link.href ? `${direction} page` : direction}>
      {link.href
        ? <Link href={link.href} accessKey={link.accessKey ?? undefined}>{link.text}</Link>
        : <span>{link.text}</span>}
    </li>
  );
}

export default function IssuePagination({ previous, next, pages, items, perPage, perPageBefore, perPageAfter }: Pagination) {
  return (
    <span className="pagination">
      <ul className="pages">
        {previous && <PageDirection direction="previous" link={previous} />}
        {pages.map(({ number, href }, index) => (
          <Fragment key={number}>
            {index > 0 && pages[index - 1].number + 1 < number && <li className="spacer"><span>…</span></li>}
            <li className={href ? 'page' : 'current'}>
              {href ? <Link href={href}>{number}</Link> : <span aria-current="page">{number}</span>}
            </li>
          </Fragment>
        ))}
        {next && <PageDirection direction="next" link={next} />}
      </ul>
      <span>
        <span className="items">{items}</span>{' '}
        {perPage.length > 0 && (
          <span className="per-page">
            {perPageBefore}
            {perPage.map(({ size, href }, index) => (
              <Fragment key={size}>
                {index > 0 && ', '}
                {href ? <Link href={href}>{size}</Link> : <span className="selected">{size}</span>}
              </Fragment>
            ))}
            {perPageAfter}
          </span>
        )}
      </span>
    </span>
  );
}
