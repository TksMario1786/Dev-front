// js/landing.js
import { getLanding, sendContactMessage, trackActivity } from './api.js';

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function setText(selector, value) {
    const el = document.querySelector(selector);
    if (el && typeof value === 'string' && value.trim()) {
        el.textContent = value.trim();
    }
}

function renderCertificates(certificates) {
    const container = document.getElementById('certificados-container');
    if (!container || !Array.isArray(certificates) || certificates.length === 0) return;

    container.innerHTML = certificates
        .map((cert) => {
            const title = escapeHtml(cert.title || cert.name || 'Certificado');
            const image = cert.image || cert.image_url || '';
            return `
                <article class="certificate-card surface-box">
                    ${image ? `<img src="${escapeHtml(image)}" alt="${title}" class="certificate-card__image" loading="lazy">` : ''}
                    <h3 class="certificate-card__title">${title}</h3>
                </article>
            `;
        })
        .join('');
}

function renderProjects(projects) {
    const container = document.getElementById('proyectos-container');
    if (!container || !Array.isArray(projects) || projects.length === 0) return;

    container.innerHTML = projects
        .map((project) => {
            const name = escapeHtml(project.name || project.title || 'Proyecto');
            const description = escapeHtml(project.description || '');
            const image = project.image || project.image_url || '';
            const repo = project.repository || project.repo_url || project.url || '';
            return `
                <article class="project-card">
                    ${image ? `<img src="${escapeHtml(image)}" alt="${name}" class="project-card__image" loading="lazy">` : ''}
                    <div class="project-card__content">
                        <h3 class="project-card__title">${name}</h3>
                        <p class="project-card__description">${description}</p>
                        ${repo ? `<a href="${escapeHtml(repo)}" target="_blank" rel="noopener noreferrer" class="pill" style="align-self:flex-start;margin-top:4px;">Ver repositorio →</a>` : ''}
                    </div>
                </article>
            `;
        })
        .join('');
}

function renderSkills(skills) {
    const container = document.querySelector('.skills__container');
    if (!container || !Array.isArray(skills) || skills.length === 0) return;

    container.innerHTML = skills
        .map((skill) => {
            const label = typeof skill === 'string' ? skill : (skill.name || skill.label || '');
            return label ? `<li class="skill-chip">${escapeHtml(label)}</li>` : '';
        })
        .join('');
}

async function hydrateLanding() {
    try {
        const { config } = await getLanding();
        if (!config || typeof config !== 'object') return;

        const profile = config.profile || config;
        setText('.profile-card__name', profile.name || config.name);
        setText('.profile-card__subtitle', profile.subtitle || profile.role || config.subtitle);
        setText('.introduction__quote', profile.bio || config.bio || config.about);

        const avatarUrl = profile.avatar || profile.avatar_url || config.avatar;
        const avatarEl = document.querySelector('.profile-card__avatar');
        if (avatarEl && typeof avatarUrl === 'string' && avatarUrl.trim()) {
            avatarEl.src = avatarUrl.trim();
        }

        renderCertificates(config.certificates);
        renderProjects(config.projects);
        renderSkills(config.skills);
    } catch (err) {
        console.warn('No se pudo cargar /api/landing; se mantiene el contenido base.', err.message);
    }
}

function setContactStatus(el, message, type) {
    if (!el) return;
    el.textContent = message;
    el.className = `contact-form__status contact-form__status--visible contact-form__status--${type}`;
}

function initContactForm() {
    const form = document.getElementById('contact-form');
    if (!form) return;

    const submitBtn = document.getElementById('contact-submit');
    const statusEl = document.getElementById('contact-status');

    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        const payload = {
            name: document.getElementById('contact-name').value.trim(),
            email: document.getElementById('contact-email').value.trim(),
            message: document.getElementById('contact-message').value.trim()
        };

        if (!payload.name || !payload.email || !payload.message) {
            setContactStatus(statusEl, 'Completa todos los campos antes de enviar.', 'error');
            return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = 'Enviando...';
        statusEl.className = 'contact-form__status';

        try {
            await sendContactMessage(payload);
            setContactStatus(statusEl, 'Mensaje enviado correctamente. Gracias por escribir.', 'success');
            trackActivity('contact_submit', '/#contacto', { status: 'sent' });
            form.reset();
        } catch (err) {
            setContactStatus(statusEl, `Error al enviar: ${err.message}`, 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Enviar mensaje';
        }
    });
}

function initAnalyticsEvents() {
    trackActivity('navigation_view', '/');

    const blogCta = document.querySelector('a[href*="blog.html"]');
    if (blogCta) {
        blogCta.addEventListener('click', () => {
            trackActivity('cta_click', '/blog', { source: 'landing' });
        });
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initAnalyticsEvents();
    hydrateLanding();
    initContactForm();
});