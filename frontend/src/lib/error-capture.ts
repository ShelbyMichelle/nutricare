import {
  recordErrorResponse,
  recordFunctionError,
  recordRequestError,
  recordRouteError,
} from "@/lib/error-capture.server";

/**
 * Next.js stand-in for Base44/TanStack Start error-capture middlewares.
 *
 * Those middlewares ran on every server function / request. Here, wrap a route
 * handler (or any async server work) so failures are recorded and rethrown /
 * returned unchanged.
 */

export {
  recordErrorResponse,
  recordFunctionError,
  recordRequestError,
  recordRouteError,
};

/** Wrap an API/route handler: log thrown errors and 5xx responses, then rethrow / return. */
export function withErrorCapture<TArgs extends unknown[], TResult>(
  name: string,
  handler: (...args: TArgs) => Promise<TResult>,
) {
  return async (...args: TArgs): Promise<TResult> => {
    const request = args.find((arg) => arg instanceof Request) as
      | Request
      | undefined;

    try {
      const result = await handler(...args);
      if (request && result instanceof Response) {
        recordErrorResponse(request, result);
      }
      return result;
    } catch (error) {
      if (request) recordRequestError(request, error);
      else recordFunctionError(error, { name });
      throw error;
    }
  };
}
