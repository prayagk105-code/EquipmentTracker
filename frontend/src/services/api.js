export async function request(path, { body, method = 'GET', signal } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') {
    const { token } = await request('/auth/csrf', { signal });
    headers['X-CSRF-TOKEN'] = token;
  }

  let response;
  try {
    response = await fetch('/api' + path, {
      method, signal, headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('The server could not be reached. Try again.');
  }

  const hasJson = response.headers.get('content-type')?.includes('json');
  const data = hasJson ? await response.json() : undefined;
  if (!response.ok) {
    let message = data?.title || 'The request could not be completed.';
    if (response.status === 502) {
      message = import.meta.env.DEV
        ? 'The backend API is unavailable. Start it in a separate terminal, then try again.'
        : 'The backend API is unavailable. Try again shortly.';
    } else if (response.status >= 500) {
      message = 'The server could not complete the request. Try again.';
    }
    const error = new Error(message);
    error.status = response.status;
    error.fields = Object.fromEntries(
      Object.entries(data?.errors ?? {}).map(([field, messages]) => [field.toLowerCase(), messages[0]]),
    );
    throw error;
  }

  if (response.status !== 204 && data === undefined) {
    throw new Error('The server returned an unexpected response.');
  }
  return data;
}

export const equipmentApi = {
  list: signal => request('/equipment', { signal }),
  create: body => request('/equipment', { method: 'POST', body }),
  update: (id, body) => request('/equipment/' + id, { method: 'PUT', body }),
  remove: id => request('/equipment/' + id, { method: 'DELETE' }),
};

export const authApi = {
  session: signal => request('/auth/session', { signal }),
  login: body => request('/auth/login', { method: 'POST', body }),
  logout: () => request('/auth/logout', { method: 'POST' }),
};
