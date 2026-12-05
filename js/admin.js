// js/admin.js
import { API_BASE_URL, getApiKey, clearApiKey } from './api.js';
import { initPostsManager } from './admin-posts.js';
import { initLandingManager } from './admin-landing.js';
import { initContactManager } from './admin-contact.js';
import { initMetricsManager } from './admin-metrics.js';

let toastTimeoutId = null;

function notify(message, type = 'success') {
    const toast = document.getElementById('admin-toast');
    if (!toast) return;

    toast.textContent = message;
    toast.className = `admin-toast admin-toast--${type}`;
    toast.hidden = false;

    if (toastTimeoutId) clearTimeout(toastTimeoutId);
    toastTimeoutId = setTimeout(() => {
        toast.hidden = true;
    }, 4000);
}

function redirectToLogin() {
    clearApiKey();
    window.location.replace('login.html');
}

function setupTabs(onTabChange) {
    const buttons = document.querySelectorAll('[data-tab]');
    const panels = document.querySelectorAll('[data-tab-panel]');

    function activate(tabName) {
        buttons.forEach((btn) => {
            const isActive = btn.dataset.tab === tabName;
            btn.classList.toggle('is-active', isActive);
            btn.setAttribute('aria-selected', String(isActive));
        });

        panels.forEach((panel) => {
            panel.hidden = panel.dataset.tabPanel !== tabName;
        });

        onTabChange?.(tabName);
    }

    buttons.forEach((btn) => {
        btn.addEventListener('click', () => activate(btn.dataset.tab));
    });

    return { activate };
}

document.addEventListener('DOMContentLoaded', async () => {
    if (!getApiKey()) {
        redirectToLogin();
        return;
    }

    const endpointLabel = document.getElementById('api-endpoint-label');
    if (endpointLabel) {
        endpointLabel.textContent = `API: ${API_BASE_URL}`;
    }

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', redirectToLogin);
    }

    const callbacks = {
        notify,
        onAuthError: () => {
            notify('Tu sesión expiró o la X-API-Key ya no es válida.', 'error');
            setTimeout(redirectToLogin, 900);
        }
    };

    const managers = {
        posts: initPostsManager(callbacks),
        landing: initLandingManager(callbacks),
        contact: initContactManager(callbacks),
        metrics: initMetricsManager(callbacks)
    };

    setupTabs((tabName) => {
        if (tabName === 'metrics') {
            managers.metrics.reload();
        }
    });

    await Promise.allSettled([
        managers.posts.reload(),
        managers.landing.reload(),
        managers.contact.reload(),
        managers.metrics.reload()
    ]);
});