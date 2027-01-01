import React from 'react';
import { EditorialSection } from './EditorialSection';

export function BudgetSection() {
  return (
    <EditorialSection
      id="budget"
      eyebrow="Budget & financement"
      title="Un budget, des choix clairs."
      subtitle="Simulez l’effectif, anticipez les dépenses et comparez les mensualités. Chaque hypothèse est lisible avant toute validation dans votre espace personnel."
      image="/images/album-table.jpg"
      imageAlt="Table de réception dressée avec des chandeliers et des fleurs"
      cta="Découvrir le budget"
      href="/budget"
    />
  );
}
