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

export type RouteComponentProps<Data = unknown> = {
  data?: Data;
  params: Record<string, string | undefined>;
};

export type RouteModule<Data = unknown> = {
  default: (props: RouteComponentProps<Data>) => unknown;
  loader?: (args: LoaderArgs) => Promise<Data> | Data;
  action?: (args: ActionArgs) => Promise<unknown> | unknown;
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
