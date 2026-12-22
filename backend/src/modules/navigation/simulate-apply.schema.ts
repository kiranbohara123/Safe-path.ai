import { z } from 'zod';

export const simulateApplySchema = z.object({
  body: z.object({
    simulationId: z.string().min(1, 'Simulation ID is required'),
    fingerprint: z.string().min(1, 'Fingerprint is required'),
    baselineRouteId: z.string().min(1, 'Baseline Route ID is required'),
  })
});

export type SimulateApplyRequestType = z.infer<typeof simulateApplySchema>['body'];
