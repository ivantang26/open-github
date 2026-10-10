import { z } from 'zod';

export const signalInputSchema = z.object({
  path: z.string().min(1).max(200), kind: z.enum(['intent', 'question', 'observation']),
  message: z.string().trim().min(3).max(1200), replyTo: z.string().max(80).optional(),
}).strict();
export const weaveInputSchema = z.object({
  name: z.string().trim().min(3).max(80), candidateIds: z.array(z.string().max(80)).min(1).max(32),
  resolution: z.enum(['none', 'csv-fixture', 'profile-fixture']).default('none'),
}).strict();
