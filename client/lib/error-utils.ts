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
  if (typeof error === 'string') {
    return error;
  }

  if (error?.message) {
    return error.message;
  }

  if (error?.error) {
    return error.error;
  }

  if (error?.toString && typeof error.toString === 'function') {
    const stringified = error.toString();
    if (stringified !== '[object Object]') {
      return stringified;
    }
  }

  // Fallback for objects that don't stringify well
  return 'An unexpected error occurred';
};

/**
 * Extracts detailed error information for logging purposes
 */
export const getErrorInfo = (error: any): ErrorInfo => {
  return {
    message: getErrorMessage(error),
    type: typeof error,
    name: error?.name || 'Unknown',
    stack: error?.stack
  };
};

/**
 * Logs an error with consistent formatting
 */
export const logError = (context: string, error: any, additional?: Record<string, any>) => {
  const errorInfo = getErrorInfo(error);
  
  console.error(`❌ ${context}:`, {
    message: errorInfo.message,
    name: errorInfo.name,
    type: errorInfo.type,
    ...additional
  });
  
  // Log stack trace separately for better readability
  if (errorInfo.stack) {
    console.error(`Stack trace for ${context}:`, errorInfo.stack);
  }
};

/**
 * Handles network errors with specific messaging
 */
export const handleNetworkError = (error: any): string => {
  const message = getErrorMessage(error);
  
  if (error?.name === 'AbortError') {
    return 'Request timed out. Please try again.';
  }
  
  if (message.includes('Failed to fetch') || error?.name === 'TypeError') {
    return 'Network error. Please check your connection and try again.';
  }
  
  if (message.includes('body stream already read')) {
    return 'Request processing error. Please try again.';
  }
  
  return message || 'Network error occurred';
};

/**
 * Determines if an error is a network/connectivity issue
 */
export const isNetworkError = (error: any): boolean => {
  const message = getErrorMessage(error);
  
  return (
    error?.name === 'TypeError' ||
    error?.name === 'AbortError' ||
    message.includes('Failed to fetch') ||
    message.includes('Network error') ||
    message.includes('fetch')
  );
};

/**
 * Creates a user-friendly error message from API response errors
 */
export const getApiErrorMessage = (response: any, defaultMessage: string = 'An error occurred'): string => {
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
