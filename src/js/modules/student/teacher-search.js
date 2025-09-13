// Student Teacher Search
import authSystem, { USER_ROLES } from '../../utils/auth.js';
import { db, COLLECTIONS } from '../../config/firebase-config.js';
import { logger, LOG_CATEGORIES } from '../../utils/logger.js';
import { showToast, DOMUtils } from '../../utils/common.js';
import { collection, getDocs } from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js';

async function ensureStudent() {
    await authSystem.waitForAuth();
    authSystem.requireAuth(USER_ROLES.STUDENT);
}

async function loadTeachers() {
    const list = document.getElementById('teachersList');
    if (!list) return [];
    list.innerHTML = '';
    const out = [];
    const snapshot = await getDocs(collection(db, COLLECTIONS.TEACHERS));
    snapshot.forEach((d) => {
        const t = d.data();
        out.push({ id: d.id, ...t });
        const li = document.createElement('li');
        li.className = 'teacher-item';
        li.innerHTML = `
            <strong>${t.name}</strong>
            <div>${t.profile?.department || ''} • ${t.profile?.subject || ''}</div>
        `;
        list.appendChild(li);
    });
    return out;
}

function bindSearch(teachers) {
    const input = document.getElementById('searchInput');
    const list = document.getElementById('teachersList');
    if (!input || !list) return;
    const handler = DOMUtils.debounce(() => {
        const q = input.value.toLowerCase();
        list.querySelectorAll('.teacher-item').forEach((li, idx) => {
            const t = teachers[idx];
            const text = `${t.name} ${t.profile?.department || ''} ${t.profile?.subject || ''}`.toLowerCase();
            li.style.display = text.includes(q) ? '' : 'none';
        });
    }, 200);
    input.addEventListener('input', handler);
}

export async function initTeacherSearch() {
    try {
        await ensureStudent();
        const teachers = await loadTeachers();
        bindSearch(teachers);
    } catch (error) {
        logger.error('Teacher search init failed', LOG_CATEGORIES.STUDENT, {}, error);
        showToast('Failed to load teachers', 'error');
    }
}

document.addEventListener('DOMContentLoaded', initTeacherSearch);

export default { initTeacherSearch };


