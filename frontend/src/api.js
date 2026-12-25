import { API_URL, IS_DEBUG } from './config';

export const UNAUTHORIZED_EVENT = 'idea-forum:unauthorized';

async function request(path, options = {}) {
    // Accept нужен, чтобы прокси авторизации отвечал 401, а не страницей входа
    const headers = { Accept: 'application/json', ...options.headers };
    const res = await fetch(`${API_URL}${path}`, { ...options, headers });
    if (IS_DEBUG)
        console.log(`Запрос по пути idea-forum: ${API_URL}${path}`)

    if (!res.ok) {
        if (res.status === 401) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
        let detail = '';
        try { detail = (await res.json()).detail; } catch { /* тело не JSON */ }
        throw new Error(detail || `HTTP ${res.status}`);
    }
    if (res.status === 204) return true;
    return await res.json();
}

const json = (method, body) => ({
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
});

export const attachmentUrl = filename => `${API_URL}/uploads/${encodeURIComponent(filename)}`;

export const api = {
    getIssues: () => request('/api/issues'),

    // username нужен, чтобы backend мог вернуть voted_by_user
    getIssueDetails: (id, username) =>
        request(`/api/issues/${id}${username ? `?username=${encodeURIComponent(username)}` : ''}`),

    createIssue: (label, description, created_by) =>
        request('/api/issues', json('POST', { label, description, created_by })),

    deleteIssue: id => request(`/api/issues/${id}`, { method: 'DELETE' }),

    updateStatus: (id, status) =>
        request(`/api/issues/${id}/status`, json('PATCH', { status })),

    addVote: (issue_id, username) =>
        request('/api/issues/votes', json('POST', { issue_id, username })),

    deleteVote: (issue_id, username) =>
        request('/api/issues/votes', json('DELETE', { issue_id, username })),

    addComment: (issue_id, text, parent_id, username) =>
        request('/api/issues/comments', json('POST', {
            issue_id, text, username, parent_id: parent_id || null,
        })),

    deleteComment: id => request(`/api/issues/comments/${id}`, { method: 'DELETE' }),

    addAttachment: (issue_id, file) => {
        const form = new FormData();
        form.append('file', file);
        return request(`/api/issues/${issue_id}/attachments`, { method: 'POST', body: form });
    },

    deleteAttachment: (issue_id, attachment_id) =>
        request(`/api/issues/${issue_id}/attachments/${attachment_id}`, { method: 'DELETE' }),
};
