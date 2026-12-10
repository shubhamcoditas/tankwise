export class HttpError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new HttpError(404, "not_found", `${what} not found`);
export const conflict = (message: string) => new HttpError(409, "conflict", message);
export const badRequest = (message: string, details?: unknown) => new HttpError(400, "bad_request", message, details);
export const forbidden = (message = "You do not have permission to do this") => new HttpError(403, "forbidden", message);
