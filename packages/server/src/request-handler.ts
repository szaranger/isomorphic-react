import type { HandleRequest, RuntimeContext } from "@szaranger/isomorphic-react-core";
import type { ReactElement } from "react";
import { type RenderToHtmlResponseOptions, renderToHtmlResponse } from "./render.js";

export type HandleRequestOptions = {
  /** Produce the React element to render for this request. */
  render: (request: Request, context: RuntimeContext) => ReactElement | Promise<ReactElement>;
  /** Resolve status code (e.g. 404 for unknown routes). */
  getStatus?: (request: Request, context: RuntimeContext) => number | Promise<number>;
  /** Extra response headers */
  headers?: HeadersInit;
  /** SSR render options */
  renderOptions?: Omit<RenderToHtmlResponseOptions, "status" | "headers" | "signal">;
};

/**
 * Creates a Web-standard request handler (Request -> Response).
 * This is the framework-owned SSR entrypoint; adapters translate platform requests to it.
 */
export function handleRequest(options: HandleRequestOptions): HandleRequest {
  return async (request: Request, context?: RuntimeContext): Promise<Response> => {
    const runtimeContext: RuntimeContext = context ?? { url: new URL(request.url) };
    const status = (await options.getStatus?.(request, runtimeContext)) ?? 200;
    const element = await options.render(request, runtimeContext);

    return renderToHtmlResponse(element, {
      status,
      headers: options.headers,
      signal: request.signal,
      ...options.renderOptions,
    });
  };
}
