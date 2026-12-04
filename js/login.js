// js/login.js
import { API_BASE_URL, getApiKey, setApiKey, clearApiKey, getContactMessages } from './api.js';

function showError(el, message) {
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
    el.style.display = 'block';
}

function hideError(el) {
    if (!el) return;
    el.textContent = '';
    el.hidden = true;
    el.style.display = 'none';
}

async function validateExistingSession() {
    if (!getApiKey()) return;
    try {
        await getContactMessages();
        window.location.replace('admin.html');
    } catch {
        clearApiKey();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('login-form') || document.querySelector('form');
    const keyInput =
        document.getElementById('api-key') ||
        document.querySelector('input[type="password"], input[type="text"]');
    const submitBtn =
        document.getElementById('login-submit') ||
        (form ? form.querySelector('button[type="submit"]') : null);
    const errorEl =
        document.getElementById('login-error') ||
        document.querySelector('.login-error, [role="alert"]');

    hideError(errorEl);
    validateExistingSession();

    if (!form || !keyInput) return;

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        hideError(errorEl);

        const apiKey = keyInput.value.trim();
        if (!apiKey) {
            showError(errorEl, 'Ingresa tu X-API-Key de administrador.');
            keyInput.focus();
            return;
        }

        const originalText = submitBtn ? submitBtn.textContent : '';
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Verificando...';
        }

        try {
            setApiKey(apiKey);
            await getContactMessages();
            window.location.href = 'admin.html';
        } catch (err) {
            clearApiKey();
            if (err.status === 401 || err.status === 403) {
                showError(errorEl, 'X-API-Key inválida o sin permisos de administrador.');
            } else {
                showError(
                    errorEl,
                    `No se pudo conectar con Dev-cms (${API_BASE_URL}): ${err.message}`
                );
            }
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = originalText || 'Ingresar';
            }
        }
    });
});