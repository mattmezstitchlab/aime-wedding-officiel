import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { PageGuide } from '../components/PageGuide';

export function TermsPage() {
  return (
    <div className="min-h-screen bg-white px-4 py-10 sm:px-6 sm:py-16">
      <PageGuide label="Conditions d’utilisation" contextKey="page-terms" detail="Caractère expérimental du service AIME" />
      <div className="mx-auto max-w-3xl">
        <a href="/" className="inline-flex items-center gap-2 text-[14px] font-medium text-[#0071e3] hover:underline">
          <ArrowLeft size={16} /> Retour à AIME® Wedding
        </a>
        <p className="mt-8 text-[14px] font-semibold text-[#0071e3]">AIME® — INFORMATIONS LÉGALES</p>
        <h1 className="sf-headline mt-2 text-[38px] text-[#1d1d1f] sm:text-[52px]">Conditions d’utilisation & caractère expérimental.</h1>

        <div className="mt-8 space-y-6 rounded-[32px] bg-[#f5f5f7] p-6 text-[15px] leading-relaxed text-[#424245] sm:p-10">
          <section>
            <h2 className="text-[20px] font-semibold text-[#1d1d1f]">1. Caractère expérimental du service</h2>
            <p className="mt-2">
              AIME® Wedding est une expérimentation publique de conception d’outils collaboratifs d’organisation. Le bureau classique et le mariage fictif de démonstration « Camille &amp; Gabriel » sont des espaces de simulation : les données qui s’y trouvent sont fictives et locales à votre navigateur. Le module « cadran » est expérimental ; sa présentation collective est envisagée le 18 janvier 2027 à 13 h 13 (heure de Paris) et son expérimentation n’est pas nécessaire à l’utilisation du bureau.
            </p>
          </section>
          <section>
            <h2 className="text-[20px] font-semibold text-[#1d1d1f]">2. Simulations financières et absence de services réglementés</h2>
            <p className="mt-2">
              Les simulateurs de budget, de prêt, d’effort d’épargne et de planification fournissent des calculs indicatifs et non personnalisés. Ils ne constituent ni un conseil en investissement ou en crédit, ni une offre bancaire, ni un contrat d’assurance. Aucun paiement réel, aucune carte bancaire et aucun prélèvement ne sont effectués sur cette plateforme. Ne saisissez jamais de coordonnées bancaires dans les formulaires ou remarques.
            </p>
          </section>
          <section>
            <h2 className="text-[20px] font-semibold text-[#1d1d1f]">3. Espaces personnels et règles d’utilisation</h2>
            <p className="mt-2">
              Lorsque l’espace personnel est ouvert par l’administration après validation effective de l’envoi et de la réception des e-mails, l’accès s’effectue par authentification Supabase (lien magique, code de vérification ou mot de passe selon le mode). Vous êtes responsable de la confidentialité de vos accès à votre boîte de réception. Les droits d’accès et de modification sont contrôlés côté serveur par mariage et par rôle (propriétaire, éditeur, prestataire limité, lecteur). Il est interdit de tenter d’accéder aux espaces d’autres utilisateurs, d’automatiser des envois abusifs ou d’introduire des données illicites.
            </p>
          </section>
          <section>
            <h2 className="text-[20px] font-semibold text-[#1d1d1f]">4. Contributions et remarques</h2>
            <p className="mt-2">
              Les remarques, problèmes, suggestions, idées et appréciations envoyés depuis le bureau, le cadran ou le site sont enregistrés avec leur date et leur contexte. Par défaut ils restent privés et ne sont consultables que par un administrateur autorisé. Aucune publication publique d’un texte n’intervient sans modération et sans accord explicite de publication.
            </p>
          </section>
          <section>
            <h2 className="text-[20px] font-semibold text-[#1d1d1f]">5. Disponibilité et responsabilité</h2>
            <p className="mt-2">
              En raison du caractère expérimental du projet, le service est fourni « en l’état », sans garantie de disponibilité continue ni d’absence d’erreur. Pensez à conserver vos propres informations importantes. L’administration peut limiter ou suspendre temporairement certaines fonctions par mesure de sécurité (drapeaux serveur indépendants) sans interrompre la démonstration locale.
            </p>
          </section>
          <section>
            <h2 className="text-[20px] font-semibold text-[#1d1d1f]">6. Données personnelles et suppression</h2>
            <p className="mt-2">
              Les modalités de traitement, de sécurité et la procédure de suppression du compte et des données sont détaillées dans la <a href="/confidentialite" className="apple-link font-medium">politique de confidentialité</a>. Vous pouvez supprimer votre compte directement depuis votre espace personnel une fois connecté, ou transmettre une demande de suppression depuis la page de confidentialité.
            </p>
          </section>
          <p className="text-[13px] text-[#6e6e73]">Informations relatives à l’éditeur et à l’hébergeur à compléter par le propriétaire dans la page de confidentialité avant diffusion définitive du nom légal et de l’adresse de l’éditeur.</p>
        </div>
      </div>
    </div>
  );
}
