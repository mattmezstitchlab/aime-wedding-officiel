import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Accessibility, ArrowUpRight, ChevronRight, Menu, Search, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { spaceCreatorHref } from '../../lib/safeNext';
import { TRANSVERSAL, UNIVERS } from '../../lib/universes';
import type { AppId } from '../../types';

export function UnMark({ size = 22, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect x="3.5" y="9" width="17" height="14" rx="7" stroke="currentColor" strokeWidth="3.2" />
      <rect x="11.5" y="9" width="17" height="14" rx="7" stroke="currentColor" strokeWidth="3.2" />
    </svg>
  );
}

export function Navbar() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { requestOpenApp } = useWorkspace();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [suiteOpen, setSuiteOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (window.location.pathname !== '/bureau') {
          e.preventDefault();
          setSearchOpen(true);
        }
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setSuiteOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const searchItems = useMemo(() => {
    const base = [
      ...UNIVERS.map((universe) => ({
        label: universe.label,
        desc: `${universe.verb} — ${universe.promise}`,
        run: () => { navigate(universe.href); },
      })),
      ...TRANSVERSAL.map((item) => ({
        label: item.label,
        desc: item.desc,
        run: () => { navigate(item.href); },
      })),
      { label: 'LE MONDE AIME', desc: 'Revenir à l’accueil', run: () => { navigate('/'); } },
      { label: 'Ouvrir mon cadran', desc: 'Bureau radial AIME®', run: () => { window.location.href = 'https://cadran.lemondeaime.com/cadran'; } },
      { label: user ? 'Mon profil' : 'Connexion', desc: 'Créer ou retrouver son profil', run: () => { navigate('/espace-personnel'); } },
      { label: 'Créer mon espace', desc: 'Choisir d’abord un univers, puis nommer l’espace', run: () => { navigate(spaceCreatorHref()); } },
      { label: 'Accessibilité', desc: 'Lecture, contraste et confort', run: () => { navigate('/accessibilite'); } },
    ];
    const appShortcuts: { label: string; appId: AppId }[] = [
      { label: 'App Budget', appId: 'budget' },
      { label: 'App Plan de table', appId: 'seating' },
      { label: 'App Invitations & RSVP', appId: 'contacts' },
      { label: 'App Prestataires', appId: 'vendors' },
      { label: 'App Album', appId: 'album' },
    ];
    appShortcuts.forEach((a) => base.push({ label: a.label, desc: 'Ouvrir dans le cadran', run: () => requestOpenApp(a.appId) }));
    const q = query.trim().toLowerCase();
    return q ? base.filter((i) => `${i.label} ${i.desc}`.toLowerCase().includes(q)) : base.slice(0, 8);
  }, [query, navigate, requestOpenApp, user]);

  const closeMobile = () => setMobileOpen(false);

  return (
    <>
      <header className="fixed top-0 right-0 left-0 z-[70] h-11 border-b border-black/[0.06] bg-white no-print" style={{ backgroundColor: '#FFFFFF' }} data-testid="site-header">
        <div className="mx-auto flex h-full max-w-[1240px] items-center justify-between gap-3 px-4 sm:px-6">
          <a href="/" className="flex shrink-0 items-center gap-2 text-[#1d1d1f]" aria-label="LE MONDE AIME — Retour à l’accueil">
            <UnMark size={21} />
            <span className="hidden text-[15px] font-semibold tracking-tight sm:inline">LE MONDE AIME</span>
          </a>

          <nav className="hidden items-center gap-4 xl:gap-5 lg:flex" aria-label="Navigation principale" data-testid="primary-nav">
            {UNIVERS.map((universe) => (
              <a key={universe.id} href={universe.href} className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#1d1d1f] hover:text-[#0071e3]">
                {universe.label}
              </a>
            ))}
            <div className="relative">
              <button
                type="button"
                className="text-[12px] font-medium text-[#6e6e73] hover:text-[#1d1d1f]"
                aria-expanded={suiteOpen}
                aria-controls="suite-menu"
                onClick={() => setSuiteOpen((open) => !open)}
              >
                Suite
              </button>
              {suiteOpen && (
                <div id="suite-menu" className="absolute top-8 left-1/2 z-[80] w-64 -translate-x-1/2 rounded-2xl bg-white p-2 text-left shadow-xl ring-1 ring-black/10" role="menu">
                  {TRANSVERSAL.map((item) => (
                    <a key={item.label} href={item.href} role="menuitem" onClick={() => setSuiteOpen(false)} className="block rounded-xl px-3 py-2 hover:bg-[#f5f5f7]">
                      <span className="block text-[14px] font-medium text-[#1d1d1f]">{item.label}</span>
                      <span className="block text-[12px] text-[#6e6e73]">{item.desc}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </nav>

          <div className="flex items-center gap-1 sm:gap-2">
            <a href="/accessibilite" className="icon-only flex h-8 w-8 items-center justify-center rounded-full text-[#1d1d1f] hover:bg-black/5" aria-label="Accessibilité">
              <Accessibility size={16} />
            </a>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="icon-only flex h-8 w-8 items-center justify-center rounded-full text-[#1d1d1f] transition hover:bg-black/5"
              aria-label="Rechercher sur le site"
            >
              <Search size={15} />
            </button>
            <a href="/espace-personnel" className="hidden px-2 text-[12px] font-medium text-[#1d1d1f] hover:text-[#0071e3] md:inline">
              {user ? 'Profil' : 'Connexion'}
            </a>
            <a
              href="https://cadran.lemondeaime.com/cadran"
              className="apple-pill hidden px-3.5 py-1.5 text-[12px] sm:inline-flex"
              data-aime-label="Ouvrir mon cadran AIME®"
            >
              Mon cadran
            </a>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="icon-only flex h-8 w-8 items-center justify-center text-[#1d1d1f] lg:hidden"
              aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="absolute top-11 right-0 left-0 max-h-[calc(100svh-44px)] overflow-y-auto border-b border-black/10 bg-white px-6 py-5 shadow-xl lg:hidden" style={{ backgroundColor: '#FFFFFF' }}>
            <nav className="flex flex-col gap-1" aria-label="Navigation mobile">
              {UNIVERS.map((universe) => (
                <a key={universe.id} href={universe.href} onClick={closeMobile} className="rounded-xl px-2 py-2.5 text-[17px] font-semibold uppercase tracking-[0.08em] text-[#1d1d1f] hover:bg-[#f5f5f7]">
                  {universe.label}
                  <span className="mt-0.5 block text-[13px] font-normal normal-case tracking-normal text-[#6e6e73]">{universe.verb}</span>
                </a>
              ))}
              <a href="/espace-personnel" onClick={closeMobile} className="rounded-xl px-2 py-2.5 text-[17px] font-medium">{user ? 'Mon profil' : 'Connexion'}</a>
              <a href={spaceCreatorHref()} onClick={closeMobile} className="rounded-xl px-2 py-2.5 text-[17px] font-medium">Créer mon espace</a>
              <p className="mt-3 px-2 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#6e6e73]">Suite</p>
              {TRANSVERSAL.map((item) => (
                <a key={item.label} href={item.href} onClick={closeMobile} className="rounded-xl px-2 py-2 text-[16px] text-[#1d1d1f] hover:bg-[#f5f5f7]">{item.label}</a>
              ))}
              <a href="https://cadran.lemondeaime.com/cadran" className="apple-pill mt-3 py-3 text-center text-[15px]">Ouvrir mon cadran</a>
            </nav>
          </div>
        )}
      </header>

      {searchOpen && (
        <div className="fixed inset-0 z-[130] flex items-start justify-center bg-black/25 px-4 pt-20 backdrop-blur-sm" data-aime-ignore onClick={() => setSearchOpen(false)}>
          <div className="soft-in w-full max-w-xl overflow-hidden rounded-[26px] bg-white shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Recherche">
            <div className="flex items-center gap-3 border-b border-black/8 px-5 py-4">
              <Search size={20} className="text-[#6e6e73]" />
              <input
                autoFocus
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchItems[0]) {
                    searchItems[0].run();
                    setSearchOpen(false);
                  }
                }}
                placeholder="Mariage, famille, budget, cadran…"
                className="flex-1 text-[17px] text-[#1d1d1f] outline-none placeholder:text-[#86868b]"
              />
              <button type="button" onClick={() => setSearchOpen(false)} className="rounded-full p-1 text-[#6e6e73] hover:bg-black/5" aria-label="Fermer la recherche"><X size={20} /></button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {searchItems.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => { item.run(); setSearchOpen(false); }}
                  className="group flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left hover:bg-[#0071e3] hover:text-white"
                >
                  <div>
                    <p className="text-[14px] font-semibold">{item.label}</p>
                    <p className="text-[12px] text-[#6e6e73] group-hover:text-white/80">{item.desc}</p>
                  </div>
                  {item.label.startsWith('App') ? <ArrowUpRight size={16} /> : <ChevronRight size={16} />}
                </button>
              ))}
              {searchItems.length === 0 && <p className="px-4 py-6 text-center text-[13px] text-[#6e6e73]">Aucun résultat pour « {query} ».</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
