import React from 'react';
import { EditorialSection } from './EditorialSection';

export function InclusionSection() {
  return (
    <EditorialSection
      id="accessibilite"
      eyebrow="Transmission et inclusion"
      title="Pour Mamie. Et pour les ados."
      subtitle="Une grand-mère qui découvre l’outil, un adolescent qui va vite : les réglages de confort s’appliquent immédiatement à tout le site et au bureau."
      image="/images/intergenerational.webp"
      imageAlt="Une grand-mère et sa petite-fille sourient en découvrant ensemble une application sur un téléphone"
      cta="Découvrir l’accessibilité"
      href="/accessibilite"
    />
  );
}
