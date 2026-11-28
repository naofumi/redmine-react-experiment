import { Head, usePage } from '@inertiajs/react';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { Dropdown, Icon, Menu, type MenuItem } from './ChromeControls';
import ProjectSearch, { SearchForm, type Search } from './ProjectSearch';

interface Account {
  name: string;
  login: string;
  initials: string;
  avatarUrl: string | null;
  avatarClass: string;
}

export interface ProjectChrome {
  appTitle: string;
  projectName: string;
  ancestors: { name: string; href: string }[];
  topMenu: MenuItem[];
  accountMenu: MenuItem[];
  projectMenu: MenuItem[];
  user: Account | null;
  search: Search;
  flash: { kind: string; text: string }[];
  warning: string | null;
  sidebarStorageKey: string;
  footer: { name: string; href: string };
  labels: { general: string; project: string; profile: string; sidebar: string };
  icons: { account: string; collapse: string; expand: string };
}

export default function ProjectLayout({ chrome, title, sidebar, children }: {
  chrome: ProjectChrome;
  title: string;
  sidebar?: ReactNode;
  children: ReactNode;
}) {
  const { user, search, labels, icons } = chrome;
  const [flyout, setFlyout] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(chrome.sidebarStorageKey) === 'hidden';
    } catch {
      return false;
    }
  });
  const { url } = usePage();

  function toggleSidebar() {
    const next = !collapsed;
    setCollapsed(next);
    try {
      window.localStorage.setItem(chrome.sidebarStorageKey, next ? 'hidden' : 'visible');
    } catch {
      // The sidebar can still be toggled when storage is unavailable.
    }
  }

  useEffect(() => setFlyout(false), [url]);
  useEffect(() => {
    document.documentElement.classList.toggle('flyout-is-active', flyout);
    return () => document.documentElement.classList.remove('flyout-is-active');
  }, [flyout]);

  return (
    <div id="wrapper">
      <Head title={[title, chrome.projectName, chrome.appTitle].join(' - ')} />
      {flyout && (
        <aside className="flyout-menu">
          <div className="flyout-menu__search"><SearchForm search={search} mobile /></div>
          <h3>{labels.project}</h3>
          <Menu items={chrome.projectMenu} />
          <h3>{labels.general}</h3>
          <Menu items={chrome.topMenu} />
          {sidebar && <div className="flyout-menu__sidebar">{sidebar}</div>}
          <h3>{labels.profile}</h3>
          <Menu items={chrome.accountMenu} />
        </aside>
      )}
      <nav id="top-menu" className="top-menu" aria-label={labels.general}>
        <div className="top-menu__links"><Menu items={chrome.topMenu} /></div>
        <div className="profile-menu">
          {user ? (
            <Dropdown id="account" label={labels.profile} trigger={
              <>
                {user.avatarUrl ? <img className={`${user.avatarClass} s22`} src={user.avatarUrl} alt="" width="22" height="22" /> :
                  <span className={`${user.avatarClass} s22`} role="img" aria-hidden="true">{user.initials}</span>}
                <Icon href={icons.account} size={14} />
              </>
            }>
              <div className="user-info">
                <span className="user-name">{user.name}</span>{' '}
                <span className="user-login">@{user.login}</span>
              </div>
              <div className="dropdown-divider" />
              <Menu items={chrome.accountMenu} />
            </Dropdown>
          ) : <div id="account" className="top-menu__links"><Menu items={chrome.accountMenu} /></div>}
        </div>
      </nav>
      <header id="header">
        <button type="button" className="mobile-toggle-button" aria-label={labels.general}
          aria-expanded={flyout} onClick={() => setFlyout(!flyout)} />
        <ProjectSearch search={search} projectName={chrome.projectName} />
        <h1>
          {chrome.ancestors.length > 0 && (
            <span className="breadcrumbs">
              {chrome.ancestors.map(project => (
                <Fragment key={project.href}>
                  <a href={project.href}>{project.name}</a><span className="separator"> » </span>
                </Fragment>
              ))}
            </span>
          )}
          <span className="current-project">{chrome.projectName}</span>
        </h1>
        <nav id="main-menu" className="tabs" aria-label={labels.project}><Menu items={chrome.projectMenu} /></nav>
      </header>
      <div id="main" className={sidebar ? `collapsiblesidebar${collapsed ? ' collapsedsidebar' : ''}` : 'nosidebar'}>
        {sidebar && (
          <aside id="sidebar">
            <div id="sidebar-switch-panel">
              <button type="button" id="sidebar-switch-button" aria-label={labels.sidebar} aria-controls="sidebar-wrapper"
                aria-expanded={!collapsed} onClick={toggleSidebar}>
                <Icon href={collapsed ? icons.expand : icons.collapse} size={20} rtl />
              </button>
            </div>
            <div id="sidebar-wrapper">{sidebar}</div>
          </aside>
        )}
        <main id="content">
          {chrome.flash.map(({ kind, text }) => <div key={kind} id={`flash_${kind}`} className={`flash ${kind}`}>{text}</div>)}
          {chrome.warning && <p className="warning">{chrome.warning}</p>}
          {children}
        </main>
      </div>
      <footer id="footer">
        Powered by <a href={chrome.footer.href} target="_blank" rel="noopener">{chrome.footer.name}</a> © 2006-2026 Jean-Philippe Lang
      </footer>
    </div>
  );
}
