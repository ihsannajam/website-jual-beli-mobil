import { z } from 'zod';

export const simulateSchema = z.object({
  carPrice: z.coerce.number().positive(),
  downPayment: z.coerce.number().nonnegative(),
  tenorMonths: z.coerce.number().int().positive().max(120),
  interestRate: z.coerce.number().nonnegative().max(100).default(6),
});

export const loanApplicationSchema = z.object({
  carId: z.string().optional(),
  carPrice: z.number().positive(),
  downPayment: z.number().nonnegative(),
  tenorMonths: z.number().int().positive().max(120),
  interestRate: z.number().nonnegative().max(100),
  income: z.number().nonnegative().optional(),
});
