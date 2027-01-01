import { z } from "zod";
import { pathLength } from "@/domain/geo";
import { ROUTE_PROFILES } from "@/domain/route-profile";
import { MAX_WAYPOINTS } from "@/domain/routing";

const MAX_DAY_METERS = 3_000_000;

export const routeRequestSchema = z.object({
  points: z
    .array(
      z.object({
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      }),
    )
    .min(2)
    .max(MAX_WAYPOINTS)
    // Weiter fährt niemand an einem Tag; die Auswertung bliebe endlos.
    .refine((points) => pathLength(points) <= MAX_DAY_METERS),
  avoidFerries: z.boolean(),
  sea: z.boolean().optional(),
  unpaved: z.boolean().optional(),
  height: z.number().min(0.5).max(10).optional(),
  width: z.number().min(0.5).max(6).optional(),
  topSpeed: z.number().int().min(20).max(130).optional(),
  profile: z.enum(ROUTE_PROFILES).optional(),
  highlights: z
    .array(
      z.object({
        name: z.string().max(300),
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
      }),
    )
    .max(30)
    .optional(),
});

export const searchTextSchema = z.string().trim().min(3).max(200);
