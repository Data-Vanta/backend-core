const { z } = require('zod');

const fileIdParamSchema = z.object({
  fileId: z.string().uuid(),
});

// Conditional: fillValue required when strategy === 'fill', forbidden otherwise
const handleMissingValuesSchema = z.object({
  column: z.string().min(1, 'Column name is required.'),
  strategy: z.enum(['drop', 'mean', 'median', 'mode', 'fill'], {
    errorMap: () => ({ message: 'Strategy must be one of [drop, mean, median, mode, fill].' }),
  }),
  fillValue: z.any().optional(),
}).superRefine((data, ctx) => {
  if (data.strategy === 'fill' && data.fillValue === undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'A fillValue is required when using the "fill" strategy.',
      path: ['fillValue'],
    });
  }
  if (data.strategy !== 'fill' && data.fillValue !== undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'fillValue is not allowed when strategy is not "fill".',
      path: ['fillValue'],
    });
  }
});

module.exports = {
  fileIdParamSchema,
  handleMissingValuesSchema,
};
