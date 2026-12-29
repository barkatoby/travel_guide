import { z } from "zod";
import { MAX_WAYPOINTS } from "@/domain/routing";

export const routeRequestSchema = z.object({
  points: z
    .array(
      z.object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      }),
    )
    .min(2)
    .max(MAX_WAYPOINTS),
  avoidFerries: z.boolean(),
  unpaved: z.boolean().optional(),
  height: z.number().min(0.5).max(10).optional(),
  width: z.number().min(0.5).max(6).optional(),
  topSpeed: z.number().int().min(20).max(130).optional(),
});

export const searchTextSchema = z.string().trim().min(3).max(200);
