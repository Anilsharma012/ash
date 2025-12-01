// Import the existing API URL creation logic
import { createApiUrl } from "./api";
import { safeReadResponse } from "./response-utils";
import {
  logError,
  getErrorMessage,
  handleNetworkError,
  safeConsoleError,
} from "./error-utils";

// Rate limiting to prevent rapid API call loops
const apiCallTracker = new Map<string, { count: number; lastCall: number }>();
const RATE_LIMIT_WINDOW = 5000; // 5 seconds
const MAX_CALLS_PER_WINDOW = 10;

// Make API helper available globally
function api(p: string, o: any = {}) {
  const t = localStorage.getItem("token");

  // Rate limiting check
  const now = Date.now();
  const callKey = `${p}-${o.method || "GET"}`;
  const tracker = apiCallTracker.get(callKey) || { count: 0, lastCall: 0 };

  // Reset counter if window has passed
  if (now - tracker.lastCall > RATE_LIMIT_WINDOW) {
    tracker.count = 0;
  }

  // Check if rate limit exceeded
  if (tracker.count >= MAX_CALLS_PER_WINDOW) {
    const error = new Error(
      `Rate limit exceeded for ${callKey}. Too many calls in ${RATE_LIMIT_WINDOW}ms.`,
    );
    logError("Global API rate limit", error, {
      endpoint: p,
      callCount: tracker.count,
    });

    return Promise.resolve({
      ok: false,
      status: 429,
      success: false,
      data: {
        success: false,
        error: "Too many requests. Please wait a moment and try again.",
        errorType: "RateLimitError",
      },
      json: {
        success: false,
        error: "Too many requests. Please wait a moment and try again.",
        errorType: "RateLimitError",
      },
    });
  }

  // Update tracker
  tracker.count++;
  tracker.lastCall = now;
  apiCallTracker.set(callKey, tracker);

  // Use the existing API URL logic to construct the proper URL
  const url = createApiUrl(p);

  console.log("🚀 Global API call:", {
    endpoint: p,
    url: url,
    method: o.method || "GET",
    hasToken: !!t,
    hasBody: !!o.body,
    callCount: tracker.count,
  });

  // Handle body - if it's already a string, use it as-is, otherwise stringify
  let bodyContent;
  if (o.body) {
    if (typeof o.body === "string") {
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
  })
    .then(async (r) => {
      console.log("✅ Global API response:", {
        url: url,
        status: r.status,
        ok: r.ok,
        statusText: r.statusText,
      });

      const { ok, status, data } = await safeReadResponse(r);

      return {
        ok,
        status,
        success: ok,
        data: data,
        json: data, // Keep for compatibility
      };
    })
    .catch((error) => {
      // Use consistent error logging - avoid [object Object] display
      const errorMessage = getErrorMessage(error);
      const userMessage = handleNetworkError(error);

      logError("Global API error", error, {
        url: url,
        endpoint: p,
        errorMessage: errorMessage,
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
          errorType: error?.name || "NetworkError",
        },
        json: {
          success: false,
          error: userMessage,
          originalError: errorMessage,
          errorType: error?.name || "NetworkError",
        },
      };

      return failedResponse;
    });
}

// Make it globally available
(window as any).api = api;

export { api };
