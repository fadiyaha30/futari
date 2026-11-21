import { z } from "zod";

/** Store the chosen display name without an honorific; rendering adds it once. */
export const TeacherName = z.string().transform(value => value.trim().replace(/(?:先生\s*)+$/u, "").trim())
  .pipe(z.string().min(1).max(32).refine(value => !/[\u0000-\u001f\u007f]/u.test(value), "Invalid name"));
