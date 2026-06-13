/** Standard amortized monthly installment (annuity formula). */
export function calculateInstallment(
  principal: number,
  annualRatePct: number,
  tenorMonths: number,
): number {
  if (tenorMonths <= 0) return 0;
  const monthlyRate = annualRatePct / 100 / 12;
  if (monthlyRate === 0) return principal / tenorMonths;
  const factor = Math.pow(1 + monthlyRate, tenorMonths);
  const installment = (principal * monthlyRate * factor) / (factor - 1);
  return Math.round(installment);
}

export interface LoanSimulation {
  carPrice: number;
  downPayment: number;
  principal: number;
  tenorMonths: number;
  interestRate: number;
  monthlyInstallment: number;
  totalPayment: number;
  totalInterest: number;
}

export function simulateLoan(
  carPrice: number,
  downPayment: number,
  tenorMonths: number,
  annualRatePct: number,
): LoanSimulation {
  const principal = Math.max(0, carPrice - downPayment);
  const monthlyInstallment = calculateInstallment(principal, annualRatePct, tenorMonths);
  const totalPayment = monthlyInstallment * tenorMonths;
  return {
    carPrice,
    downPayment,
    principal,
    tenorMonths,
    interestRate: annualRatePct,
    monthlyInstallment,
    totalPayment,
    totalInterest: Math.max(0, totalPayment - principal),
  };
}
