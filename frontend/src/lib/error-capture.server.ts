/**
 * Server-side error recording for OfficialCare.
 *
 * Replaces Base44's managed Cloudflare/feed reporter. Keeps useful pieces:
 * message/stack truncation, env-secret scrubbing, and safe no-throw recording.
 * Wire a third-party sink (Sentry, etc.) inside `emit` later if needed.
 */

type ErrorMeta = {
  name?: string;
  id?: string;
  source?: string;
};

const SECRET_MIN_CHARS = 8;
const NAME_MAX_CHARS = 64;
const MESSAGE_MAX_BYTES = 500;
const STACK_MAX_BYTES = 4 * 1024;

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const recorded = new WeakMap<Request, Set<unknown>>();

function cutBytes(text: string, maxBytes: number) {
  const bytes = encoder.encode(text);
  if (bytes.length <= maxBytes) return text;
  let end = maxBytes;
  while (end > 0 && (bytes[end] & 0xc0) === 0x80) end -= 1;
  return decoder.decode(bytes.subarray(0, end));
}

function cutStack(stack: string) {
  const cut = cutBytes(stack, STACK_MAX_BYTES);
  const lineEnd = cut === stack ? -1 : cut.lastIndexOf("\n");
  return lineEnd > 0 ? cut.slice(0, lineEnd) : cut;
}

function scrubber() {
  const secrets = Object.values(process.env)
    .filter(
      (value): value is string =>
        typeof value === "string" && value.length >= SECRET_MIN_CHARS,
    )
    .sort((a, b) => b.length - a.length);

  return (text: string) =>
    secrets.reduce(
      (scrubbed, secret) => scrubbed.split(secret).join("[redacted]"),
      text,
    );
}

function safely(report: () => void) {
  try {
    report();
  } catch {
    // Recording must never change the request outcome.
  }
}

function statusFromError(error: unknown, fallback = 500) {
  if (!error || typeof error !== "object") return fallback;
  const candidate =
    "status" in error
      ? Number((error as { status?: unknown }).status)
      : "statusCode" in error
        ? Number((error as { statusCode?: unknown }).statusCode)
        : NaN;
  if (Number.isInteger(candidate) && candidate >= 400 && candidate <= 599) {
    return candidate;
  }
  return fallback;
}

function emit(
  request: Request | undefined,
  error: unknown,
  extras: { status: number; fn?: string; route?: string },
) {
  if (extras.status < 500) return;
  if (request) {
    const seen = recorded.get(request);
    if (seen?.has(error)) return;
    recorded.set(request, (seen ?? new Set()).add(error));
  }

  const scrub = scrubber();
  const raw =
    typeof error === "string"
      ? error
      : error instanceof Error
        ? error.message
        : error &&
            typeof error === "object" &&
            "message" in error &&
            typeof (error as { message?: unknown }).message === "string"
          ? (error as { message: string }).message
          : "";

  if (!raw.trim()) return;

  const name =
    error instanceof Error && typeof error.name === "string"
      ? Array.from(scrub(error.name)).slice(0, NAME_MAX_CHARS).join("")
      : undefined;

  console.error("[error-capture]", {
    status: extras.status,
    name,
    message: cutBytes(scrub(raw), MESSAGE_MAX_BYTES),
    stack:
      error instanceof Error && typeof error.stack === "string"
        ? cutStack(scrub(error.stack))
        : undefined,
    fn: extras.fn,
    route: extras.route,
    method: request?.method,
    url: request?.url,
  });
}

export function recordFunctionError(error: unknown, meta?: ErrorMeta) {
  safely(() => {
    emit(undefined, error, {
      status: statusFromError(error, 500),
      fn: meta?.name ?? meta?.id ?? meta?.source,
    });
  });
}

export function recordRequestError(request: Request, error: unknown) {
  safely(() => {
    emit(request, error, { status: statusFromError(error, 500) });
  });
}

export function recordRouteError(
  request: Request,
  error: unknown,
  route?: string,
) {
  safely(() => {
    emit(request, error, { status: 500, route });
  });
}

export function recordErrorResponse(request: Request, response: Response) {
  safely(() => {
    if (response.status < 500) return;
    if (recorded.has(request)) return;
    emit(request, `HTTP ${response.status}`, { status: response.status });
  });
}
