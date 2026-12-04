// js/admin-posts.js
import { getPosts, getPostById, createPost, updatePost, deletePost } from './api.js';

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
        year: 'numeric'
    }).format(date);
}

function parseTags(raw) {
    return String(raw || '')
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean);
}

export function initPostsManager({ notify, onAuthError }) {
    const form = document.getElementById('post-form');
    const formTitle = document.getElementById('post-form-title');
    const idInput = document.getElementById('post-id');
    const titleInput = document.getElementById('post-title');
    const categoryInput = document.getElementById('post-category');
    const authorInput = document.getElementById('post-author');
    const statusInput = document.getElementById('post-status');
    const tagsInput = document.getElementById('post-tags');
    const excerptInput = document.getElementById('post-excerpt');
    const contentInput = document.getElementById('post-content');
    const blocksInput = document.getElementById('post-blocks');
    const submitBtn = document.getElementById('post-submit-btn');
    const cancelBtn = document.getElementById('post-cancel-btn');

    const filterSelect = document.getElementById('posts-filter-status');
    const listContainer = document.getElementById('posts-list');
    const countBadge = document.getElementById('posts-count');
    const reloadBtn = document.getElementById('posts-reload-btn');

    let postsCache = [];

    function handleError(err) {
        if (err.status === 401 || err.status === 403) {
            onAuthError?.();
            return;
        }
        notify?.(err.message, 'error');
    }

    function resetForm() {
        if (!form) return;
        form.reset();
        if (idInput) idInput.value = '';
        if (formTitle) formTitle.textContent = 'Nuevo artículo';
        if (submitBtn) submitBtn.textContent = 'Crear artículo';
        if (cancelBtn) cancelBtn.hidden = true;
    }

    function fillForm(post) {
        if (!form || !post) return;
        if (idInput) idInput.value = post.id ?? '';
        if (titleInput) titleInput.value = post.title ?? '';
        if (categoryInput) categoryInput.value = post.category ?? '';
        if (authorInput) authorInput.value = post.author ?? '';
        if (statusInput) statusInput.value = post.status || 'draft';
        if (tagsInput) tagsInput.value = Array.isArray(post.tags) ? post.tags.join(', ') : '';
        if (excerptInput) excerptInput.value = post.excerpt ?? '';
        if (contentInput) contentInput.value = post.content ?? '';
        if (blocksInput) {
            blocksInput.value =
                Array.isArray(post.blocks) && post.blocks.length > 0
                    ? JSON.stringify(post.blocks, null, 2)
                    : '';
        }
        if (formTitle) formTitle.textContent = `Editando artículo #${post.id}`;
        if (submitBtn) submitBtn.textContent = 'Guardar cambios';
        if (cancelBtn) cancelBtn.hidden = false;
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function renderPosts() {
        if (!listContainer) return;
        const filterValue = filterSelect ? filterSelect.value : 'all';
        const filtered =
            filterValue === 'all'
                ? postsCache
                : postsCache.filter((p) => (p.status || 'draft') === filterValue);

        if (countBadge) countBadge.textContent = String(filtered.length);

        if (filtered.length === 0) {
            listContainer.innerHTML =
                '<div class="admin-empty">No hay artículos que coincidan con este filtro.</div>';
            return;
        }

        listContainer.innerHTML = filtered
            .map((post) => {
                const isPublished = post.status === 'published';
                const tags = Array.isArray(post.tags) ? post.tags : [];
                return `
                    <article class="admin-item">
                        <div class="admin-item__main">
                            <div class="admin-item__meta">
                                <span class="status-pill ${isPublished ? 'status-pill--published' : 'status-pill--draft'}">
                                    ${isPublished ? 'Publicado' : 'Borrador'}
                                </span>
                                <span class="meta-tag">${escapeHtml(post.category || 'general')}</span>
                                <span class="meta-muted">Por ${escapeHtml(post.author || 'Admin')}</span>
                                <span class="meta-muted">· ${escapeHtml(formatDate(post.created_at))}</span>
                            </div>
                            <h3 class="admin-item__title">${escapeHtml(post.title)}</h3>
                            <p class="admin-item__excerpt">${escapeHtml(post.excerpt || '')}</p>
                            ${
                                tags.length
                                    ? `<div class="admin-chips">
                                        ${tags.map((t) => `<span class="admin-chip">#${escapeHtml(t)}</span>`).join('')}
                                       </div>`
                                    : ''
                            }
                        </div>
                        <div class="admin-item__actions">
                            <button type="button" class="admin-btn admin-btn--secondary" data-edit-post="${escapeHtml(post.id)}">
                                Editar
                            </button>
                            <button type="button" class="admin-btn admin-btn--ghost" data-toggle-post="${escapeHtml(post.id)}">
                                ${isPublished ? 'Pasar a borrador' : 'Publicar'}
                            </button>
                            <button type="button" class="admin-btn admin-btn--danger" data-delete-post="${escapeHtml(post.id)}">
                                Eliminar
                            </button>
                        </div>
                    </article>
                `;
            })
            .join('');

        listContainer.querySelectorAll('[data-edit-post]').forEach((btn) => {
            btn.addEventListener('click', () => handleEdit(btn.dataset.editPost));
        });
        listContainer.querySelectorAll('[data-toggle-post]').forEach((btn) => {
            btn.addEventListener('click', () => handleToggleStatus(btn.dataset.togglePost));
        });
        listContainer.querySelectorAll('[data-delete-post]').forEach((btn) => {
            btn.addEventListener('click', () => handleDelete(btn.dataset.deletePost));
        });
    }

    async function loadPosts() {
        if (listContainer) {
            listContainer.innerHTML = '<div class="admin-empty">Cargando artículos...</div>';
        }
        try {
            postsCache = await getPosts();
            renderPosts();
        } catch (err) {
            if (listContainer) {
                listContainer.innerHTML = `<div class="admin-empty admin-empty--error">${escapeHtml(err.message)}</div>`;
            }
            handleError(err);
        }
    }

    async function handleEdit(postId) {
        try {
            const fullPost = await getPostById(postId);
            fillForm(fullPost);
        } catch (err) {
            handleError(err);
        }
    }

    async function handleToggleStatus(postId) {
        try {
            const post = await getPostById(postId);
            const nextStatus = post.status === 'published' ? 'draft' : 'published';
            await updatePost(postId, {
                title: post.title,
                category: post.category || 'general',
                author: post.author || 'Admin',
                status: nextStatus,
                tags: Array.isArray(post.tags) ? post.tags : [],
                excerpt: post.excerpt || '',
                content: post.content || '',
                blocks: Array.isArray(post.blocks) ? post.blocks : []
            });
            notify?.(
                nextStatus === 'published' ? 'Artículo publicado.' : 'Artículo movido a borrador.',
                'success'
            );
            await loadPosts();
        } catch (err) {
            handleError(err);
        }
    }

    async function handleDelete(postId) {
        if (!window.confirm('¿Eliminar este artículo de forma permanente?')) return;
        try {
            await deletePost(postId);
            if (idInput && String(idInput.value) === String(postId)) {
                resetForm();
            }
            notify?.('Artículo eliminado correctamente.', 'success');
            await loadPosts();
        } catch (err) {
            handleError(err);
        }
    }

    if (form) {
        form.addEventListener('submit', async (event) => {
            event.preventDefault();

            let blocks = [];
            const rawBlocks = blocksInput ? blocksInput.value.trim() : '';
            if (rawBlocks) {
                try {
                    const parsed = JSON.parse(rawBlocks);
                    if (!Array.isArray(parsed)) {
                        throw new Error('El campo blocks debe ser un arreglo JSON válido.');
                    }
                    blocks = parsed;
                } catch (parseErr) {
                    notify?.(`Error en bloques JSON: ${parseErr.message}`, 'error');
                    return;
                }
            }

            const payload = {
                title: titleInput.value.trim(),
                category: categoryInput.value.trim() || 'general',
                author: authorInput.value.trim() || 'Carlos Mario Muñoz Díaz',
                status: statusInput.value || 'draft',
                tags: parseTags(tagsInput.value),
                excerpt: excerptInput.value.trim(),
                content: contentInput.value.trim(),
                blocks
            };

            if (!payload.title || !payload.content) {
                notify?.('Título y contenido son obligatorios.', 'error');
                return;
            }

            const editingId = idInput ? idInput.value.trim() : '';
            if (submitBtn) submitBtn.disabled = true;

            try {
                if (editingId) {
                    await updatePost(editingId, payload);
                    notify?.('Artículo actualizado correctamente.', 'success');
                } else {
                    await createPost(payload);
                    notify?.('Artículo creado correctamente.', 'success');
                }
                resetForm();
                await loadPosts();
            } catch (err) {
                handleError(err);
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        });
    }

    if (cancelBtn) cancelBtn.addEventListener('click', resetForm);
    if (filterSelect) filterSelect.addEventListener('change', renderPosts);
    if (reloadBtn) reloadBtn.addEventListener('click', loadPosts);

    return { reload: loadPosts };
}