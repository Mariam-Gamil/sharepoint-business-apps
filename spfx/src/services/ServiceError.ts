import { Logger, LogLevel } from '@pnp/logging';

/** Error thrown by every service. `kind` lets the UI choose the right message. */
export type ServiceErrorKind = 'ListNotFound' | 'AccessDenied' | 'Conflict' | 'Unknown';

/** Extra data for a Conflict: the decision that is already saved (if it could be read). */
export interface IConflictDetails {
  reviewedBy?: string;
  currentStatus?: string;
}

/** Sets the prototype so instanceof works when compiled to ES5. */
const fixPrototype = (target: object, proto: object): void => {
  // The tsconfig lib is ES5, which has no setPrototypeOf type, but every browser SharePoint supports has the function.
  (Object as unknown as { setPrototypeOf(target: object, proto: object): void }).setPrototypeOf(target, proto);
};

export class ServiceError extends Error {
  public readonly kind: ServiceErrorKind;
  public readonly listTitle: string;
  public readonly status?: number;
  public readonly conflict?: IConflictDetails;

  public constructor(kind: ServiceErrorKind, listTitle: string, message: string, status?: number, conflict?: IConflictDetails) {
    super(message);
    this.name = 'ServiceError';
    this.kind = kind;
    this.listTitle = listTitle;
    this.status = status;
    this.conflict = conflict;
    fixPrototype(this, ServiceError.prototype);
  }
}

/** Thrown by a service before any request when a business rule blocks the write. */
export class ValidationError extends Error {
  public readonly reason: string;

  public constructor(reason: string) {
    super(`Validation failed: ${reason}`);
    this.name = 'ValidationError';
    this.reason = reason;
    fixPrototype(this, ValidationError.prototype);
  }
}

export const getStatus = (error: unknown): number | undefined => {
  const status = (error as { status?: unknown } | undefined)?.status;
  return typeof status === 'number' ? status : undefined;
};

/**
 * Turns any PnPjs error into a ServiceError and logs it with @pnp/logging.
 * The log line holds only the service, operation, list title and HTTP status: no item data and no personal data.
 */
export const toServiceError = (error: unknown, serviceName: string, operation: string, listTitle: string): ServiceError => {
  const status = getStatus(error);

  Logger.write(`${serviceName}.${operation} failed on list "${listTitle}" (status ${status ?? 'n/a'})`, LogLevel.Error);

  if (status === 404) {
    return new ServiceError('ListNotFound', listTitle, `List ${listTitle} not found. Run the provisioning script.`, status);
  }
  if (status === 401 || status === 403) {
    return new ServiceError('AccessDenied', listTitle, `You do not have access to the list ${listTitle}.`, status);
  }
  return new ServiceError('Unknown', listTitle, `Could not load data from the list ${listTitle}. Try again later.`, status);
};
