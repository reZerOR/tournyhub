import { z } from "zod";

import { RULE_LIMITS } from "@/domain/rules";

export const TEAM_LIMITS = {
  nameMax: 100,
  maxTeams: 32,
  recommendedMaxTeams: 16,
} as const;

export const REPRESENTATIVE_TYPES = ["player", "outside"] as const;

export type RepresentativeType = (typeof REPRESENTATIVE_TYPES)[number];

export interface Team {
  auctionId: string;
  /** This Team's own Budget, or null when it uses the shared Budget. */
  budgetOverride: null | number;
  color: null | string;
  createdAt: Date;
  id: string;
  logoStorageKey: null | string;
  name: null | string;
  normalizedName: null | string;
  position: number;
  representativeType: null | RepresentativeType;
  representativeUserId: null | string;
  updatedAt: Date;
}

/**
 * A stable comparison key for Team names. Case, surrounding whitespace, and
 * repeated internal whitespace do not make two names distinct.
 */
export function normalizeTeamName(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

export const teamNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a Team name.")
  .max(
    TEAM_LIMITS.nameMax,
    `Keep Team names within ${TEAM_LIMITS.nameMax} characters.`,
  )
  .transform((value) => value.replace(/\s+/g, " "));

/**
 * A Team color stored as a lowercase `#rrggbb` value. An empty value clears
 * the color.
 */
export const teamColorSchema = z.preprocess(
  (value) => {
    const trimmed = typeof value === "string" ? value.trim() : "";
    return trimmed.length > 0 ? trimmed.toLowerCase() : null;
  },
  z
    .string()
    .regex(/^#[0-9a-f]{6}$/, "Enter a color like #1a2b3c.")
    .nullable(),
);

/**
 * A Team's own Budget. An empty value means the Team uses the Auction's shared
 * Budget.
 */
export const teamBudgetOverrideSchema = z.preprocess(
  (value) => {
    if (typeof value !== "string") return value;
    const trimmed = value.trim();
    if (trimmed.length === 0) return null;
    return /^\d+$/.test(trimmed) ? Number(trimmed) : Number.NaN;
  },
  z
    .number("Enter the Budget as a whole number of Credits.")
    .int("Enter the Budget as a whole number of Credits.")
    .min(1, "Budget must be at least 1 Credit.")
    .max(
      RULE_LIMITS.budgetMax,
      `Budget must be at most ${RULE_LIMITS.budgetMax.toLocaleString("en-US")} Credits.`,
    )
    .nullable(),
);

export const createTeamInputSchema = z.object({
  budgetOverride: teamBudgetOverrideSchema.optional().default(null),
  color: teamColorSchema.optional().default(null),
  name: teamNameSchema,
});

export type CreateTeamInput = z.input<typeof createTeamInputSchema>;

export const updateTeamInputSchema = z.object({
  /** Left out, the Team keeps the Budget it has. */
  budgetOverride: teamBudgetOverrideSchema.optional(),
  color: teamColorSchema.optional().default(null),
  name: teamNameSchema,
});

export type UpdateTeamInput = z.input<typeof updateTeamInputSchema>;
