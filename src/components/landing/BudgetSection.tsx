import React from 'react';
import { LoanSimulator } from '../LoanSimulator';
export function BudgetSection() {
 return <section id="budget" className="scroll-mt-14 bg-white py-16 sm:py-24">
   <div className="mx-auto max-w-[920px] px-5 text-center"><h2 className="sf-headline text-[40px] sm:text-[58px]">Un budget, des choix clairs.</h2><p className="mx-auto mt-4 max-w-xl text-lg text-[#6e6e73]">Simulez l’effectif, les dépenses et les fonds disponibles. Comparez les mensualités sans engagement.</p></div>
   <div className="mx-auto mt-10 max-w-[1120px] px-4 sm:px-6"><LoanSimulator /></div>
 </section>;
}
