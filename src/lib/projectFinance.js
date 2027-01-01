// Source commune des projections budget / effectif / financement.
// Les fonctions sont pures : le navigateur, la démo locale et le serveur
// utilisent exactement les mêmes règles de recalcul.
import { round2 } from './financeMath.js';

const nonNegative = (value) => Math.max(0, Number(value) || 0);
const headcount = (value) => Math.max(1, Math.round(Number(value) || 1));

/**
 * Recalcule les postes dont le coût est lié à l'effectif.
 * La formule reprend celle du moteur de propagation existant : chaque ligne
 * variable vaut round(nouvel_effectif × coût_unitaire), les autres restent fixes.
 */
export function getVariableBudgetImpact(budgetItems, fromHeadcount, toHeadcount) {
  const from = headcount(fromHeadcount);
  const to = headcount(toHeadcount);
  const changed = to !== from;
  const rows = Array.isArray(budgetItems) ? budgetItems : [];
  const variableRows = rows
    .filter((item) => nonNegative(item?.unit_cost) > 0)
    .map((item) => {
      const unitCost = nonNegative(item.unit_cost);
      const before = nonNegative(item.planned);
      const after = changed ? Math.round(to * unitCost) : before;
      return {
        id: item.id,
        label: String(item.label || item.category || 'Poste variable'),
        category: String(item.category || ''),
        unitCost,
        before,
        after,
        baseline: Math.round(from * unitCost),
        delta: after - before,
      };
    });
  const plannedBefore = rows.reduce((sum, item) => sum + nonNegative(item?.planned), 0);
  const plannedAfter = changed ? rows.reduce((sum, item) => {
    if (nonNegative(item?.unit_cost) > 0) return sum + Math.round(to * nonNegative(item.unit_cost));
    return sum + nonNegative(item?.planned);
  }, 0) : plannedBefore;
  const variableCostPerGuest = variableRows.length === 1 ? variableRows[0].unitCost : null;
  return {
    fromHeadcount: from,
    toHeadcount: to,
    rows: variableRows,
    plannedBefore: round2(plannedBefore),
    plannedAfter: round2(plannedAfter),
    delta: round2(plannedAfter - plannedBefore),
    variableCostPerGuest,
  };
}

/** Totaux financiers communs, sans créer de second moteur de calcul. */
export function fundingTotals({ estimate, reserveRate = 0, paid = 0, funds = 0 }) {
  const adjusted = Math.max(0, round2(estimate));
  const reserve = Math.max(0, round2(adjusted * nonNegative(reserveRate) / 100));
  const remaining = Math.max(0, round2(adjusted + reserve - nonNegative(paid)));
  const loan = Math.max(0, round2(remaining - nonNegative(funds)));
  return { estimate: adjusted, contingency: reserve, remaining, loan };
}

/**
 * Projection complète à partir des données du projet.
 * budgetTotal et headcount sont les valeurs actuelles du workspace ; les
 * targetHeadcount, reserveRate, paid et funds sont des hypothèses explicites.
 */
export function calculateProjectFunding({
  budgetTotal,
  headcount: currentHeadcount,
  targetHeadcount,
  budgetItems = [],
  paid = 0,
  funds = 0,
  reserveRate = 0,
}) {
  const impact = getVariableBudgetImpact(budgetItems, currentHeadcount, targetHeadcount);
  const estimate = Math.max(0, round2(nonNegative(budgetTotal) + impact.delta));
  return {
    ...impact,
    ...fundingTotals({ estimate, reserveRate, paid, funds }),
    paid: nonNegative(paid),
    funds: nonNegative(funds),
    reserveRate: nonNegative(reserveRate),
  };
}

// Compatibilité avec les anciens appels du cockpit. L'ancien paramètre
// guestCost reste supporté, mais ne devient jamais une seconde source de vérité
// pour les projets qui ont des postes variables.
export function eventFunding({ base, baselineGuests, guests, guestCost, reserve, paid, funds }) {
  const estimate = Math.max(0, nonNegative(base) + (headcount(guests) - headcount(baselineGuests)) * nonNegative(guestCost));
  return fundingTotals({ estimate, reserveRate: reserve, paid, funds });
}
