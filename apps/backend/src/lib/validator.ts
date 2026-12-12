import { zValidator } from "@hono/zod-validator";
import { z } from "zod";

import type { ValidationTargets } from "hono";

const fieldErrors = (error: z.core.$ZodError): Partial<Record<string, string[]>> =>
  z.flattenError(error).fieldErrors;

export const validator = <Target extends keyof ValidationTargets, Schema extends z.ZodType>(
  target: Target,
  schema: Schema,
) =>
  zValidator(target, schema, (result, c) =>
    result.success
      ? undefined
      : c.json({ error: "Invalid request", issues: fieldErrors(result.error) }, 400),
  );
