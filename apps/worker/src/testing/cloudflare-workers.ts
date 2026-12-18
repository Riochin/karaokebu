export class DurableObject<E> {
  protected readonly ctx: DurableObjectState;
  protected readonly env: E;

  public constructor(ctx: DurableObjectState, env: E) {
    this.ctx = ctx;
    this.env = env;
  }
}
