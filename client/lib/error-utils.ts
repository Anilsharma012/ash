/**
 * Utility functions for consistent error handling and message extraction
 */

export interface ErrorInfo {
  message: string;
  type: string;
  name: string;
  stack?: string;
}

/**
 * Safely extracts a human-readable error message from any error object
 */
export const getErrorMessage = (error: any): string => {
  if (typeof error === "string") {
    return error;
  }

  if (error?.message && typeof error.message === "string") {
    return error.message;
  }

  if (error?.error && typeof error.error === "string") {
    return error.error;
  }

  // Try common error properties
  if (error?.data?.error && typeof error.data.error === "string") {
    return error.data.error;
  }

  if (error?.data?.message && typeof error.data.message === "string") {
    return error.data.message;
  }

  // Try to get a meaningful description from the error object
  if (error?.toString && typeof error.toString === "function") {
    try {
      const stringified = error.toString();
      if (
        stringified &&
        stringified !== "[object Object]" &&
        stringified !== "[object Promise]"
      ) {
        return stringified;
      }
    } catch {
      // toString failed, continue to fallbacks
    }
  }

  // Try JSON.stringify as last resort before fallback
  if (error && typeof error === "object") {
    try {
      const jsonString = JSON.stringify(error);
      if (jsonString && jsonString !== "{}" && jsonString.length < 200) {
        return jsonString;
      }
    } catch {
      // JSON.stringify failed, use fallback
    }
  }

  // Final fallback for objects that don't stringify well
  return "An unexpected error occurred";
};

/**
 * Safely copies an object, ensuring all values are stringifiable
 */
const safeCopyObject = (obj: any): Record<string, any> => {
  if (!obj || typeof obj !== "object") {
    return {};
  }

  const result: Record<string, any> = {};

  try {
    for (const [key, value] of Object.entries(obj)) {
      if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
      ) {
        result[key] = value;
      } else if (value === null || value === undefined) {
        result[key] = String(value);
      } else {
        // Convert complex objects to strings
        try {
          result[key] = JSON.stringify(value);
        } catch {
          result[key] = String(value);
        }
      }
    }
  } catch {
    // If object iteration fails, return empty object
    return {};
  }

  return result;
};

/**
 * Safe console error function that prevents [object Object] displays
 */
export const safeConsoleError = (message: string, ...args: any[]) => {
  try {
    const safeArgs = args.map((arg) => {
      if (
        typeof arg === "string" ||
        typeof arg === "number" ||
        typeof arg === "boolean"
      ) {
        return arg;
      }

      if (arg === null || arg === undefined) {
        return String(arg);
      }

      // For objects, try to extract meaningful information
      if (typeof arg === "object") {
        return safeCopyObject(arg);
      }

      return String(arg);
    });

    console.error(message, ...safeArgs);
  } catch {
    // Ultimate fallback
    console.error(message, "Error details could not be displayed");
  }
};

/**
 * Extracts detailed error information for logging purposes
 */
export const getErrorInfo = (error: any): ErrorInfo => {
  return {
    message: getErrorMessage(error),
    type: typeof error,
    name: error?.name || "Unknown",
    stack: error?.stack,
  };
};

/**
 * Logs an error with consistent formatting, preventing [object Object] displays
 */
export const logError = (
  context: string,
  error: any,
  additional?: Record<string, any>,
) => {
  try {
    const errorInfo = getErrorInfo(error);

    // Create a safe log object with guaranteed string values
    const safeLogData = {
      message: String(errorInfo.message || "Unknown error"),
      name: String(errorInfo.name || "Unknown"),
      type: String(errorInfo.type || "unknown"),
      ...(additional ? safeCopyObject(additional) : {}),
    };

    console.error(`❌ ${context}:`, safeLogData);

    // Log stack trace separately for better readability
    if (errorInfo.stack && typeof errorInfo.stack === "string") {
      console.error(`Stack trace for ${context}:`, errorInfo.stack);
    }
  } catch (logErrorException) {
    // Fallback if even error logging fails
    console.error(`❌ ${context}: Error logging failed`, String(error));
  }
};

/**
 * Handles network errors with specific messaging
 */
export const handleNetworkError = (error: any): string => {
  const message = getErrorMessage(error);

  if (error?.name === "AbortError") {
    return "Request timed out. Please try again.";
  }

  if (message.includes("Failed to fetch") || error?.name === "TypeError") {
    return "Network error. Please check your connection and try again.";
  }

  if (message.includes("body stream already read")) {
    return "Request processing error. Please try again.";
  }

  return message || "Network error occurred";
};

/**
 * Determines if an error is a network/connectivity issue
 */
export const isNetworkError = (error: any): boolean => {
  const message = getErrorMessage(error);

  return (
    error?.name === "TypeError" ||
    error?.name === "AbortError" ||
    message.includes("Failed to fetch") ||
    message.includes("Network error") ||
    message.includes("fetch")
  );
};

/**
 * Creates a user-friendly error message from API response errors
 */
export const getApiErrorMessage = (
  response: any,
  defaultMessage: string = "An error occurred",
): string => {
  if (response?.data?.error) {
    return response.data.error;
  }

  if (response?.data?.message) {
    return response.data.message;
  }

  if (response?.error) {
    return response.error;
  }

  if (response?.message) {
    return response.message;
  }

  return defaultMessage;
};
