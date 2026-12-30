export const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/u, "");

export async function apiRequest(path, options = {}) {
  if (!apiBaseUrl) {
    throw new Error("NEXT_PUBLIC_API_URL is not configured. Set it in .env.local and restart Next.js.");
  }

  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("The server returned an unreadable response.");
  }

  if (!response.ok || !result?.success) {
    const error = new Error(result?.message || "The request could not be completed.");
    error.status = response.status;
    throw error;
  }

  return result;
}
