// js/admin-metrics.js
import { checkHealth, getMetrics } from './api.js';

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function prettifyKey(key) {
    return String(key)
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (char) => char.toUpperCase());
}

function renderKeyValueObject(title, obj) {
    const entries = Object.entries(obj || {});
    if (entries.length === 0) return '';
    return `
        <section class="metrics-panel">
            <h3 class="metrics-panel__title">${escapeHtml(title)}</h3>
            <ul class="metrics-list">
                ${entries
                    .map(
                        ([k, v]) => `
                        <li class="metrics-list__item">
                            <span>${escapeHtml(k)}</span>
                            <strong>${escapeHtml(typeof v === 'object' ? JSON.stringify(v) : v)}</strong>
                        </li>
                    `
                    )
                    .join('')}
            </ul>
        </section>
    `;
}

function renderArraySection(title, items) {
    if (!Array.isArray(items) || items.length === 0) return '';
    return `
        <section class="metrics-panel">
            <h3 class="metrics-panel__title">${escapeHtml(title)}</h3>
            <ul class="metrics-list">
                ${items
                    .slice(0, 15)
                    .map((item) => {
                        if (typeof item !== 'object' || item === null) {
                            return `<li class="metrics-list__item"><span>${escapeHtml(item)}</span></li>`;
                        }
                        const label =
                            item.event_name || item.target || item.title || item.name || item.key || 'Evento';
                        const detail =
                            item.count ?? item.views ?? item.target ?? item.created_at ?? '';
                        return `
                            <li class="metrics-list__item">
                                <span>${escapeHtml(label)}</span>
                                <strong>${escapeHtml(detail)}</strong>
                            </li>
                        `;
                    })
                    .join('')}
            </ul>
        </section>
    `;
}

export function initMetricsManager({ notify }) {
    const healthEl = document.getElementById('api-health-status');
    const kpisContainer = document.getElementById('metrics-kpis');
    const detailsContainer = document.getElementById('metrics-details');
    const reloadBtn = document.getElementById('metrics-reload-btn');

    async function loadHealth() {
        if (!healthEl) return;
        try {
            const health = await checkHealth();
            const label =
                (health && (health.status || health.message || health.service)) || 'En línea';
            healthEl.textContent = `CMS: ${label}`;
            healthEl.className = 'health-pill health-pill--ok';
        } catch {
            healthEl.textContent = 'CMS: Sin conexión';
            healthEl.className = 'health-pill health-pill--error';
        }
    }

    function renderMetrics(data) {
        if (!kpisContainer || !detailsContainer) return;

        if (!data || typeof data !== 'object') {
            kpisContainer.innerHTML = '<div class="admin-empty">Sin métricas registradas todavía.</div>';
            detailsContainer.innerHTML = '';
            return;
        }

        const scalarEntries = [];
        const nestedHtml = [];

        Object.entries(data).forEach(([key, value]) => {
            if (typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean') {
                scalarEntries.push([key, value]);
            } else if (Array.isArray(value)) {
                nestedHtml.push(renderArraySection(prettifyKey(key), value));
            } else if (value && typeof value === 'object') {
                nestedHtml.push(renderKeyValueObject(prettifyKey(key), value));
            }
        });

        kpisContainer.innerHTML =
            scalarEntries.length > 0
                ? scalarEntries
                      .map(
                          ([key, value]) => `
                          <article class="kpi-card">
                              <span class="kpi-card__label">${escapeHtml(prettifyKey(key))}</span>
                              <strong class="kpi-card__value">${escapeHtml(value)}</strong>
                          </article>
                      `
                      )
                      .join('')
                : '<div class="admin-empty">Sin contadores globales disponibles.</div>';

        detailsContainer.innerHTML =
            nestedHtml.filter(Boolean).join('') ||
            '<div class="admin-empty">Navega por la landing y el blog para generar eventos de actividad.</div>';
    }

    async function loadMetrics() {
        await loadHealth();
        if (kpisContainer) {
            kpisContainer.innerHTML = '<div class="admin-empty">Consultando métricas...</div>';
        }
        try {
            const metrics = await getMetrics();
            renderMetrics(metrics);
        } catch (err) {
            if (kpisContainer) {
                kpisContainer.innerHTML = `<div class="admin-empty admin-empty--error">${escapeHtml(err.message)}</div>`;
            }
            notify?.(err.message, 'error');
        }
    }

    if (reloadBtn) reloadBtn.addEventListener('click', loadMetrics);

    return { reload: loadMetrics };
}