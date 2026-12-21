import { z } from "zod";
import {
  COMMENT_VISIBILITIES,
  ISSUE_TYPES,
  PAYMENT_CURRENCIES,
  PAYMENT_STATUSES,
  PLATFORM_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  USER_ROLES,
} from "./constants";

const SENSITIVE_SECRET_PATTERNS = [
  /\b(my\s+)?password\s*(is|:|=)\s*\S+/i,
  /\b(passcode|pin\s*code|otp|backup\s*code|recovery\s*code)\s*(is|:|=)\s*\S+/i,
  /\b2fa\s*(secret|seed|key)\s*(is|:|=)\s*\S+/i,
];

/**
 * Flags obvious attempts to paste passwords, PINs, or 2FA backup secrets
 * into recovery ticket text fields so sensitive credentials are never stored.
 */
export function containsSensitiveSecret(text: string): boolean {
  return SENSITIVE_SECRET_PATTERNS.some((pattern) => pattern.test(text));
}

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Full name must be at least 2 characters").max(80),
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Password is required").max(128),
  portalScope: z.enum(["customer", "staff"]).optional().default("customer"),
});

export const firebaseAuthSchema = z.object({
  idToken: z.string().trim().min(10, "Invalid Firebase ID token"),
  portalScope: z.enum(["customer", "staff"]).optional().default("customer"),
  fallbackName: z.string().trim().max(80).optional(),
});

export const trackTicketSchema = z.object({
  ticketNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^AST-\d{4}-\d{4,}$/, "Enter a valid ticket number (e.g. AST-2026-0001)"),
  email: z.string().trim().email("Enter the email used on the ticket").toLowerCase(),
});

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8, "Initial password must be at least 8 characters").max(128),
  role: z.enum(USER_ROLES),
});

export const updateUserSchema = z.object({
  role: z.enum(USER_ROLES).optional(),
  isActive: z.boolean().optional(),
});

export const createPaymentSchema = z.object({
  amountMajor: z.coerce
    .number()
    .positive("Amount must be greater than zero")
    .max(100_000_000, "Amount exceeds maximum limit"),
  currency: z.enum(PAYMENT_CURRENCIES).default("NGN"),
  description: z
    .string()
    .trim()
    .min(3, "Description must be at least 3 characters")
    .max(200),
});

export const updatePaymentSchema = z.object({
  status: z.enum(PAYMENT_STATUSES),
});

export const createTicketSchema = z
  .object({
    platformId: z.string().trim().min(1, "Please select a platform"),
    issueType: z.enum(ISSUE_TYPES),
    affectedIdentifier: z
      .string()
      .trim()
      .min(2, "Enter the affected email, phone number, or @handle")
      .max(160),
    contactPhone: z.string().trim().max(40).optional().or(z.literal("")),
    externalCaseRef: z.string().trim().max(80).optional().or(z.literal("")),
    priority: z.enum(TICKET_PRIORITIES).default("MEDIUM"),
    summary: z
      .string()
      .trim()
      .min(5, "Summary must be at least 5 characters")
      .max(160),
    description: z
      .string()
      .trim()
      .min(15, "Please describe the incident timeline in at least 15 characters")
      .max(4000),
    platformData: z.record(z.string(), z.string().max(500)).optional().default({}),
  })
  .superRefine((data, ctx) => {
    const combined = `${data.summary}\n${data.description}\n${Object.values(data.platformData).join("\n")}`;
    if (containsSensitiveSecret(combined)) {
      ctx.addIssue({
        code: "custom",
        path: ["description"],
        message:
          "Do not include passwords, PINs, OTPs, or 2FA backup codes in your ticket. Share only account identifiers and incident timelines.",
      });
    }
  });

export const updateTicketSchema = z.object({
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  assignedAgentId: z.string().trim().nullable().optional(),
  externalCaseRef: z.string().trim().max(80).nullable().optional(),
});

export const createCommentSchema = z
  .object({
    body: z.string().trim().min(2, "Comment cannot be empty").max(3000),
    visibility: z.enum(COMMENT_VISIBILITIES).default("PUBLIC"),
  })
  .superRefine((data, ctx) => {
    if (containsSensitiveSecret(data.body)) {
      ctx.addIssue({
        code: "custom",
        path: ["body"],
        message:
          "Never post passwords, PINs, OTPs, or 2FA backup codes in ticket comments.",
      });
    }
  });

export const intakeFieldSchema = z.object({
  key: z
    .string()
    .trim()
    .regex(/^[a-zA-Z][a-zA-Z0-9_]{1,40}$/, "Field key must be alphanumeric/camelCase"),
  label: z.string().trim().min(2).max(80),
  type: z.enum(["text", "email", "url", "select"]),
  placeholder: z.string().trim().max(120).optional(),
  required: z.boolean().optional(),
  options: z.array(z.string().trim().min(1).max(60)).optional(),
  helpText: z.string().trim().max(200).optional(),
});

export const createPlatformSchema = z.object({
  name: z.string().trim().min(2).max(60),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, "Slug must use lowercase letters, numbers, and hyphens"),
  category: z.enum(PLATFORM_CATEGORIES),
  description: z.string().trim().min(5).max(300),
  slaHours: z.coerce.number().int().min(4).max(336),
  intakeFields: z.array(intakeFieldSchema).max(12).default([]),
});

export const updatePlatformSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  category: z.enum(PLATFORM_CATEGORIES).optional(),
  description: z.string().trim().min(5).max(300).optional(),
  slaHours: z.coerce.number().int().min(4).max(336).optional(),
  isActive: z.boolean().optional(),
  intakeFields: z.array(intakeFieldSchema).max(12).optional(),
});
