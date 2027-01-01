import assert from 'node:assert/strict';
import { normalizeCockpit, eventFunding } from '../src/lib/cockpitConfig.js';
import { computeLoan } from '../src/lib/financeMath.js';
import { calculateProjectFunding, getVariableBudgetImpact } from '../src/lib/projectFinance.js';
const sanitized = normalizeCockpit({hero:{href:'javascript:alert(1)'}, finance:{annualRate:999}, secret:'never publish'});
assert.equal(sanitized.hero.href,'https://cadran.lemondeaime.com/cadran');
assert.equal(sanitized.finance.annualRate,20);
assert.equal('secret' in sanitized,false);
assert.equal(eventFunding({base:28000,baselineGuests:120,guests:140,guestCost:100,reserve:10,paid:5000,funds:10000}).loan,18000);
assert.equal(eventFunding({base:1000,baselineGuests:10,guests:10,guestCost:0,reserve:0,paid:1000,funds:500}).loan,0);
const l=computeLoan({principal:10000,annualRate:5,durationMonths:24,insuranceMonthly:18,deferralMonths:4});
assert.ok(Math.abs(l.totalPaid-l.principalInitial-l.totalCost)<.02);
assert.equal(computeLoan({principal:0,annualRate:5,durationMonths:24,insuranceMonthly:18}).monthlyPayment,0);
const projectItems = [
  { id: 1, label: 'Dîner', planned: 7560, unit_cost: 63 },
  { id: 2, label: 'Navettes', planned: 1200, unit_cost: 10 },
  { id: 3, label: 'Lieu', planned: 9200, unit_cost: 0 },
];
assert.equal(getVariableBudgetImpact(projectItems, 120, 140).delta, 1460);
assert.equal(getVariableBudgetImpact(projectItems, 120, 120).delta, 0);
const projectFunding = calculateProjectFunding({ budgetTotal: 28000, headcount: 120, targetHeadcount: 140, budgetItems: projectItems, paid: 5550, funds: 1000, reserveRate: 8 });
assert.equal(projectFunding.estimate, 29460);
assert.equal(projectFunding.contingency, 2356.8);
assert.equal(projectFunding.loan, 25266.8);
console.log('Cockpit: 12 tests passed');
