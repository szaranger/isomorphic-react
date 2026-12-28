export class FrameworkError extends Error {
  readonly status: number;
  readonly expose: boolean;

  constructor(
    message: string,
    options: { status?: number; expose?: boolean; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = "FrameworkError";
    this.status = options.status ?? 500;
    this.expose = options.expose ?? this.status < 500;
  }
}
