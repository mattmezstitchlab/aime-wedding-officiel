import React from 'react';
import { ArrowLeft, CheckCircle2, Clock } from 'lucide-react';
import { useLaunch } from '../contexts/LaunchContext';

export function DisponibilitesPage() {
  const { launch } = useLaunch();
  const f = launch.features;

  const items = [
    {
      title: 'Démonstration du bureau',
      open: true,
      status: 'Ouvert à tous',
      text: 'Libre d’accès, sans compte. Le mariage Camille & Gabriel est fictif : vos essais restent sur votre appareil et ne modifient aucune donnée réelle.',
    },
    {
      title: 'Création de compte et connexion',
      open: f.signups,
      status: f.signups ? 'Ouvert' : 'Bientôt disponible',
      text: f.signups
        ? 'Vous pouvez créer votre compte par e-mail et vous connecter.'
        : 'Pas encore ouvert au public. Nous l’ouvrirons uniquement après avoir vérifié que les e-mails de confirmation et de récupération arrivent bien et que chaque compte est bien isolé.',
    },
    {
      title: 'Création d’un mariage personnel',
      open: f.weddings,
      status: f.weddings ? 'Ouvert' : 'Ouverture progressive',
      text: f.weddings
        ? 'La création de votre propre mariage est disponible pour les comptes connectés.'
        : 'Pour protéger les souvenirs et les listes d’invités, la création d’un mariage personnel sera proposée une fois les comptes vérifiés.',
    },
    {
      title: 'Invitations et réponses en ligne',
      open: f.invitations,
      status: f.invitations ? 'Ouvert' : 'En essai libre',
      text: f.invitations
        ? 'Les liens d’invitation et les réponses des proches sont actifs.'
        : 'Dans la démonstration, vous pouvez tester la vue invité librement. L’envoi d’invitations réelles s’ouvrira avec l’espace personnel.',
    },
    {
      title: 'Remarques et suggestions',
      open: f.contributions,
      status: f.contributions ? 'Ouvert' : 'Momentanément fermé',
      text: f.contributions
        ? 'Vous pouvez nous écrire librement. Nous lisons chaque retour ; rien n’est publié sans votre accord.'
        : 'Le formulaire est fermé pour le moment. Merci de votre compréhension.',
    },
    {
      title: 'Nouveautés et avancées partagées',
      open: f.releases,
      status: f.releases ? 'Partagé au fil de l’eau' : 'Pause d’annonces',
      text: f.releases
        ? 'Nous partageons uniquement les avancées réellement validées par l’équipe.'
        : 'Nous préparons la prochaine étape en coulisses et la présenterons une fois prête.',
    },
  ];

  return (
    <main className="min-h-screen bg-white px-5 py-10 text-[#1d1d1f] sm:px-6 sm:py-14">
      <div className="mx-auto max-w-3xl">
        <a href="/" className="inline-flex items-center gap-2 text-[14px] font-medium text-[#0071e3] hover:underline">
          <ArrowLeft size={16} /> Retour à l’accueil AIME® Wedding
        </a>
        <p className="mt-8 text-[13px] font-semibold text-[#0071e3]">Informations claires</p>
        <h1 className="sf-headline mt-2 text-[36px] text-[#1d1d1f] sm:text-[50px]">Disponibilités des fonctions.</h1>
        <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-[#6e6e73] sm:text-[18px]">
          Nous ouvrons les fonctions progressivement, sans promettre ce qui n’est pas encore prêt. Voici l’état réel aujourd’hui, en langage simple.
        </p>

        <div className="mt-9 space-y-3">
          {items.map((it) => (
            <article key={it.title} className="rounded-[24px] bg-[#f5f5f7] p-5 sm:p-6" data-testid="dispo-item">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[17px] font-semibold text-[#1d1d1f]">{it.title}</h2>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold ${it.open ? 'bg-white text-emerald-700' : 'bg-white text-[#6e6e73]'}`}>
                  {it.open ? <CheckCircle2 size={13} /> : <Clock size={13} />}
                  {it.status}
                </span>
              </div>
              <p className="mt-2.5 text-[14px] leading-relaxed text-[#424245]">{it.text}</p>
            </article>
          ))}
        </div>

        <p className="mt-7 rounded-2xl bg-[#f5f5f7] px-5 py-4 text-[13px] leading-relaxed text-[#424245]">
          Rendez-vous du 18 janvier à 13 h 13, heure de Paris : nous partagerons la synthèse de ces dix-sept jours. Aucune fonction nouvelle ne sera mise en ligne automatiquement sans validation préalable.
        </p>
      </div>
    </main>
  );
}
