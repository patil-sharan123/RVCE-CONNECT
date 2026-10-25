import { z } from 'zod';
export const connectionRequestSchema = z.object({
  type: z.enum(['connection', 'mentorship']),
  purpose: z.string().trim().min(3).max(120),
  message: z.string().trim().min(20).max(1500),
});
