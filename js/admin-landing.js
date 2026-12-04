// js/admin-landing.js
import { getLanding, updateLanding } from './api.js';

const DEFAULT_AVATAR_PATH = 'assets/images/perfil.jpg';
const MAX_AVATAR_DIMENSION = 400;
const AVATAR_QUALITY = 0.82;

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function estimateDataUrlKB(dataUrl) {
    const base64 = dataUrl.split(',')[1] || '';
    return Math.max(1, Math.round((base64.length * 3) / 4 / 1024));
}

function compressImageToDataUrl(file) {
    return new Promise((resolve, reject) => {
        if (!file || !file.type.startsWith('image/')) {
            reject(new Error('Selecciona un archivo de imagen válido (JPG, PNG o WebP).'));
            return;
        }

        const reader = new FileReader();
        reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('El archivo no es una imagen soportada.'));
            img.onload = () => {
                const scale = Math.min(
                    1,
                    MAX_AVATAR_DIMENSION / Math.max(img.width, img.height)
                );
                const width = Math.max(1, Math.round(img.width * scale));
                const height = Math.max(1, Math.round(img.height * scale));

                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, width, height);
                ctx.drawImage(img, 0, 0, width, height);

                const dataUrl = canvas.toDataURL('image/jpeg', AVATAR_QUALITY);
                resolve({ dataUrl, width, height, sizeKB: estimateDataUrlKB(dataUrl) });
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

function createProjectRow(project = {}) {
    const row = document.createElement('div');
    row.className = 'repeater-row';
    const techs = Array.isArray(project.technologies) ? project.technologies.join(', ') : '';
    row.innerHTML = `
        <div class="repeater-row__grid">
            <input type="text" class="admin-input" data-field="name" placeholder="Nombre del proyecto" value="${escapeHtml(project.name || project.title || '')}">
            <input type="url" class="admin-input" data-field="repository" placeholder="URL del repositorio (GitHub)" value="${escapeHtml(project.repository || project.repo_url || project.url || '')}">
            <input type="text" class="admin-input" data-field="technologies" placeholder="Tecnologías (separadas por coma)" value="${escapeHtml(techs)}">
            <input type="text" class="admin-input" data-field="image" placeholder="URL o ruta de imagen (opcional)" value="${escapeHtml(project.image || project.image_url || '')}">
        </div>
        <textarea class="admin-textarea" rows="2" data-field="description" placeholder="Descripción corta del proyecto">${escapeHtml(project.description || '')}</textarea>
        <div class="repeater-row__footer">
            <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" data-remove-row>Quitar proyecto</button>
        </div>
    `;
    row.querySelector('[data-remove-row]').addEventListener('click', () => row.remove());
    return row;
}

function createCertificateRow(cert = {}) {
    const row = document.createElement('div');
    row.className = 'repeater-row';
    row.innerHTML = `
        <div class="repeater-row__grid">
            <input type="text" class="admin-input" data-field="title" placeholder="Título del certificado" value="${escapeHtml(cert.title || cert.name || '')}">
            <input type="text" class="admin-input" data-field="image" placeholder="URL o ruta de imagen (opcional)" value="${escapeHtml(cert.image || cert.image_url || '')}">
        </div>
        <div class="repeater-row__footer">
            <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" data-remove-row>Quitar certificado</button>
        </div>
    `;
    row.querySelector('[data-remove-row]').addEventListener('click', () => row.remove());
    return row;
}

export function initLandingManager({ notify, onAuthError }) {
    const form = document.getElementById('landing-form');
    const defaultBadge = document.getElementById('landing-default-badge');
    const nameInput = document.getElementById('landing-name');
    const subtitleInput = document.getElementById('landing-subtitle');
    const bioInput = document.getElementById('landing-bio');
    const skillsInput = document.getElementById('landing-skills');

    const avatarPreview = document.getElementById('landing-avatar-preview');
    const avatarFileInput = document.getElementById('landing-avatar-file');
    const avatarUrlInput = document.getElementById('landing-avatar-url');
    const avatarInfo = document.getElementById('landing-avatar-info');
    const avatarResetBtn = document.getElementById('landing-avatar-reset');

    const projectsList = document.getElementById('landing-projects-list');
    const addProjectBtn = document.getElementById('add-project-btn');
    const certificatesList = document.getElementById('landing-certificates-list');
    const addCertificateBtn = document.getElementById('add-certificate-btn');
    const submitBtn = document.getElementById('landing-submit-btn');

    let baseConfig = {};
    let uploadedAvatarDataUrl = '';

    function handleError(err) {
        if (err.status === 401 || err.status === 403) {
            onAuthError?.();
            return;
        }
        notify?.(err.message, 'error');
    }

    function updateAvatarPreview(src, infoText = '') {
        if (avatarPreview) {
            avatarPreview.onerror = () => {
                avatarPreview.onerror = null;
                avatarPreview.src = DEFAULT_AVATAR_PATH;
            };
            avatarPreview.src = src || DEFAULT_AVATAR_PATH;
        }
        if (avatarInfo) {
            avatarInfo.textContent = infoText;
        }
    }

    function getSelectedAvatarValue() {
        if (uploadedAvatarDataUrl) return uploadedAvatarDataUrl;
        const manualUrl = avatarUrlInput ? avatarUrlInput.value.trim() : '';
        return manualUrl || DEFAULT_AVATAR_PATH;
    }

    function populateForm(config, isDefault) {
        baseConfig = config && typeof config === 'object' ? { ...config } : {};
        const profile = baseConfig.profile || baseConfig;

        if (defaultBadge) defaultBadge.hidden = !isDefault;
        if (nameInput) nameInput.value = profile.name || baseConfig.name || '';
        if (subtitleInput) {
            subtitleInput.value = profile.subtitle || profile.role || baseConfig.subtitle || '';
        }
        if (bioInput) {
            bioInput.value = profile.bio || baseConfig.bio || baseConfig.about || '';
        }

        const currentAvatar = profile.avatar || profile.avatar_url || baseConfig.avatar || '';
        if (currentAvatar.startsWith('data:image/')) {
            uploadedAvatarDataUrl = currentAvatar;
            if (avatarUrlInput) avatarUrlInput.value = '';
            updateAvatarPreview(
                currentAvatar,
                `Imagen guardada en el CMS (~${estimateDataUrlKB(currentAvatar)} KB).`
            );
        } else {
            uploadedAvatarDataUrl = '';
            if (avatarUrlInput) avatarUrlInput.value = currentAvatar;
            updateAvatarPreview(
                currentAvatar || DEFAULT_AVATAR_PATH,
                currentAvatar ? 'Usando URL o ruta configurada.' : 'Usando imagen local por defecto.'
            );
        }

        const skills = Array.isArray(baseConfig.skills)
            ? baseConfig.skills.map((s) => (typeof s === 'string' ? s : s.name || s.label || '')).filter(Boolean)
            : [];
        if (skillsInput) skillsInput.value = skills.join(', ');

        if (projectsList) {
            projectsList.innerHTML = '';
            const projects = Array.isArray(baseConfig.projects) ? baseConfig.projects : [];
            projects.forEach((p) => projectsList.appendChild(createProjectRow(p)));
        }

        if (certificatesList) {
            certificatesList.innerHTML = '';
            const certs = Array.isArray(baseConfig.certificates) ? baseConfig.certificates : [];
            certs.forEach((c) => certificatesList.appendChild(createCertificateRow(c)));
        }
    }

    function collectProjects() {
        if (!projectsList) return [];
        return Array.from(projectsList.querySelectorAll('.repeater-row'))
            .map((row) => {
                const name = row.querySelector('[data-field="name"]').value.trim();
                const description = row.querySelector('[data-field="description"]').value.trim();
                const repository = row.querySelector('[data-field="repository"]').value.trim();
                const image = row.querySelector('[data-field="image"]').value.trim();
                const technologies = row
                    .querySelector('[data-field="technologies"]')
                    .value.split(',')
                    .map((t) => t.trim())
                    .filter(Boolean);
                return { name, description, repository, image, technologies };
            })
            .filter((p) => p.name || p.description);
    }

    function collectCertificates() {
        if (!certificatesList) return [];
        return Array.from(certificatesList.querySelectorAll('.repeater-row'))
            .map((row) => ({
                title: row.querySelector('[data-field="title"]').value.trim(),
                image: row.querySelector('[data-field="image"]').value.trim()
            }))
            .filter((c) => c.title || c.image);
    }

    async function loadLandingConfig() {
        try {
            const { config, isDefault } = await getLanding();
            populateForm(config, isDefault);
        } catch (err) {
            handleError(err);
        }
    }

    if (avatarFileInput) {
        avatarFileInput.addEventListener('change', async () => {
            const file = avatarFileInput.files?.[0];
            if (!file) return;

            try {
                const { dataUrl, width, height, sizeKB } = await compressImageToDataUrl(file);
                uploadedAvatarDataUrl = dataUrl;
                if (avatarUrlInput) avatarUrlInput.value = '';
                updateAvatarPreview(
                    dataUrl,
                    `Lista para guardar (${width}×${height} px · ~${sizeKB} KB). Pulsa "Guardar configuración".`
                );
            } catch (err) {
                notify?.(err.message, 'error');
                avatarFileInput.value = '';
            }
        });
    }

    if (avatarUrlInput) {
        avatarUrlInput.addEventListener('input', () => {
            const url = avatarUrlInput.value.trim();
            if (url) {
                uploadedAvatarDataUrl = '';
                if (avatarFileInput) avatarFileInput.value = '';
                updateAvatarPreview(url, 'Vista previa desde URL externa.');
            } else if (!uploadedAvatarDataUrl) {
                updateAvatarPreview(DEFAULT_AVATAR_PATH, 'Usando imagen local por defecto.');
            }
        });
    }

    if (avatarResetBtn) {
        avatarResetBtn.addEventListener('click', () => {
            uploadedAvatarDataUrl = '';
            if (avatarFileInput) avatarFileInput.value = '';
            if (avatarUrlInput) avatarUrlInput.value = DEFAULT_AVATAR_PATH;
            updateAvatarPreview(
                DEFAULT_AVATAR_PATH,
                'Restablecida a imagen local. Pulsa "Guardar configuración" para aplicar.'
            );
        });
    }

    if (addProjectBtn && projectsList) {
        addProjectBtn.addEventListener('click', () => {
            projectsList.appendChild(createProjectRow());
        });
    }

    if (addCertificateBtn && certificatesList) {
        addCertificateBtn.addEventListener('click', () => {
            certificatesList.appendChild(createCertificateRow());
        });
    }

    if (form) {
        form.addEventListener('submit', async (event) => {
            event.preventDefault();

            const name = nameInput ? nameInput.value.trim() : '';
            const subtitle = subtitleInput ? subtitleInput.value.trim() : '';
            const bio = bioInput ? bioInput.value.trim() : '';
            const avatar = getSelectedAvatarValue();
            const skills = skillsInput
                ? skillsInput.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean)
                : [];

            const nextConfig = {
                ...baseConfig,
                name,
                subtitle,
                bio,
                avatar,
                profile: {
                    ...(baseConfig.profile || {}),
                    name,
                    subtitle,
                    bio,
                    avatar
                },
                skills,
                projects: collectProjects(),
                certificates: collectCertificates()
            };

            if (submitBtn) submitBtn.disabled = true;
            try {
                const saved = await updateLanding(nextConfig);
                populateForm(saved || nextConfig, false);
                notify?.('Configuración de la landing guardada en Dev-cms.', 'success');
            } catch (err) {
                handleError(err);
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        });
    }

    return { reload: loadLandingConfig };
}