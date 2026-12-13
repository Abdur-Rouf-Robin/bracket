import { z } from 'zod';

const dateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a real date');

const currencyField = z.enum(['BDT', 'USD']);

const amountField = z.number().positive().max(1_000_000);

export const createPlayerSchema = z.object({
  name: z.string().trim().min(1).max(40),
});

export const createEventSchema = z.object({
  name: z.string().trim().min(1).max(60),
});

export const linkEventSchema = createEventSchema.extend({
  boardEventId: z.string().trim().min(1).max(40),
  names: z.array(z.string().trim().min(1).max(40)).max(80).optional(),
});

export const importPlayersSchema = z
  .object({
    sourceEventId: z.string().trim().min(1).max(40).optional(),
    names: z.array(z.string().trim().min(1).max(80)).max(80).optional(),
  })
  .refine((body) => !!body.sourceEventId || (body.names?.length ?? 0) > 0, { message: 'Choose players' });

export const depositSchema = z.object({
  date: dateField,
  amount: amountField,
  currency: currencyField,
});

export const featherCostSchema = z.object({
  featherNumber: z.number().int().min(1).max(100_000),
  amount: amountField,
  currency: currencyField,
});

export const sessionSchema = z.object({
  date: dateField,
  featherNumber: z.number().int().min(1).max(100_000),
  perPerson: amountField,
  currency: currencyField,
  playerIds: z.array(z.string().min(1)).min(1),
});

export type DepositInput = z.infer<typeof depositSchema>;
export type SessionInput = z.infer<typeof sessionSchema>;
export type FeatherCostInput = z.infer<typeof featherCostSchema>;
