export function applyCleanJson(schema, hiddenFields = []) {
  const transform = (_doc, ret) => {
    delete ret._id;
    delete ret.__v;
    for (const field of hiddenFields) {
      delete ret[field];
    }
    return ret;
  };
  schema.set("toJSON", { virtuals: false, transform });
  schema.set("toObject", { virtuals: false, transform });
}
