import api from './api';

export async function sendMovieChat(message, context, { signal } = {}) {
    const csrfUrl = new URL('/sanctum/csrf-cookie', api.defaults.baseURL);
    await api.get(csrfUrl.href, { signal });
    const response = await api.post('/v1/recommendations/chat', { message, context }, { signal });
    return response.data;
}
