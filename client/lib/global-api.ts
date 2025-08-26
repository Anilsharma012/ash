// Import the existing API URL creation logic
import { createApiUrl } from "./api";
import { safeReadResponse } from "./response-utils";
import { logError, getErrorMessage, handleNetworkError } from "./error-utils";

// Make API helper available globally
function api(p: string, o: any = {}) {
  const t = localStorage.getItem("token");

  // Use the existing API URL logic to construct the proper URL
  const url = createApiUrl(p);

  console.log("🚀 Global API call:", {
    endpoint: p,
    url: url,
    method: o.method || "GET",
    hasToken: !!t,
    hasBody: !!o.body
  });

  // Handle body - if it's already a string, use it as-is, otherwise stringify
  let bodyContent;
  if (o.body) {
    if (typeof o.body === 'string') {
      bodyContent = o.body;
    } else {
      bodyContent = JSON.stringify(o.body);
    }
  }

  return fetch(url, {
    method: o.method || "GET",
    headers: {
      "Content-Type": "application/json",
      ...(o.headers || {}), // Use headers from options first
      ...(t ? { Authorization: `Bearer ${t}` } : {}),
    },
    body: bodyContent,
  }).then(async (r) => {
    console.log("✅ Global API response:", {
      url: url,
      status: r.status,
      ok: r.ok,
      statusText: r.statusText
    });

    const { ok, status, data } = await safeReadResponse(r);

    return {
      ok,
      status,
      success: ok,
      data: data,
      json: data, // Keep for compatibility
    };
  }).catch(error => {
    // Use consistent error logging - avoid [object Object] display
    const errorMessage = getErrorMessage(error);
    const userMessage = handleNetworkError(error);

    logError("Global API error", error, {
      url: url,
      endpoint: p,
      errorMessage: errorMessage
    });

    // Return a failed response instead of throwing
    const failedResponse = {
      ok: false,
      status: 0,
      success: false,
      data: {
        success: false,
        error: userMessage,
        originalError: errorMessage,
        errorType: error?.name || 'NetworkError'
      },
      json: {
        success: false,
        error: userMessage,
        originalError: errorMessage,
        errorType: error?.name || 'NetworkError'
      }
    };

    return failedResponse;
  });
}

// Make it globally available
(window as any).api = api;

export { api };
