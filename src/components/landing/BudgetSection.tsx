import React from 'react';
import { AlertTriangle, ArrowUpRight, Download, PiggyBank, ShieldCheck, Wallet } from 'lucide-react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { LoanSimulator } from '../LoanSimulator';
import { downloadCsv, eur } from '../../lib/format';

export function BudgetSection() {
  const { workspace, budgetItems, openCreditSimulator, requestOpenApp } = useWorkspace();
  const planned = budgetItems.reduce((s, b) => s + Number(b.planned), 0);
  const committed = budgetItems.reduce((s, b) => s + Number(b.committed), 0);
  const paid = budgetItems.reduce((s, b) => s + Number(b.paid), 0);
  const total = Number(workspace?.budget_total || planned);
  const remaining = total - committed;
  const over = budgetItems.filter((b) => Number(b.committed) > Number(b.planned));

  return (
    <section id="budget" className="scroll-mt-0 bg-white py-16 sm:py-28">
      <div className="mx-auto max-w-[1024px] px-6 text-center">
        <p className="text-[21px] font-semibold text-emerald-600">Budget & financement</p>
        <h2 className="sf-headline mt-3 text-[40px] text-[#1d1d1f] sm:text-[64px]">
          Tout est simple.
          <br />
          Même les chiffres.
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-[19px] leading-relaxed text-[#6e6e73] sm:text-[23px]">
          Enveloppes claires, acomptes suivis, épargne planifiée. Et si l’écart reste grand : un outil complet de financement à crédit, simulé sans engagement.
        </p>
      </div>

      {/* Bento overview cards */}
      <div className="mx-auto mt-12 grid max-w-[1120px] grid-cols-1 gap-4 px-4 sm:px-6 lg:grid-cols-12">
        <div className="rounded-[32px] bg-[#f5f5f7] p-7 sm:p-9 lg:col-span-5">
          <Wallet className="text-emerald-600" size={30} />
          <h3 className="sf-title mt-4 text-[26px] text-[#1d1d1f]">Une enveloppe.
            <br />La vérité du moment.</h3>
          <p className="mt-2 text-[14px] text-[#6e6e73]">Les chiffres ci-dessous sont lus directement depuis votre espace « {workspace?.name} ».</p>
          <div className="mt-6 space-y-3 rounded-2xl bg-white p-5">
            <div className="flex justify-between text-[14px]"><span className="text-[#6e6e73]">Budget global</span><strong>{eur(total)}</strong></div>
            <div className="flex justify-between text-[14px]"><span className="text-[#6e6e73]">Engagé</span><strong className="text-[#0071e3]">{eur(committed)}</strong></div>
            <div className="flex justify-between text-[14px]"><span className="text-[#6e6e73]">Déjà payé</span><strong className="text-emerald-600">{eur(paid)}</strong></div>
            <div className="flex justify-between border-t border-black/8 pt-3 text-[14px]"><span className="font-medium">Reste disponible</span><strong className={remaining < 0 ? 'text-red-600' : 'text-emerald-600'}>{eur(remaining)}</strong></div>
          </div>
          <button type="button" onClick={() => requestOpenApp('budget')} className="apple-link mt-5 inline-flex items-center gap-1 text-[14px] font-medium">
            Ouvrir l’app Budget <ArrowUpRight size={14} />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:col-span-7 sm:grid-cols-2">
          {[
            { icon: PiggyBank, title: 'Plan d’épargne.', desc: 'Combien mettre de côté chaque mois pour arriver sereinement au jour J.', action: 'Ouvrir l’outil épargne', run: () => requestOpenApp('budget') },
            { icon: ShieldCheck, title: 'Coussin anti-imprévu.', desc: 'Calculez la réserve de sécurité adaptée à votre projet en une seconde.', action: 'Tester la marge', run: () => requestOpenApp('budget') },
            {
              icon: Download,
              title: 'Export CSV natif.',
              desc: 'Vos tableaux s’ouvrent partout : Excel, Numbers, Google Sheets. En un clic.',
              action: 'Télécharger le CSV',
              run: () => downloadCsv('budget-aime.csv', ['Poste', 'Catégorie', 'Prévu', 'Engagé', 'Payé'], budgetItems.map((b) => [b.label, b.category, b.planned, b.committed, b.paid])),
            },
            {
              icon: AlertTriangle,
              title: over.length ? 'Vigilance active.' : 'Aucun dépassement.',
              desc: over.length ? `${over.length} poste(s) dépassent leur enveloppe actuellement. AIME vous alerte.` : 'Chaque poste engagé reste pour l’instant sous son enveloppe prévue.',
              action: 'Voir les postes',
              run: () => requestOpenApp('budget'),
            },
          ].map((c) => (
            <div key={c.title} className="flex flex-col justify-between rounded-[32px] bg-[#f5f5f7] p-7 transition hover:bg-[#efeff3]">
              <div>
                <c.icon size={26} className={c.icon === AlertTriangle && over.length ? 'text-amber-500' : 'text-[#0071e3]'} />
                <h3 className="mt-4 text-[22px] font-semibold tracking-tight text-[#1d1d1f]">{c.title}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#6e6e73]">{c.desc}</p>
              </div>
              <button type="button" onClick={c.run} className="apple-link mt-5 self-start text-[14px] font-medium">
                {c.action} →
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Full credit simulator */}
      <div className="mx-auto mt-8 max-w-[1120px] px-4 sm:px-6">
        <LoanSimulator />
      </div>

      <div className="mt-8 text-center">
        <button type="button" onClick={openCreditSimulator} className="apple-link text-[15px]">
          Retrouver cette simulation dans l’app Budget du bureau →
        </button>
      </div>
    </section>
  );
}
