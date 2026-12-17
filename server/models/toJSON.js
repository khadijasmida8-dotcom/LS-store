// Shared JSON shape for every model: `id` instead of `_id`, no `__v`
export function cleanJSON(schema, extra) {
  schema.set('toJSON', {
    transform: (doc, ret) => {
      ret.id = ret._id;
      delete ret._id;
      delete ret.__v;
      return extra ? extra(ret, doc) : ret;
    },
  });
}
