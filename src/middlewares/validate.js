// middleware/validate.js  — Zod-powered

/**
 * Parse `payload` through a Zod schema.
 * Returns { validatedInput, error } where `validatedInput` is the stripped,
 * type-safe object and `error` is a flat array of human-readable messages.
 */
function parseSchema(schema, payload) {
  const result = schema.safeParse(payload);
  if (!result.success) {
     const errors = result.error.issues.map((e) =>
      e.path.length > 0 ? `${e.path.join('.')}: ${e.message}` : e.message
    );
    return { validatedInput: null, errors };
  }
  return { validatedInput: result.data, errors: null };
}

module.exports = (schema, source = "body") => (req, res, next) => {
  // Single-source mode: validate(zodSchema)  =>  validates req[source]
  if (typeof source === "string") {
    const { validatedInput, errors } = parseSchema(schema, req[source]);
    if (errors) {
      return res.status(400).json({ status: "fail", errors });
    }
    // Replace req[source] with the parsed, unknown-key-stripped value
    req[source] = validatedInput;
    return next();
  }

  // Multi-source mode: validate({ body: z.object, params: z.object, query: z.object })
  const allErrors = [];
  const schemas = schema || {};

  for (const key of ["body", "params", "query"]) {
    if (!schemas[key]) continue;
    const { validatedInput, errors } = parseSchema(schemas[key], req[key]);
    if (errors) {
      errors.forEach((msg) => allErrors.push(`${key}: ${msg}`));
      continue;
    }
    req[key] = validatedInput;
  }

  if (allErrors.length > 0) {
    return res.status(400).json({ status: "fail", errors: allErrors });
  }

  return next();
};
