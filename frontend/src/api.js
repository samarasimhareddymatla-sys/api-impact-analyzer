export async function api(path, method = 'GET', body = {}) {
  const response = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({ error: 'Check that the backend is running.' }));
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('signedout'));
    throw Object.assign(new Error(data.error || 'Request failed.'), { status: response.status });
  }
  return data;
}
