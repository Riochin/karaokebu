import { app } from "#/app.ts";

export { Directory } from "#/directory.ts";

export default {
  async fetch(request, env, ctx) {
    const res = await app.fetch(
      request,
      { ...env, directory: ctx.exports.Directory.getByName("main") },
      ctx,
    );
    return res;
  },
} satisfies ExportedHandler<Env>;
