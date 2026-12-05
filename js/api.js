// js/api.js
export const API_BASE_URL = 'https://dev-cms-carlos-mario.vercel.app';
const API_KEY_STORAGE = 'devblog_admin_api_key';

export function getApiKey() {
    return sessionStorage.getItem(API_KEY_STORAGE) || '';
}

export function setApiKey(key) {
    sessionStorage.setItem(API_KEY_STORAGE, key.trim());
}

export function clearApiKey() {
    sessionStorage.removeItem(API_KEY_STORAGE);
}

function formatApiError(data, status) {
    if (!data) return `Error HTTP ${status}`;
    if (typeof data.detail === 'string') return data.detail;
    if (Array.isArray(data.detail)) {
        return data.detail
            .map((item) => {
                const field = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : 'campo';
                return `${field}: ${item.msg}`;
            })
            .join(' | ');
    }
    return data.message || `Error HTTP ${status}`;
}

export async function apiRequest(endpoint, options = {}) {
    const { auth = false, headers: customHeaders = {}, ...rest } = options;

    const headers = {
        'Content-Type': 'application/json',
        ...customHeaders
    };

    if (auth) {
        const apiKey = getApiKey();
        if (!apiKey) {
            throw new Error('No hay una X-API-Key activa. Inicia sesión nuevamente.');
        }
        headers['X-API-Key'] = apiKey;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...rest,
        headers
    });

    if (response.status === 204) {
        return { data: null, headers: response.headers };
    }

    let data = null;
    try {
        data = await response.json();
    } catch {
        data = null;
    }

    if (!response.ok) {
        const error = new Error(formatApiError(data, response.status));
        error.status = response.status;
        throw error;
    }

    return { data, headers: response.headers };
}

// --- Health ---
export async function checkHealth() {
    const { data } = await apiRequest('/');
    return data;
}

// --- Posts ---
export async function getPosts(status = '') {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    const { data } = await apiRequest(`/api/posts${query}`);
    return Array.isArray(data) ? data : [];
}

export async function getPostById(postId) {
    const { data } = await apiRequest(`/api/posts/${encodeURIComponent(postId)}`);
    return data;
}

export async function createPost(payload) {
    const { data } = await apiRequest('/api/posts', {
        method: 'POST',
        auth: true,
        body: JSON.stringify(payload)
    });
    return data;
}

export async function updatePost(postId, payload) {
    const { data } = await apiRequest(`/api/posts/${encodeURIComponent(postId)}`, {
        method: 'PUT',
        auth: true,
        body: JSON.stringify(payload)
    });
    return data;
}

export async function deletePost(postId) {
    const { data } = await apiRequest(`/api/posts/${encodeURIComponent(postId)}`, {
        method: 'DELETE',
        auth: true
    });
    return data;
}

// --- Landing ---
export async function getLanding() {
    const { data, headers } = await apiRequest('/api/landing');
    const config = data && typeof data === 'object' && 'config' in data ? data.config : (data || {});
    const isDefault = headers.get('X-CMS-Config-Default') === 'true';
    return { config, isDefault };
}

export async function updateLanding(config) {
    const { data } = await apiRequest('/api/landing', {
        method: 'PUT',
        auth: true,
        body: JSON.stringify({ config })
    });
    return data && typeof data === 'object' && 'config' in data ? data.config : data;
}

// --- Contact ---
export async function sendContactMessage(payload) {
    const { data } = await apiRequest('/api/contact', {
        method: 'POST',
        body: JSON.stringify(payload)
    });
    return data;
}

export async function getContactMessages(status = '') {
    const query = status ? `?status=${encodeURIComponent(status)}` : '';
    const { data } = await apiRequest(`/api/contact${query}`, { auth: true });
    return Array.isArray(data) ? data : [];
}

export async function updateContactMessageStatus(messageId, status) {
    const { data } = await apiRequest(`/api/contact/${encodeURIComponent(messageId)}`, {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify({ status })
    });
    return data;
}

export async function deleteContactMessage(messageId) {
    const { data } = await apiRequest(`/api/contact/${encodeURIComponent(messageId)}`, {
        method: 'DELETE',
        auth: true
    });
    return data;
}

// --- Activity & Metrics ---
export function trackActivity(event_name = 'navigation_view', target = window.location.pathname, meta = {}) {
    return apiRequest('/api/activity', {
        method: 'POST',
        body: JSON.stringify({ event_name, target, meta })
    }).catch(() => null);
}

export async function getMetrics() {
    const { data } = await apiRequest('/api/metrics');
    return data;
}