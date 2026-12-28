import type { ReactElement } from "react";
import { renderToReadableStream } from "react-dom/server";

export type RenderToHtmlResponseOptions = {
  /** HTTP status code (default: 200) */
  status?: number;
  /** Response headers to merge */
  headers?: HeadersInit;
  /** Abort signal to cancel rendering */
  signal?: AbortSignal;
  /**
   * Abort rendering if the shell is not ready within this time.
   * Set to 0 to disable. (default: 10000)
   */
  shellTimeoutMs?: number;
  /** If true, wait for all content (including Suspense) before responding. */
  waitForAllReady?: boolean;
  /** Called when rendering errors occur (shell or streaming). */
  onError?: (error: unknown) => void;
};

export async function renderToHtmlResponse(
  element: ReactElement,
  options: RenderToHtmlResponseOptions = {},
): Promise<Response> {
  const {
    status = 200,
    headers: extraHeaders,
    signal,
    shellTimeoutMs = 10_000,
    waitForAllReady = false,
    onError,
  } = options;

  const controller = new AbortController();
  const onAbort = () => controller.abort(signal?.reason);
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason);
    else signal.addEventListener("abort", onAbort, { once: true });
  }

  let timeout: ReturnType<typeof setTimeout> | undefined;
  if (shellTimeoutMs > 0) {
    timeout = setTimeout(() => {
      controller.abort(new Error("SSR shell timeout"));
    }, shellTimeoutMs);
  }

  try {
    const stream = await renderToReadableStream(element, {
      signal: controller.signal,
      onError(error: unknown) {
        onError?.(error);
      },
    });

    if (waitForAllReady) {
      await stream.allReady;
    }

    const headers = new Headers(extraHeaders);
    if (!headers.has("content-type")) {
      headers.set("content-type", "text/html; charset=utf-8");
    }

    return new Response(stream, { status, headers });
  } finally {
    if (timeout) clearTimeout(timeout);
    if (signal) signal.removeEventListener("abort", onAbort);
  }
}
