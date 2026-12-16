/**
 * A wrapper class for making HTTP requests using the Fetch API.
 * Provides a method to send HTTP requests with default and custom options.
 */
export class FetchWrapper {

  /**
   * Sends an HTTP request using the Fetch API.
   *
   * @param {string|URL} uri The URI of the resource to request.
   * @param {object} [options={}] Optional configuration object for the request.
   * @returns {Promise<object>} A promise that resolves with the parsed JSON response body.
   * @throws {Error} If the request fails or the response is invalid JSON.
   */
  async sendRequest(uri, options = {}) {
    const defaultOptions = {
      method: 'GET',
      cache: 'no-cache'
    }
    const requestOptions = {
      ...defaultOptions,
      ...options,
      headers: {
        ...defaultOptions.headers,
        ...options.headers,
      }
    };
    try {
      const response = await fetch(uri, requestOptions);

      if (!response.ok) {
        const errorInfo = await response.json();
        throw new CustomError(`Request failed with status ${response.status}`, response.status, errorInfo);
      }
      return await response.json();
    } catch (error) {
      console.error('Error during fetch operation:', error);
      throw error;
    }
  }
}

/**
 * Represents an HTTP error with details from the server.
 */
export class CustomError extends Error {
  /**
   * Creates an HTTP error.
   *
   * @param {string} message The error message.
   * @param {number} code The HTTP status code.
   * @param {object} details The error details from the server.
   */
  constructor(message, code, details) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.details = details;

    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }
}
