import React, { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

import type { Editorial } from '../../lib/editorials';

export function EditorialImage({ page, hero = false }: { page: Editorial; hero?: boolean }) {
  return (
    <img src={page.image} alt={page.imageAlt} loading={hero ? 'eager' : 'lazy'}
      fetchPriority={hero ? 'high' : 'auto'} className="absolute inset-0 h-full w-full object-cover"
      style={{ objectPosition: page.focus, viewTransitionName: 'photo-' + page.id }} />
  );
}

export function EditorialSection({ page }: { page: Editorial }) {
  const { id, eyebrow, title, subtitle, cta, href } = page;
  const navigate = useNavigate();
  const finish = useRef<(() => void) | null>(null);
  // Le routeur peut différer le rendu. Attendre la sortie de la section avant la seconde capture.
  useEffect(() => () => finish.current?.(), []);

  function open(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey ||
        !document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        document.documentElement.classList.contains('a11y-reduce-motion')) return;
    event.preventDefault();
    document.startViewTransition(() => new Promise<void>(resolve => {
      const fallback = window.setTimeout(resolve, 750);
      finish.current = () => { window.clearTimeout(fallback); resolve(); };
      navigate(href);
    }));
  }

  return (
    <section id={id} data-editorial-section className="scroll-mt-11 bg-white">
      <div className="mx-auto max-w-[1120px] px-6 pt-16 text-center sm:pt-24">
        <p className="text-[14px] font-semibold uppercase tracking-[0.14em] text-[#0064C8] sm:text-[15px]">{eyebrow}</p>
        <h2 className="sf-headline mx-auto mt-4 max-w-4xl text-[38px] text-[#1d1d1f] sm:text-[58px] lg:text-[68px]">{title}</h2>
        <p className="mx-auto mt-5 max-w-2xl text-[16px] leading-relaxed text-[#6e6e73] sm:text-[19px]">{subtitle}</p>
      </div>
      <div className="editorial-frame relative mt-10 w-full overflow-hidden bg-[#f5f5f7] sm:mt-14">
        <EditorialImage page={page} />
      </div>
      <div className="mx-auto max-w-[1120px] px-6 py-10 text-center sm:py-14">
        <a href={href} onClick={open} className="apple-pill inline-flex items-center gap-3 px-6 py-3.5 text-[15px] font-semibold">
          {cta}<ArrowRight size={17} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
