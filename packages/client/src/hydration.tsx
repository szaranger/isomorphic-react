import { type ReactElement, StrictMode } from "react";
import { hydrateRoot } from "react-dom/client";

export type HydrateAppOptions = {
  /** React element to hydrate (usually router/app root). */
  element: ReactElement;
  /** Container element id. Default: "app" */
  containerId?: string;
  /** Wrap in React.StrictMode. Default: true */
  strictMode?: boolean;
  /** Called when hydration recovers from a mismatch/error. */
  onRecoverableError?: (error: unknown, errorInfo: unknown) => void;
};

/**
 * Hydrates a server-rendered app into the given container.
 * Framework-owned client entrypoint; apps call this from their browser entry.
 */
export function hydrateApp(options: HydrateAppOptions): void {
  const { element, containerId = "app", strictMode = true, onRecoverableError } = options;
  const container = document.getElementById(containerId);
  if (!container) {
    throw new Error(`App container #${containerId} not found`);
  }

  const app = strictMode ? <StrictMode>{element}</StrictMode> : element;
  hydrateRoot(container, app, {
    onRecoverableError(error, errorInfo) {
      if (onRecoverableError) {
        onRecoverableError(error, errorInfo);
        return;
      }
      console.error("[isomorphic-react:hydrate]", error, errorInfo);
    },
  });
}
