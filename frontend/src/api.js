// Vite forwards /api to Express in development. Cookies travel with the request.
export async function api(path, method = 'GET', data = {}) {
  const options = { method };
  if (method !== 'GET') {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(data);
  }

  const response = await fetch('/api' + path, options);
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Cannot reach the API. Check that the backend is running.');
  }

  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.error || 'Request failed.');
    error.status = response.status;
    throw error;
  }
  return result;
}
