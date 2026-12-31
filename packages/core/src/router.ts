export type LoaderArgs<
  Params extends Record<string, string | undefined> = Record<string, string | undefined>,
> = {
  request: Request;
  params: Params;
};

export type ActionArgs<
  Params extends Record<string, string | undefined> = Record<string, string | undefined>,
> = {
  request: Request;
  params: Params;
};

export type SearchValidator = (searchParams: URLSearchParams) => Record<string, unknown>;

export type RouteLoaderArgs<
  Validator extends SearchValidator,
  Params extends Record<string, string | undefined> = Record<string, string | undefined>,
> = LoaderArgs<Params> & {
  search: ReturnType<Validator>;
};

export type RouteActionArgs<
  Validator extends SearchValidator,
  Params extends Record<string, string | undefined> = Record<string, string | undefined>,
> = ActionArgs<Params> & {
  search: ReturnType<Validator>;
};

export type RouteSearchProps<Validator extends SearchValidator> = {
  search: ReturnType<Validator>;
};

export type RouteComponentProps<Data = unknown> = {
  data?: Data;
  params: Record<string, string | undefined>;
};

export type RouteModule<
  Data = unknown,
  Validator extends SearchValidator | undefined = undefined,
> = {
  default: (
    props: RouteComponentProps<Data> &
      (Validator extends SearchValidator ? RouteSearchProps<Validator> : object),
  ) => unknown;
  validateSearch?: Validator;
  loader?: (
    args: LoaderArgs &
      (Validator extends SearchValidator ? { search: ReturnType<Validator> } : object),
  ) => Promise<Data> | Data;
  action?: (
    args: ActionArgs &
      (Validator extends SearchValidator ? { search: ReturnType<Validator> } : object),
  ) => Promise<unknown> | unknown;
};

export type RouteDefinition = {
  id: string;
  path?: string;
  index?: boolean;
  file: string;
  children?: RouteDefinition[];
};

export type RouteManifest = {
  routes: RouteDefinition[];
};

export function defineRoutes(routes: RouteDefinition[]): RouteManifest {
  const ids = new Set<string>();
  const validate = (items: RouteDefinition[]) => {
    for (const route of items) {
      if (!route.id || ids.has(route.id)) {
        throw new Error(`Missing or duplicate route id: ${route.id}`);
      }
      ids.add(route.id);
      if (route.index && (route.path || route.children?.length)) {
        throw new Error(`Index route "${route.id}" cannot have a path or children`);
      }
      if (
        route.file &&
        (route.file.includes("\\") ||
          route.file.includes(":") ||
          route.file.startsWith("/") ||
          route.file.split("/").some((part) => part === "." || part === "..") ||
          /\.server\.[^.]+$/.test(route.file))
      ) {
        throw new Error(`Invalid route file: ${route.file}`);
      }
      if (route.children) validate(route.children);
    }
  };
  validate(routes);
  return { routes };
}
