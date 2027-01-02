import React, { useState } from 'react';
import { useWorkspace } from '../../contexts/WorkspaceContext';
import { useLaunch } from '../../contexts/LaunchContext';
import { Modal } from '../ui/Modal';
import { cadranHref } from '../../lib/safeNext';

export function Footer() {
  const { cockpit } = useLaunch();
  const { requestOpenApp, workspaceSlug } = useWorkspace();
  const [infoModal, setInfoModal] = useState<'legal' | 'privacy' | null>(null);

  return (
    <footer className="bg-[#f5f5f7] px-4 pt-8 pb-28 text-[12px] leading-relaxed text-[#6e6e73] sm:px-6 sm:pb-12">
      <div className="mx-auto max-w-[1024px]">
        <div className="space-y-2.5 border-b border-[#d2d2d7] pb-6">
          <p>1. Simulation financière indicative : les calculs présentés (mensualités, intérêts, taux nominal d’exemple, taux d’effort mensuel) sont modifiables et non contractuels. Ils ne constituent ni une offre de prêt, ni un conseil en crédit, ni une souscription, ni un engagement d’un établissement bancaire. Hors frais de dossier éventuels. Un crédit vous engage et doit être remboursé. Vérifiez vos capacités de remboursement avant de vous engager auprès d’un établissement de crédit habilité.</p>
          <p>2. Application « AIME® » et son agent intelligent « AIME » : les interfaces et workflows illustrent le concept de causalité intelligente appliqué à la préparation d’un mariage. Les données de démonstration peuvent être modifiées, exportées ou complétées librement. Ce site est une création indépendante inspirée du langage de design de l’écosystème numérique contemporain ; il n’est pas affilié à Apple Inc. Apple, iOS et Mac sont des marques d’Apple Inc.</p>
          <p>3. Accessibilité : interface conçue selon les principes WCAG 2.2 (navigation clavier, contrastes ajustables, préférences de réduction de mouvement, alternatives vocales fournies par le navigateur). La lecture vocale dépend du support de synthèse vocale de votre appareil.</p>
        </div>

        <div className="grid grid-cols-2 gap-8 py-7 sm:grid-cols-4">
          <div>
            <p className="mb-2.5 font-semibold text-[#1d1d1f]">Découvrir</p>
            <ul className="space-y-2">
              <li><a href="/mariage" className="hover:underline">Mariage</a></li>
              <li><a href="/famille" className="hover:underline">Famille</a></li>
              <li><a href="/association" className="hover:underline">Association</a></li>
              <li><a href="/entreprise" className="hover:underline">Entreprise</a></li>
              <li><a href={cadranHref()} className="hover:underline">Le cadran</a></li>
              {cockpit.sections.ensemble && <li><a href="/ensemble" className="hover:underline">Manifeste Ensemble</a></li>}
              <li><a href="/disponibilites" className="hover:underline">Disponibilités</a></li>
              
            </ul>
          </div>
          <div>
            <p className="mb-2.5 font-semibold text-[#1d1d1f]">Usages</p>
            <ul className="space-y-2">
              <li><a href="/budget" className="hover:underline">Budget & financement</a></li>
              <li><a href="/causalite" className="hover:underline">Intelligence · causalité</a></li>
              <li><a href="/architecture" className="hover:underline">Architecture</a></li>
              <li><a href="/memoire" className="hover:underline">Mémoire</a></li>
              <li><a href="/espace-personnel" className="hover:underline">Connexion</a></li>
            </ul>
          </div>
          <div>
            <p className="mb-2.5 font-semibold text-[#1d1d1f]">Inclusion</p>
            <ul className="space-y-2">
              <li><a href="/accessibilite" className="hover:underline">Accessibilité</a></li>
              <li><button type="button" onClick={() => requestOpenApp('accessibility')} className="hover:underline">Réglages adaptés</button></li>
              <li><a href={`/?invite=${workspaceSlug}`} target="_blank" rel="noopener noreferrer" className="hover:underline">Vue invité publique ↗</a></li>
            </ul>
          </div>
          <div>
            <p className="mb-2.5 font-semibold text-[#1d1d1f]">Informations</p>
            <ul className="space-y-2">
              <li><button type="button" onClick={() => setInfoModal('legal')} className="text-left hover:underline">Simulation & mentions</button></li>
              <li><button type="button" onClick={() => setInfoModal('privacy')} className="text-left hover:underline">Données & confidentialité</button></li>
                            <li><a href="/participer" className="hover:underline">Contribuer / Signaler</a></li>
              <li><a href="/confidentialite" className="hover:underline">Confidentialité & suppression</a></li>
              <li><a href="/conditions" className="hover:underline">Conditions & caractère expérimental</a></li>
              <li><a href="/admin" className="hover:underline">Cockpit privé</a></li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-3 border-t border-[#d2d2d7] pt-5 sm:flex-row sm:items-center">
          <p>Copyright © 2027 LE MONDE AIME — Tous droits réservés.</p>
          <p>Conçu en France · Pour toutes les générations.</p>
        </div>
      </div>

      <Modal open={infoModal === 'legal'} onClose={() => setInfoModal(null)} title="Simulation de financement & mentions" subtitle="Transparence avant tout." wide>
        <div className="space-y-4 text-[14px] leading-relaxed text-[#424245]">
          <p><strong>Méthode de calcul.</strong> La mensualité constante hors assurance est calculée selon la formule mathématique classique : M = P × r / (1 − (1 + r)^−n), où P est le capital emprunté, r le taux périodique mensuel (TAEG annuel / 12) et n le nombre de mois. L’assurance mensuelle est ensuite ajoutée. En cas de différé partiel, les intérêts courus pendant le différé sont capitalisés et ajoutés au principal.</p>
          <p><strong>Indicateur d’effort.</strong> Le ratio affiché compare la mensualité estimée au revenu net mensuel renseigné. Le seuil de 33 % est un repère de prudence généralement utilisé, et non une garantie d’octroi de crédit.</p>
          <p><strong>Aucun démarchage.</strong> Cette démonstration n’enregistre aucune demande de prêt, ne transmet aucune donnée à un prêteur et ne réalise aucune prospection commerciale.</p>
        </div>
      </Modal>

      <Modal open={infoModal === 'privacy'} onClose={() => setInfoModal(null)} title="Données & confidentialité" subtitle="Ce que stocke cette démonstration, et pourquoi.">
        <div className="space-y-4 text-[14px] leading-relaxed text-[#424245]">
          <p><strong>Stockage selon l’espace.</strong> Dans la démonstration publique isolée, les modifications restent locales en mémoire et ne sont pas persistées après rechargement. Dans un espace personnel connecté, les espaces de travail, postes budgétaires, contacts RSVP, tâches, prestataires, simulations financières, messages échangés avec AIME et métadonnées d’album sont enregistrés dans une base PostgreSQL (Supabase) afin de les retrouver à chaque visite.</p>
          <p><strong>Photos.</strong> Les images importées dans l’app Album sont hébergées dans un espace de stockage dédié au bucket public « album-photos ». N’importez pas de photo dont vous n’avez pas le droit de diffusion.</p>
          <p><strong>Maîtrise.</strong> Chaque ligne est modifiable ou supprimable directement depuis son application dans le bureau. Les exports CSV vous permettent de récupérer vos données hors de la plateforme.</p>
        </div>
      </Modal>
    </footer>
  );
}
