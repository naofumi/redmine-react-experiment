import { Link } from '@inertiajs/react';
import type { ReactNode } from 'react';

export function Icon({ href, size = 18, rtl = false }: { href: string; size?: number; rtl?: boolean }) {
  return <svg className={`icon-svg s${size}${rtl ? ' icon-rtl' : ''}`} aria-hidden="true"><use href={href} /></svg>;
}

export function Dropdown({ id, label, trigger, children }: {
  id?: string;
  label: string;
  trigger: ReactNode;
  children: ReactNode;
}) {
  return (
    <details id={id} className="dropdown chrome-dropdown" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
    }} onKeyDown={event => {
      if (event.key === 'Escape' && event.currentTarget.open) {
        event.currentTarget.open = false;
        event.currentTarget.querySelector('summary')?.focus();
      }
    }}>
      <summary className="dropdown-trigger" aria-label={label} title={label}>{trigger}</summary>
      <div className="dropdown-content">{children}</div>
    </details>
  );
}

export interface MenuItem {
  name: string;
  label: string;
  href: string | null;
  active: boolean;
  inertia: boolean;
  cssClass: string;
  id: string | null;
  method: string | null;
  target: string | null;
  rel: string | null;
  accessKey: string | null;
  children: MenuItem[];
}

function MenuEntry({ item }: { item: MenuItem }) {
  const options = {
    className: item.cssClass,
    id: item.id ?? undefined,
    accessKey: item.accessKey ?? undefined,
    'aria-current': item.active ? 'page' as const : undefined,
  };

  if (!item.href) {
    return (
      <details className="chrome-menu-children">
        <summary {...options}>{item.label}</summary>
        <Menu items={item.children} className="menu-children visible" />
      </details>
    );
  }

  if (item.method === 'post') {
    const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content;
    return (
      <form method="post" action={item.href} className="chrome-post-link">
        {token && <input type="hidden" name="authenticity_token" value={token} />}
        <button type="submit" {...options}>{item.label}</button>
      </form>
    );
  }

  return item.inertia ? <Link href={item.href} {...options}>{item.label}</Link> : (
    <a href={item.href} {...options} target={item.target ?? undefined} rel={item.rel ?? undefined}>{item.label}</a>
  );
}

export function Menu({ items, className }: { items: MenuItem[]; className?: string }) {
  return (
    <ul className={className}>
      {items.map(item => <li key={item.name}><MenuEntry item={item} /></li>)}
    </ul>
  );
}
