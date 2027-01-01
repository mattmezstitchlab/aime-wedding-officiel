// Configuration publique éditoriale uniquement. Pas de données personnelles, de secrets ni de permissions.
export const DEFAULT_COCKPIT = {
  hero: { title: 'Et si aimer commençait par comprendre ?', subtitle: 'Rendez-vous le 18 janvier 2027 à 13 h 13', countdown: true, target: '2027-01-18T12:13:00.000Z', cta: 'Explorer le cadran', href: 'https://cadran.lemondeaime.com/cadran', ended: 'Le rendez-vous est arrivé.' },
  finance: { annualRate: 5.4, duration: 24, insurance: 0, guestCost: 0, reserve: 0 },
  website: { welcome_message: 'Bienvenue à notre table.', program_note: '', access_notes: '' },
  accessibility: { fontScale: 1, highContrast: false, reduceMotion: false, voiceGuide: false, simplified: false, largeTargets: false },
  design: { accent: '#0064C8', radius: 24 },
  sections: { causality: true, budget: true, inclusion: true, participation: true }
};
export const ACCENTS = ['#0064C8', '#2459A6', '#6941A5', '#972752', '#17171B'];
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const str = (v, d, n=180) => typeof v === 'string' ? v.trim().slice(0,n) : d;
const bool = (v,d) => typeof v === 'boolean' ? v : d;
const num = (v,d,min,max) => typeof v === 'number' && Number.isFinite(v) ? Math.min(max,Math.max(min,v)) : d;
const choice = (v,d,allowed) => allowed.includes(v) ? v : d;
export function normalizeCockpit(value) {
  const x = obj(value), d = DEFAULT_COCKPIT;
  const h = obj(x.hero), f = obj(x.finance), w = obj(x.website), a = obj(x.accessibility), s = obj(x.sections), t = obj(x.design);
  const target = typeof h.target === 'string' && /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(h.target) && Number.isFinite(Date.parse(h.target)) ? new Date(h.target).toISOString() : d.hero.target;
  return {
    hero: { title: str(h.title,d.hero.title), subtitle: str(h.subtitle,d.hero.subtitle), countdown: bool(h.countdown,true), target, cta: str(h.cta,d.hero.cta,65), href: choice(h.href,d.hero.href,['https://cadran.lemondeaime.com/cadran','#participer','#budget','#accessibilite']), ended: str(h.ended,d.hero.ended,120) },
    finance: { annualRate: num(f.annualRate,5.4,0,20), duration: choice(f.duration,24,[12,24,36,48,60]), insurance: num(f.insurance,0,0,500), guestCost: num(f.guestCost,0,0,2000), reserve: num(f.reserve,0,0,30) },
    website: { welcome_message: str(w.welcome_message,d.website.welcome_message,500), program_note: str(w.program_note,'',500), access_notes: str(w.access_notes,'',500) },
    accessibility: { fontScale: choice(a.fontScale,1,[1,1.1,1.2]), highContrast: bool(a.highContrast,false), reduceMotion: bool(a.reduceMotion,false), voiceGuide: bool(a.voiceGuide,false), simplified: bool(a.simplified,false), largeTargets: bool(a.largeTargets,false) },
    design: { accent: choice(t.accent,d.design.accent,ACCENTS), radius: num(t.radius,24,12,32) },
    sections: { causality: bool(s.causality,true), budget: bool(s.budget,true), inclusion: bool(s.inclusion,true), participation: bool(s.participation,true) }
  };
}
export function eventFunding({ base, baselineGuests, guests, guestCost, reserve, paid, funds }) {
  const estimate = Math.max(0,base+(guests-baselineGuests)*guestCost);
  const contingency = Math.round(estimate*reserve)/100;
  const remaining = Math.max(0,estimate+contingency-paid);
  return { estimate, contingency, remaining, loan: Math.max(0,remaining-funds) };
}
