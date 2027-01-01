import React from 'react';
import { AimeRosace } from '../AimeGuide';
import { Link } from 'react-router-dom';

export function BureauSection() {
  return <section id="bureau" className="scroll-mt-0 bg-[#131217] px-6 py-16 text-center text-white">
    <div id="bureau-interactif" className="mx-auto flex max-w-xl flex-col items-center gap-5">
      <AimeRosace size={116}/>
      <h2 className="text-[30px] font-semibold sm:text-[40px]">Un seul espace, votre cadran.</h2>
      <Link to="/cadran" className="rounded-full bg-white px-6 py-3 font-semibold text-[#131217]">Ouvrir mon cadran</Link>
      <a href="/participer" className="text-sm text-[#b9b6c4] hover:text-white">Partager une remarque</a>
    </div>
  </section>;
}
