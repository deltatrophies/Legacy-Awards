import { z } from "zod";

// PATCH requests must leave omitted fields unchanged, including create defaults.
export function patchSchema(schema) {
  return z.strictObject(Object.fromEntries(
    Object.entries(schema.shape).map(([key, field]) => [
      key,
      (field instanceof z.ZodDefault ? field.removeDefault() : field).optional(),
    ]),
  ));
}
