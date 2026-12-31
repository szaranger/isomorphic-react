import path from "node:path";
import { pathToFileURL } from "node:url";
import type { RouteManifest } from "@szaranger/isomorphic-react-core";
import { type ReactElement, StrictMode } from "react";
import { renderToReadableStream } from "react-dom/server";
import {
  StaticRouterProvider,
  createStaticHandler,
  createStaticRouter,
  isRouteErrorResponse,
} from "react-router-dom";
import { loadRoutesFromDir } from "./route-loader.js";
import { documentEnd, documentStart, getClientScripts } from "./template.js";

export type WebRequestHandler = (request: Request) => Promise<Response>;

export type CreateWebHandlerOptions = {
  routesDir: string;
  routeManifest?: RouteManifest;
  rootDir?: string;
  isDev?: boolean;
  base?: string;
  onError?: (error: unknown, phase: "render" | "handler") => void;
};

export async function createWebHandler(
  options: CreateWebHandlerOptions,
): Promise<WebRequestHandler> {
  const {
    routesDir,
    routeManifest,
    rootDir = process.cwd(),
    isDev = false,
    base = "/",
    onError,
  } = options;
  const { routes, isNotFoundPath } = await loadRoutesFromDir(routesDir, routeManifest);
  const staticHandler = createStaticHandler(routes);

  return async (request: Request): Promise<Response> => {
    try {
      const context = await staticHandler.query(request);

      if (context instanceof Response) {
        return context;
      }

      const url = new URL(request.url);
      const router = createStaticRouter(staticHandler.dataRoutes, context);
      const isNotFound = isNotFoundPath(url.pathname);
      const scripts = getClientScripts({ isDev, rootDir, base });
      const statusCode = isNotFound ? 404 : getResponseStatus(context);

      return renderHtmlResponse(
        <StrictMode>
          <StaticRouterProvider router={router} context={context} />
        </StrictMode>,
        {
          status: statusCode,
          scripts,
          hydrationData: getHydrationData(context),
          signal: request.signal,
          onError(error) {
            onError?.(error, "render");
          },
        },
      );
    } catch (error) {
      onError?.(error, "handler");
      return new Response("Internal Server Error", {
        status: 500,
        headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }
  };
}

async function renderHtmlResponse(
  element: ReactElement,
  options: {
    status: number;
    scripts: string;
    hydrationData?: unknown;
    signal?: AbortSignal;
    onError?: (error: unknown) => void;
    shellTimeoutMs?: number;
  },
): Promise<Response> {
  const { status, scripts, hydrationData, signal, onError, shellTimeoutMs = 10_000 } = options;

  const controller = new AbortController();
  const abort = (reason?: unknown) => {
    if (!controller.signal.aborted) controller.abort(reason);
  };
  const onAbort = () => abort(signal?.reason);

  if (signal) {
    if (signal.aborted) abort(signal.reason);
    else signal.addEventListener("abort", onAbort, { once: true });
  }

  let timeout: ReturnType<typeof setTimeout> | undefined;
  if (shellTimeoutMs > 0) {
    timeout = setTimeout(() => abort(new Error("SSR shell timeout")), shellTimeoutMs);
  }

  try {
    const reactStream = await renderToReadableStream(element, {
      signal: controller.signal,
      onError(error) {
        onError?.(error);
      },
    });

    const body = concatReadableStreams(
      textStream(documentStart()),
      reactStream,
      textStream(documentEnd(scripts, hydrationData)),
    );

    return new Response(body, {
      status,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  } finally {
    if (timeout) clearTimeout(timeout);
    if (signal) signal.removeEventListener("abort", onAbort);
  }
}

function textStream(text: string): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    },
  });
}

function concatReadableStreams(
  ...streams: ReadableStream<Uint8Array>[]
): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for (const stream of streams) {
          const reader = stream.getReader();
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) controller.enqueue(value);
          }
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });
}

function getResponseStatus(context: { statusCode: number; errors?: unknown }): number {
  const errors = context.errors;
  if (!errors || typeof errors !== "object") return context.statusCode;
  const values = Object.values(errors as Record<string, unknown>);
  if (values.length === 0) return context.statusCode;
  let status = 500;
  for (const err of values) {
    if (isRouteErrorResponse(err)) {
      status = err.status;
    } else if (err instanceof Response) {
      status = err.status;
    }
  }
  return status;
}

function getHydrationData(context: {
  loaderData?: unknown;
  actionData?: unknown;
  errors?: unknown;
}): unknown {
  const loaderData = context.loaderData ?? {};
  const actionData = context.actionData ?? {};
  const errors = context.errors;
  const hasErrors =
    errors && typeof errors === "object" && Object.keys(errors as object).length > 0;
  return {
    loaderData,
    actionData,
    ...(hasErrors ? { errors: serializeErrors(errors as Record<string, unknown>) } : {}),
  };
}

function serializeErrors(errors: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(errors)) {
    if (isRouteErrorResponse(value)) {
      out[key] = {
        status: value.status,
        statusText: value.statusText,
        ...(value.data !== undefined ? { data: value.data } : {}),
      };
    } else if (value instanceof Error) {
      out[key] = { message: value.message, __type: "Error" };
    } else {
      out[key] = value;
    }
  }
  return out;
}
