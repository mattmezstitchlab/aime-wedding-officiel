import React from 'react';
import { EditorialSection } from './EditorialSection';

export function ParticipationEditorialSection() {
  return (
    <EditorialSection
      id="participer"
      eyebrow="Votre avis compte"
      title="Et si nous expérimentions ensemble ?"
      subtitle="Du 1er au 17 janvier 2027, dites-nous ce qui fonctionne et ce qui manque. La démarche est participative : chaque message est lu, rien n’est publié automatiquement."
      image="/images/universal-team.webp"
      imageAlt="Un groupe de personnes échange autour d’une tablette pendant un atelier"
      cta="Participer à l’expérimentation"
      href="/participer"
    />
  );
}
