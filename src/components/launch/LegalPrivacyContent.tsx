import React from 'react';

export function LegalPrivacyContent({ compact = false }: { compact?: boolean }) {
  return (
    <div className="space-y-6 text-left text-[13.5px] leading-relaxed text-[#424245]">
      <div className="rounded-2xl bg-amber-50 px-4 py-3.5 text-[13px] text-amber-950 ring-1 ring-amber-200/60" role="note">
        <strong>Informations légales à compléter par l’éditeur avant la mise en production finale :</strong> raison sociale ou nom complet du responsable de l’éditeur, forme juridique, adresse postale, numéro d’immatriculation le cas échéant, adresse e-mail de contact RGPD et nom du directeur de publication. Ces coordonnées ne sont pas inventées dans ce livrable.
      </div>

      <div>
        <h3 className="text-[16px] font-semibold text-[#1d1d1f]">1. Éditeur et direction de la publication</h3>
        <p className="mt-1.5">Application : AIME® — Expérimentation publique. Éditeur responsable : [à compléter par le porteur du projet]. Directeur de la publication : [à compléter]. Contact public : [adresse e-mail à compléter].</p>
      </div>

      <div>
        <h3 className="text-[16px] font-semibold text-[#1d1d1f]">2. Hébergement technique</h3>
        <p className="mt-1.5">Hébergement applicatif prévu : Vercel Inc. (fonctions serverless et diffusion web), avec déclinaison préparée pour Cloudflare Pages / Workers (option documentée dans l’export). Base de données PostgreSQL et authentification : Supabase Inc. Les lieux exacts d’hébergement et les régions de projet doivent être confirmés par l’éditeur dans ses consoles d’administration.</p>
      </div>

      <div>
        <h3 className="text-[16px] font-semibold text-[#1d1d1f]">3. Données personnelles collectées et finalités</h3>
        <ul className="mt-2 list-disc space-y-1.5 pl-5">
          <li><strong>Formulaire de contribution, suggestion ou signalement :</strong> type, catégorie, titre, message, prénom ou pseudo public facultatif, consentement de publication, adresse e-mail facultative. L’e-mail et le message complet servent uniquement à la lecture et à la modération par l’équipe ; ils ne sont jamais exposés par l’API publique.</li>
          <li><strong>Publication :</strong> seuls un résumé rédigé ou validé lors de la modération, le titre et le pseudo (ou « Anonyme ») peuvent apparaître publiquement, et uniquement si le consentement a été coché. Les signalements ne sont jamais publiés.</li>
          <li><strong>Données techniques locales :</strong> le navigateur conserve localement des préférences d’interface (taille du texte, contraste, dernier espace ouvert) via <code>localStorage</code>. Aucun cookie publicitaire tiers n’est ajouté par AIME®.</li>
          <li><strong>Administration :</strong> l’identifiant technique du modérateur (<code>moderated_by</code>) est conservé pour la traçabilité des décisions de modération.</li>
        </ul>
      </div>

      {!compact && (
        <div>
          <h3 className="text-[16px] font-semibold text-[#1d1d1f]">4. Bases légales, durées de conservation et droits</h3>
          <p className="mt-1.5"><strong>Bases légales :</strong> consentement de la personne pour l’envoi du formulaire et la publication d’un résumé (article 6.1.a du RGPD) ; intérêt légitime de sécurisation et de modération de l’expérimentation (article 6.1.f).</p>
          <p className="mt-2"><strong>Conservation :</strong> les contributions et signalements sont conservés pendant l’expérimentation et archivés (statut « archivé ») plutôt que supprimés afin de garantir la traçabilité ; le passage entre les phases 1, 2 et 3 ne supprime aucun compte ni aucune contribution. L’éditeur doit fixer une durée maximale de conservation (par exemple 12 à 24 mois après la clôture de l’expérimentation) et appliquer les purges correspondantes.</p>
          <p className="mt-2"><strong>Vos droits :</strong> droit d’accès, de rectification, d’opposition et de suppression des données vous concernant en contactant l’adresse de l’éditeur indiquée ci-dessus [à compléter], en précisant la référence (numéro) de votre contribution si vous l’avez conservée. Vous pouvez retirer votre consentement de publication à tout moment : l’entrée sera retirée de la page publique sans être confondue avec un effacement de la trace de modération.</p>
        </div>
      )}

      <div>
        <h3 className="text-[16px] font-semibold text-[#1d1d1f]">5. Sécurité, RLS et séparation démonstration / réel</h3>
        <p className="mt-1.5">La clé de service Supabase (<code>SUPABASE_SERVICE_ROLE_KEY</code>) n’est jamais placée dans le code du navigateur. Les activations de fonctionnalités et l’administration sont contrôlées côté serveur. Les tables de lancement disposent de politiques de sécurité au niveau des lignes (RLS) interdisant la lecture directe des retours privés. Les espaces de démonstration préchargés sont isolés des futurs espaces personnels réels, qui exigent une authentification serveur vérifiée.</p>
      </div>

      <div>
        <h3 className="text-[16px] font-semibold text-[#1d1d1f]">6. Simulations financières</h3>
        <p className="mt-1.5">Tous les outils budgétaires, d’épargne et de financement à crédit d’AIME® sont des simulations purement indicatives et non contractuelles. Aucun paiement réel n’est déclenché, aucun prêt n’est proposé, et aucune coordonnée bancaire (carte, IBAN) n’est collectée.</p>
      </div>
    </div>
  );
}
