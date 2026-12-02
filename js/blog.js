// js/blog.js
import { getPosts, getPostById, getLanding, trackActivity } from './api.js';

let publishedPosts = [];
let activeCategory = 'all';

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatDate(isoDate) {
    if (!isoDate) return '';
    const date = new Date(isoDate);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('es-MX', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    }).format(date);
}

function renderFilters() {
    const container = document.getElementById('category-filters');
    if (!container) return;

    const categories = Array.from(
        new Set(
            publishedPosts
                .map((post) => (post.category || 'general').trim())
                .filter(Boolean)
        )
    );

    if (categories.length <= 1) {
        container.innerHTML = '';
        return;
    }

    const items = [
        { value: 'all', label: `Todos (${publishedPosts.length})` },
        ...categories.map((cat) => ({
            value: cat,
            label: `${cat} (${publishedPosts.filter((p) => (p.category || 'general').trim() === cat).length})`
        }))
    ];

    container.innerHTML = items
        .map(
            (item) => `
            <button
                type="button"
                class="blog-filter-btn ${activeCategory === item.value ? 'blog-filter-btn--active' : ''}"
                data-category="${escapeHtml(item.value)}"
            >
                ${escapeHtml(item.label)}
            </button>
        `
        )
        .join('');

    container.querySelectorAll('[data-category]').forEach((btn) => {
        btn.addEventListener('click', () => {
            activeCategory = btn.dataset.category;
            renderFilters();
            renderPostsList();
            trackActivity('filter_posts', '/blog', { category: activeCategory });
        });
    });
}

function renderPostsList() {
    const container = document.getElementById('articulos-container');
    const countBadge = document.querySelector('#articulos .badge--count');
    if (!container) return;

    const filtered =
        activeCategory === 'all'
            ? publishedPosts
            : publishedPosts.filter((p) => (p.category || 'general').trim() === activeCategory);

    if (countBadge) {
        countBadge.textContent = String(filtered.length);
    }

    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="blog-state">
                No hay artículos publicados en esta categoría todavía.
            </div>
        `;
        return;
    }

    container.innerHTML = filtered
        .map((post) => {
            const tags = Array.isArray(post.tags) ? post.tags : [];
            return `
                <article class="post-card">
                    <div class="post-card__top">
                        <span class="badge">${escapeHtml(post.category || 'general')}</span>
                        <time class="post-card__time" datetime="${escapeHtml(post.created_at || '')}">
                            ${escapeHtml(formatDate(post.created_at))}
                        </time>
                    </div>
                    <h3 class="post-card__title">${escapeHtml(post.title)}</h3>
                    <p class="post-card__description">${escapeHtml(post.excerpt || '')}</p>
                    ${
                        tags.length
                            ? `<div class="post-card__tags">
                                ${tags.map((tag) => `<span class="tech-chip">#${escapeHtml(tag)}</span>`).join('')}
                               </div>`
                            : ''
                    }
                    <div class="post-card__footer">
                        <span>Por ${escapeHtml(post.author || 'Admin')}</span>
                        <button type="button" class="post-card__link" data-open-post="${escapeHtml(post.id)}">
                            Leer artículo →
                        </button>
                    </div>
                </article>
            `;
        })
        .join('');

    container.querySelectorAll('[data-open-post]').forEach((btn) => {
        btn.addEventListener('click', () => openPostModal(btn.dataset.openPost));
    });
}

function renderBlock(block) {
    if (!block || typeof block !== 'object') return '';
    const type = String(block.type || 'paragraph').toLowerCase();
    const text = block.text ?? block.content ?? block.value ?? '';

    if (type === 'heading' || type === 'subtitle') {
        return `<h3>${escapeHtml(text)}</h3>`;
    }
    if (type === 'code') {
        return `<pre><code>${escapeHtml(block.code ?? text)}</code></pre>`;
    }
    if (type === 'quote') {
        return `<blockquote>${escapeHtml(text)}</blockquote>`;
    }
    if (type === 'list' && Array.isArray(block.items)) {
        return `<ul>${block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
    }
    if (type === 'image' && (block.url || block.src)) {
        const src = escapeHtml(block.url || block.src);
        const alt = escapeHtml(block.alt || block.caption || 'Imagen del artículo');
        return `<img src="${src}" alt="${alt}" loading="lazy">`;
    }
    return text ? `<p>${escapeHtml(text)}</p>` : '';
}

function renderPostContent(post) {
    const parts = [];

    if (typeof post.content === 'string' && post.content.trim()) {
        const paragraphs = post.content
            .trim()
            .split(/\n{2,}/)
            .map((p) => `<p>${escapeHtml(p.trim())}</p>`);
        parts.push(...paragraphs);
    }

    if (Array.isArray(post.blocks) && post.blocks.length > 0) {
        parts.push(...post.blocks.map(renderBlock).filter(Boolean));
    }

    return parts.join('') || '<p>Este artículo no tiene contenido adicional.</p>';
}

function setUrlPostParam(postId) {
    const url = new URL(window.location.href);
    if (postId) {
        url.searchParams.set('post', String(postId));
    } else {
        url.searchParams.delete('post');
    }
    window.history.replaceState({}, '', url);
}

function closePostModal() {
    const modal = document.getElementById('post-modal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.style.overflow = '';
    setUrlPostParam(null);
}

async function openPostModal(postId) {
    const modal = document.getElementById('post-modal');
    const titleEl = document.getElementById('modal-post-title');
    const metaEl = document.getElementById('modal-post-meta');
    const excerptEl = document.getElementById('modal-post-excerpt');
    const bodyEl = document.getElementById('modal-post-body');
    const tagsEl = document.getElementById('modal-post-tags');

    if (!modal) return;

    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    titleEl.textContent = 'Cargando artículo...';
    metaEl.innerHTML = '';
    excerptEl.hidden = true;
    bodyEl.innerHTML = '<p>Consultando DevBlog CMS...</p>';
    tagsEl.innerHTML = '';

    try {
        const post = await getPostById(postId);
        setUrlPostParam(post.id);

        titleEl.textContent = post.title || 'Sin título';
        metaEl.innerHTML = `
            <span class="badge">${escapeHtml(post.category || 'general')}</span>
            <span>Por ${escapeHtml(post.author || 'Admin')}</span>
            <span>· ${escapeHtml(formatDate(post.created_at))}</span>
        `;

        if (post.excerpt) {
            excerptEl.textContent = post.excerpt;
            excerptEl.hidden = false;
        }

        bodyEl.innerHTML = renderPostContent(post);

        const tags = Array.isArray(post.tags) ? post.tags : [];
        tagsEl.innerHTML = tags.map((tag) => `<span class="tech-chip">#${escapeHtml(tag)}</span>`).join('');

        trackActivity('post_view', `/posts/${post.id}`, {
            title: post.title,
            category: post.category || 'general'
        });
    } catch (err) {
        titleEl.textContent = 'No se pudo cargar el artículo';
        bodyEl.innerHTML = `<p class="blog-state blog-state--error">${escapeHtml(err.message)}</p>`;
    }
}

function initModalEvents() {
    const modal = document.getElementById('post-modal');
    const closeTop = document.getElementById('modal-close-btn');
    const closeFooter = document.getElementById('modal-close-footer-btn');

    if (closeTop) closeTop.addEventListener('click', closePostModal);
    if (closeFooter) closeFooter.addEventListener('click', closePostModal);

    if (modal) {
        modal.addEventListener('click', (event) => {
            if (event.target === modal) closePostModal();
        });
    }

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') closePostModal();
    });
}

async function loadPublishedPosts() {
    const container = document.getElementById('articulos-container');
    if (container) {
        container.innerHTML = '<div class="blog-state">Cargando artículos desde DevBlog CMS...</div>';
    }

    try {
        publishedPosts = await getPosts('published');
        renderFilters();
        renderPostsList();

        const initialPostId = new URLSearchParams(window.location.search).get('post');
        if (initialPostId) {
            openPostModal(initialPostId);
        }
    } catch (err) {
        if (container) {
            container.innerHTML = `
                <div class="blog-state blog-state--error">
                    Error al conectar con <code>/api/posts?status=published</code>: ${escapeHtml(err.message)}
                </div>
            `;
        }
    }
}

function applyProfileAvatar(config) {
    const profile = config.profile || config;
    const avatarUrl = profile.avatar || profile.avatar_url || config.avatar;
    if (typeof avatarUrl !== 'string' || !avatarUrl.trim()) return;

    const avatars = document.querySelectorAll('.hero__avatar, .profile-card__avatar, [data-profile-avatar]');
    avatars.forEach((img) => {
        const fallbackSrc = img.getAttribute('src') || 'assets/images/perfil.jpg';
        img.onerror = () => {
            img.onerror = null;
            img.src = fallbackSrc;
        };
        img.src = avatarUrl.trim();
    });
}

async function hydrateLandingData() {
    try {
        const { config } = await getLanding();
        if (!config || typeof config !== 'object') return;

        applyProfileAvatar(config);

        const projects = Array.isArray(config.projects) ? config.projects : [];
        if (projects.length === 0) return;

        const projBadge = document.querySelector('#proyectos .badge--count');
        if (projBadge) projBadge.textContent = String(projects.length);

        const [featured, ...secondary] = projects;

        const featuredEl = document.querySelector('.featured-project');
        if (featured && featuredEl) {
            const titleEl = featuredEl.querySelector('.featured-project__title');
            const descEl = featuredEl.querySelector('.featured-project__description');
            const tagsEl = featuredEl.querySelector('.featured-project__tags');
            const techEl = featuredEl.querySelector('.featured-project__tech');
            const actionsEl = featuredEl.querySelector('.featured-project__actions');

            if (titleEl) titleEl.textContent = featured.name || featured.title || 'Proyecto destacado';
            if (descEl) descEl.textContent = featured.description || '';
            if (tagsEl) tagsEl.innerHTML = '<li class="badge">DESTACADO</li>';
            if (techEl) {
                const techList = Array.isArray(featured.technologies) ? featured.technologies : [];
                techEl.innerHTML = techList.map((t) => `<li class="tech-chip">${escapeHtml(t)}</li>`).join('');
            }
            if (actionsEl) {
                const repo = featured.repository || featured.repo_url || featured.url || '';
                actionsEl.innerHTML = repo
                    ? `<a href="${escapeHtml(repo)}" target="_blank" rel="noopener noreferrer" class="btn btn--primary">Ver código en GitHub</a>`
                    : '';
            }
        }

        const secondaryContainer = document.querySelector('.projects__secondary');
        if (secondaryContainer && secondary.length > 0) {
            secondaryContainer.innerHTML = secondary
                .map((project) => {
                    const name = escapeHtml(project.name || project.title || 'Proyecto');
                    const desc = escapeHtml(project.description || '');
                    const techList = Array.isArray(project.technologies) ? project.technologies : [];
                    const repo = project.repository || project.repo_url || project.url || '';
                    return `
                        <article class="project-mini">
                            <div class="project-mini__top">
                                <ul class="project-mini__tags"><li class="badge">PROYECTO</li></ul>
                            </div>
                            <h3 class="project-mini__title">${name}</h3>
                            <p class="project-mini__description">${desc}</p>
                            <ul class="project-mini__tech">
                                ${techList.map((t) => `<li class="tech-chip">${escapeHtml(t)}</li>`).join('')}
                            </ul>
                            <div class="project-mini__footer">
                                ${repo ? `<a href="${escapeHtml(repo)}" target="_blank" rel="noopener noreferrer" class="post-card__link">Repositorio →</a>` : '<span></span>'}
                            </div>
                        </article>
                    `;
                })
                .join('');
        }
    } catch {
        // Mantiene el avatar y proyectos estáticos del HTML si /api/landing no responde
    }
}

document.addEventListener('DOMContentLoaded', () => {
    trackActivity('navigation_view', '/blog');
    initModalEvents();
    loadPublishedPosts();
    hydrateLandingData();
});