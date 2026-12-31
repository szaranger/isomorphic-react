import { hydrate } from "virtual:isomorphic-react/client";

hydrate({
  onRecoverableError(error, errorInfo) {
    console.error("[hydration]", error, errorInfo);
  },
});
