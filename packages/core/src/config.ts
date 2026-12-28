export type AppConfig = {
  nodeEnv: "development" | "test" | "production";
  port: number;
  logLevel: string;
};

export type IsomorphicReactConfig = {
  /** Directory containing route modules (default: "src/routes") */
  routesDir?: string;
  /** App source directory (default: "src") */
  appDir?: string;
  rendering?: {
    mode?: "ssr" | "static";
  };
  server?: {
    port?: number;
  };
};

export function defineConfig(config: IsomorphicReactConfig): IsomorphicReactConfig {
  return config;
}
