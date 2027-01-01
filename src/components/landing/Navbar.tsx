import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, ChevronRight, Menu, Search, X } from 'lucide-react';
import { useLaunch } from '../../contexts/LaunchContext';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import type { AppId } from '../../types';

const NAV_LINKS = [
  { label: 'Vue d’ensemble', href: '/' },
  { label: 'Causalité', href: '/causalite', section: 'causality' },
  { label: 'Budget', href: '/budget', section: 'budget' },
  { label: 'Accessibilité', href: '/accessibilite', section: 'inclusion' },
  { label: 'Participer', href: '/participer', section: 'participation' },
] as const;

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
  const { cockpit } = useLaunch();
  const links = useMemo(
    () => NAV_LINKS.filter((link) => ('section' in link ? cockpit.sections[link.section] : true)),
    [cockpit.sections]
  );
  const { requestOpenApp, setNewWorkspaceModalOpen } = useWorkspace();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        // Let OS handle Spotlight when inside /bureau
        if (window.location.pathname !== '/bureau') {
          e.preventDefault();
          setSearchOpen(true);
        }
      }
      if (e.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const searchItems = useMemo(() => {
    const base = [
      ...links.map((l) => ({ label: l.label, desc: l.href === '/' ? 'Revenir à l’accueil' : `Ouvrir ${l.label}`, run: () => { navigate(l.href); } })),
      { label: 'Ouvrir mon cadran', desc: 'Bureau radial AIME®', run: () => { window.location.href = 'https://cadran.lemondeaime.com/cadran'; } },
      { label: 'Simuler un financement', desc: 'Mensualité, taux nominal, durée et amortissement', run: () => { navigate('/budget'); } },
      { label: 'Créer mon espace', desc: 'Espace personnel (ouverture progressive)', run: () => setNewWorkspaceModalOpen(true) },
      { label: 'Disponibilités des fonctions', desc: 'Voir ce qui est ouvert aujourd’hui', run: () => { window.location.href = '/disponibilites'; } },
    ];
    const appShortcuts: { label: string; appId: AppId }[] = [
      { label: 'App Budget & enveloppes', appId: 'budget' },
      { label: 'App Plan de table', appId: 'seating' },
      { label: 'App Invitations & RSVP', appId: 'contacts' },
      { label: 'App Prestataires & briefs', appId: 'vendors' },
      { label: 'App Album partagé', appId: 'album' },
    ];
    appShortcuts.forEach((a) => base.push({ label: a.label, desc: 'Ouvrir dans le cadran', run: () => requestOpenApp(a.appId) }));
    const q = query.trim().toLowerCase();
    return q ? base.filter((i) => `${i.label} ${i.desc}`.toLowerCase().includes(q)) : base.slice(0, 7);
  }, [query, navigate, requestOpenApp, setNewWorkspaceModalOpen, links]);

  return (
    <>
      {/* Global Apple-like nav */}
      <header className="fixed top-0 right-0 left-0 z-[70] h-11 border-b border-black/[0.06] bg-white no-print" style={{ backgroundColor: '#FFFFFF', backdropFilter: 'none', WebkitBackdropFilter: 'none' }} data-testid="site-header">
        <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between px-4 sm:px-6">
          <a href="/" className="flex items-center gap-2 text-[#1d1d1f]" aria-label="LE MONDE AIME — Retour à l’accueil">
            <UnMark size={21} />
            <span className="text-[16px] font-semibold tracking-tight">LE MONDE AIME</span>
          </a>

          <nav className="hidden items-center gap-4 whitespace-nowrap xl:gap-6 2xl:gap-7 lg:flex" aria-label="Navigation principale">
            {links.map((l) => (
              <a key={l.href} href={l.href} className="whitespace-nowrap text-[12px] font-normal text-[#1d1d1f]/90 transition hover:text-[#0071e3]">
                {l.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="icon-only flex h-8 w-8 items-center justify-center rounded-full text-[#1d1d1f] transition hover:bg-black/5"
              aria-label="Rechercher sur le site"
            >
              <Search size={15} />
            </button>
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
          <div className="absolute top-11 right-0 left-0 border-b border-black/10 bg-white px-6 py-5 shadow-xl lg:hidden" style={{ backgroundColor: '#FFFFFF', backdropFilter: 'none', WebkitBackdropFilter: 'none' }}>
            <nav className="flex flex-col gap-1" aria-label="Navigation mobile">
              {links.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-2 py-2.5 text-[17px] font-medium text-[#1d1d1f] hover:bg-[#f5f5f7]"
                >
                  {l.label}
                </a>
              ))}
              <a href="https://cadran.lemondeaime.com/cadran" className="apple-pill mt-3 py-3 text-center text-[15px]">
                Ouvrir mon cadran
              </a>
              <button type="button" onClick={() => { setMobileOpen(false); setNewWorkspaceModalOpen(true); }} className="mt-2 rounded-full bg-[#f5f5f7] py-3 text-[14px] font-medium text-[#1d1d1f]">
                Créer mon espace
              </button>
            </nav>
          </div>
        )}
      </header>

      {/* Search modal */}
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
                placeholder="Rechercher une fonctionnalité, une app, un mode…"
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
                  {item.label.startsWith('App') || item.label.startsWith('Ouvrir le bureau') ? <ArrowUpRight size={16} /> : <ChevronRight size={16} />}
                </button>
              ))}
              {searchItems.length === 0 && <p className="px-4 py-6 text-center text-[13px] text-[#6e6e73]">Aucun résultat pour « {query} ». Essayez « budget », « crédit » ou « invité ».</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
