/** Error with a user-friendly message, thrown by the http client. */
export class ApiError extends Error {
  constructor(message, { status = 0, cause = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.cause = cause;
  }

  static from(error) {
    if (error instanceof ApiError) {
      return error;
    }
    const status = error.response?.status ?? 0;
    let message = "Something went wrong. Please try again.";
    if (error.code === "ECONNABORTED") {
      message = "The server took too long to respond.";
    } else if (status === 0) {
      message = "Can't reach the API. Is json-server running (npm run api)?";
    } else if (status === 404) {
      message = "Not found.";
    } else if (status >= 500) {
      message = "The server returned an error.";
    }
    return new ApiError(message, { status, cause: error });
  }
}
