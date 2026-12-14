const API_URL = ""; // same-origin /api (or set VITE_API_URL for direct backend)

export const apiUrl = (path) => `${API_URL}${path}`;

export async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  return { res, data };
}

export async function authFetch(path, options = {}) {
  const { res, data } = await apiFetch(path, options);
  if (res.status === 401) {
    throw new Error("SESSION_EXPIRED");
  }
  if (!res.ok) {
    const err = new Error((data && data.error) || "Request failed");
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}