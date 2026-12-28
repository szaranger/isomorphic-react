export type RuntimeContext = {
  /** The matched/target request URL */
  url: URL;
  /** Request-scoped values adapters may provide */
  [key: string]: unknown;
};

export type HandleRequest = (request: Request, context?: RuntimeContext) => Promise<Response>;
