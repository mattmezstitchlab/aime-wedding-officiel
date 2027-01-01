import React from 'react';
import { ArrowRight } from 'lucide-react';

interface EditorialSectionProps {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  image: string;
  imageAlt: string;
  cta: string;
  href: string;
}

/** Une section de vitrine : un visuel, un message et un seul accès dédié. */
export function EditorialSection({ id, eyebrow, title, subtitle, image, imageAlt, cta, href }: EditorialSectionProps) {
  return (
    <section id={id} data-editorial-section className="scroll-mt-11 bg-white">
      <div className="mx-auto max-w-[1120px] px-6 pt-16 text-center sm:pt-24">
        <p className="text-[14px] font-semibold uppercase tracking-[0.14em] text-[#0064C8] sm:text-[15px]">{eyebrow}</p>
        <h2 className="sf-headline mx-auto mt-4 max-w-4xl text-[38px] text-[#1d1d1f] sm:text-[58px] lg:text-[68px]">{title}</h2>
        <p className="mx-auto mt-5 max-w-2xl text-[16px] leading-relaxed text-[#6e6e73] sm:text-[19px]">{subtitle}</p>
      </div>
      <div className="mt-10 w-full overflow-hidden bg-[#f5f5f7] sm:mt-14">
        <img src={image} alt={imageAlt} loading="lazy" className="block h-[320px] w-full object-cover object-center sm:h-[520px] lg:h-[620px]" />
      </div>
      <div className="mx-auto max-w-[1120px] px-6 py-10 text-center sm:py-14">
        <a href={href} className="apple-pill inline-flex items-center gap-3 px-6 py-3.5 text-[15px] font-semibold">
          {cta}<ArrowRight size={17} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
