/** Fehler eines fremden Dienstes mit dem Status, den die App weitergibt. */
export class ServiceError extends Error {
  constructor(
    readonly status: 422 | 429 | 503,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const unavailable = (what: string) =>
  new ServiceError(503, "unavailable", `${what} ist gerade nicht erreichbar.`);

export const rateLimited = (what: string) =>
  new ServiceError(429, "rate_limited", `${what}: Limit erreicht.`);
