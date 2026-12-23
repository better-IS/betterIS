// Errors that code can tell apart by `code`; `message` is only for reading, so a changed translation never changes what the app does.
// login: IS or ISKaM wants a sign-in · timeout: no answer in time · network: the connection failed · http: an error status (in `status`)
// page: not the page that was expected · invalid: a request that is never sent · verify: the result could not be confirmed · missing: nothing to show
export class AppError extends Error {
  constructor(code, message = code, status = 0) { super(message); this.name = 'AppError'; this.code = code; this.status = status; }
}
// a DOMException has a numeric `code` of its own, so only our errors are asked
export const codeOf = e => e instanceof AppError ? e.code : '';
export const isLogin = e => codeOf(e) === 'login';
// what fetch threw: it gave up waiting, or the connection failed
export const netError = (e, noAnswer, broken) => e?.name === 'TimeoutError' ? new AppError('timeout', noAnswer) : new AppError('network', broken);
