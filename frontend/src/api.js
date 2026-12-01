const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export async function request(path, { method = 'GET', token, body, signal } = {}) {
    const headers = {};
    if (token)
        headers.Authorization = `Bearer ${token}`;
    if (body !== undefined)
        headers['Content-Type'] = 'application/json';
    const res = await fetch(`${BASE}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok)
        throw new Error(data.message || `Request failed (${res.status})`);
    return data;
}
export const api = {
    users: () => request('/demo/users'), login: userId => request('/demo/login', { method: 'POST', body: { userId } }),
    communities: (token, signal) => request('/communities', { token, signal }),
    create: (body, token) => request('/communities', { method: 'POST', body, token }),
    join: (id, token) => request(`/communities/${id}/membership`, { method: 'PUT', token }),
    leave: (id, token) => request(`/communities/${id}/membership`, { method: 'DELETE', token }),
    posts: (id, sort, page, token, signal) => request(`/communities/${id}/posts?sort=${sort}&page=${page}&limit=5`, { token, signal }),
    comments: (id, token, signal) => request(`/posts/${id}/comments`, { token, signal }),
    moderate: (id, type, itemId, token) => request(`/communities/${id}/moderation/${type}/${itemId}`, { method: 'DELETE', token })
};
