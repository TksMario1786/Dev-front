// js/admin-contact.js
import {
    getContactMessages,
    updateContactMessageStatus,
    deleteContactMessage
} from './api.js';

const STATUS_LABELS = {
    unread: 'No leído',
    read: 'Leído',
    archived: 'Archivado'
};

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatDate(isoDate) {
    if (!isoDate) return '—';
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('es-MX', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    }).format(date);
}

export function initContactManager({ notify, onAuthError }) {
    const listContainer = document.getElementById('contact-list');
    const filterSelect = document.getElementById('contact-filter-status');
    const countBadge = document.getElementById('contact-count');
    const unreadBadge = document.getElementById('contact-unread-badge');
    const reloadBtn = document.getElementById('contact-reload-btn');

    let messagesCache = [];

    function handleError(err) {
        if (err.status === 401 || err.status === 403) {
            onAuthError?.();
            return;
        }
        notify?.(err.message, 'error');
    }

    function renderMessages() {
        const unreadCount = messagesCache.filter((m) => (m.status || 'unread') === 'unread').length;
        if (unreadBadge) {
            unreadBadge.textContent = String(unreadCount);
            unreadBadge.hidden = unreadCount === 0;
        }

        if (!listContainer) return;

        const filterValue = filterSelect ? filterSelect.value : 'all';
        const filtered =
            filterValue === 'all'
                ? messagesCache
                : messagesCache.filter((m) => (m.status || 'unread') === filterValue);

        if (countBadge) countBadge.textContent = String(filtered.length);

        if (filtered.length === 0) {
            listContainer.innerHTML =
                '<div class="admin-empty">No hay mensajes en esta bandeja.</div>';
            return;
        }

        listContainer.innerHTML = filtered
            .map((msg) => {
                const status = msg.status || 'unread';
                return `
                    <article class="admin-item ${status === 'unread' ? 'admin-item--unread' : ''}">
                        <div class="admin-item__main">
                            <div class="admin-item__meta">
                                <span class="status-pill status-pill--${escapeHtml(status)}">
                                    ${escapeHtml(STATUS_LABELS[status] || status)}
                                </span>
                                <strong>${escapeHtml(msg.name || 'Sin nombre')}</strong>
                                <a class="meta-link" href="mailto:${escapeHtml(msg.email || '')}">
                                    ${escapeHtml(msg.email || '')}
                                </a>
                                <span class="meta-muted">· ${escapeHtml(formatDate(msg.created_at))}</span>
                            </div>
                            <p class="admin-item__message">${escapeHtml(msg.message || '')}</p>
                        </div>
                        <div class="admin-item__actions">
                            ${
                                status !== 'read'
                                    ? `<button type="button" class="admin-btn admin-btn--secondary" data-msg-status="read" data-msg-id="${escapeHtml(msg.id)}">Marcar leído</button>`
                                    : ''
                            }
                            ${
                                status !== 'unread'
                                    ? `<button type="button" class="admin-btn admin-btn--ghost" data-msg-status="unread" data-msg-id="${escapeHtml(msg.id)}">No leído</button>`
                                    : ''
                            }
                            ${
                                status !== 'archived'
                                    ? `<button type="button" class="admin-btn admin-btn--ghost" data-msg-status="archived" data-msg-id="${escapeHtml(msg.id)}">Archivar</button>`
                                    : ''
                            }
                            <button type="button" class="admin-btn admin-btn--danger" data-msg-delete="${escapeHtml(msg.id)}">
                                Eliminar
                            </button>
                        </div>
                    </article>
                `;
            })
            .join('');

        listContainer.querySelectorAll('[data-msg-status]').forEach((btn) => {
            btn.addEventListener('click', () =>
                handleChangeStatus(btn.dataset.msgId, btn.dataset.msgStatus)
            );
        });
        listContainer.querySelectorAll('[data-msg-delete]').forEach((btn) => {
            btn.addEventListener('click', () => handleDelete(btn.dataset.msgDelete));
        });
    }

    async function loadMessages() {
        if (listContainer) {
            listContainer.innerHTML = '<div class="admin-empty">Cargando mensajes...</div>';
        }
        try {
            messagesCache = await getContactMessages();
            renderMessages();
        } catch (err) {
            if (listContainer) {
                listContainer.innerHTML = `<div class="admin-empty admin-empty--error">${escapeHtml(err.message)}</div>`;
            }
            handleError(err);
        }
    }

    async function handleChangeStatus(messageId, nextStatus) {
        try {
            await updateContactMessageStatus(messageId, nextStatus);
            notify?.(`Mensaje actualizado a "${STATUS_LABELS[nextStatus] || nextStatus}".`, 'success');
            await loadMessages();
        } catch (err) {
            handleError(err);
        }
    }

    async function handleDelete(messageId) {
        if (!window.confirm('¿Eliminar este mensaje de contacto?')) return;
        try {
            await deleteContactMessage(messageId);
            notify?.('Mensaje eliminado.', 'success');
            await loadMessages();
        } catch (err) {
            handleError(err);
        }
    }

    if (filterSelect) filterSelect.addEventListener('change', renderMessages);
    if (reloadBtn) reloadBtn.addEventListener('click', loadMessages);

    return { reload: loadMessages };
}