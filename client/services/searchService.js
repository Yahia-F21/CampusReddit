const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export const search = async ({ q, type = 'all', page = 1, limit = 10 }) => {
  const params = new URLSearchParams();
  if (q !== undefined && q !== null) {
    params.set('q', q);
  }
  params.set('type', type);
  params.set('page', String(page));
  params.set('limit', String(limit));

  const response = await fetch(`${API_BASE_URL}/search?${params.toString()}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || 'Search request failed');
    error.status = response.status;
    throw error;
  }

  return data;
};
