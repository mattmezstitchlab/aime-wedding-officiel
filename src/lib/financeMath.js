// Module pur de calcul financier partagé entre navigateur et serveur (aucune API Node/DOM).
// Simulations indicatives uniquement — aucun paiement ni produit financier réel.

export function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function capitalizedPrincipalFor(input) {
  const p = Math.max(0, Number(input.principal) || 0);
  const rate = Math.max(0, Number(input.annualRate) || 0);
  const deferral = Math.max(0, Math.round(Number(input.deferralMonths) || 0));
  const r = rate / 100 / 12;
  return deferral > 0 && r > 0 ? p * Math.pow(1 + r, deferral) : p;
}

function buildScheduleInternal(input) {
  const p = capitalizedPrincipalFor(input);
  const n = Math.max(1, Math.round(Number(input.durationMonths) || 1));
  const r = Math.max(0, Number(input.annualRate) || 0) / 100 / 12;
  const ins = p > 0 ? Math.max(0, Number(input.insuranceMonthly) || 0) : 0;
  const baseRaw = p === 0 ? 0 : r === 0 ? p / n : (p * r) / (1 - Math.pow(1 + r, -n));
  const mBase = round2(baseRaw); // mensualité hors assurance arrondie au centime

  let remaining = round2(p);
  const rows = [];
  for (let m = 1; m <= n; m++) {
    const interest = round2(remaining * r);
    const principalPaid = m === n
      ? remaining // dernière échéance ajustée au centime pour solder exactement le capital
      : Math.min(remaining, round2(mBase - interest));
    remaining = round2(remaining - principalPaid);
    const payment = round2(principalPaid + interest + ins);
    rows.push({
      month: m,
      payment,
      interest,
      principalPaid,
      remaining,
      insurance: round2(ins),
    });
  }

  const sum = (fn) => round2(rows.reduce((acc, row) => acc + fn(row), 0));
  const totalPaid = sum((r) => r.payment);
  const insuranceTotal = round2(ins * n);
  const totalInterest = round2(sum((r) => r.interest) + Math.max(0, round2(p) - round2(Number(input.principal) || 0)));
  const totalCost = round2(totalInterest + insuranceTotal);
  const firstBasePrincipalInterest = n > 0 ? rows[0].payment - round2(ins) : 0;
  const monthlyPayment = round2(mBase + ins);

  return {
    principalInitial: round2(Number(input.principal) || 0),
    capitalizedPrincipal: round2(p),
    deferralMonths: Math.max(0, Math.round(Number(input.deferralMonths) || 0)),
    months: n,
    baseMonthly: mBase,
    monthlyPayment,
    firstPaymentPrincipalInterest: round2(firstBasePrincipalInterest),
    totalInterest,
    insuranceTotal,
    totalCost,
    totalPaid,
    rows,
  };
}

export function computeLoan(input) {
  const { rows, ...summary } = buildScheduleInternal(input);
  void rows;
  return summary;
}

export function buildAmortization(input) {
  return buildScheduleInternal(input).rows;
}
