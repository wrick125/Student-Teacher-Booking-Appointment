// Admin Teacher Management Module
import authSystem, { USER_ROLES } from '../../utils/auth.js';
import { db, COLLECTIONS } from '../../config/firebase-config.js';
import { logger, LOG_CATEGORIES } from '../../utils/logger.js';
import { showToast, FormValidator } from '../../utils/common.js';
import { collection, addDoc, getDocs, deleteDoc, doc } from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js';

function getFormData(form) {
    const formData = new FormData(form);
    return Object.fromEntries(formData.entries());
}

async function listTeachers() {
    const tbody = document.getElementById('teachersTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const snapshot = await getDocs(collection(db, COLLECTIONS.TEACHERS));
    snapshot.forEach((d) => {
        const data = d.data();
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${data.name || ''}</td>
            <td>${data.profile?.department || ''}</td>
            <td>${data.profile?.subject || ''}</td>
            <td>${data.email || ''}</td>
            <td>
                <button class="btn btn-danger" data-id="${d.id}">Delete</button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    tbody.querySelectorAll('button[data-id]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            try {
                await deleteDoc(doc(db, COLLECTIONS.TEACHERS, btn.getAttribute('data-id')));
                showToast('Teacher deleted', 'success');
                await listTeachers();
            } catch (error) {
                logger.error('Delete teacher failed', LOG_CATEGORIES.ADMIN, {}, error);
                showToast('Failed to delete teacher', 'error');
            }
        });
    });
}

async function bindCreateTeacher() {
    const form = document.getElementById('addTeacherForm');
    if (!form) return;

    const validator = new FormValidator(form);
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = getFormData(form);

        validator.clearErrors();
        if (!validator.validateEmail(data.email)) {
            validator.addError('email', 'Valid email required');
        }
        if (!validator.validateRequired(data.name, 'Name')) {
            validator.addError('name', 'Name is required');
        }
        if (!validator.isValid()) {
            validator.showErrors();
            return;
        }

        try {
            await addDoc(collection(db, COLLECTIONS.TEACHERS), {
                name: data.name,
                email: data.email,
                role: 'teacher',
                profile: {
                    department: data.department || '',
                    subject: data.subject || ''
                },
                createdAt: new Date().toISOString()
            });
            showToast('Teacher added', 'success');
            form.reset();
            await listTeachers();
        } catch (error) {
            logger.error('Add teacher failed', LOG_CATEGORIES.ADMIN, {}, error);
            showToast('Failed to add teacher', 'error');
        }
    });
}

async function ensureAdmin() {
    await authSystem.waitForAuth();
    authSystem.requireAuth(USER_ROLES.ADMIN);
}

export async function initTeacherManagement() {
    try {
        await ensureAdmin();
        await listTeachers();
        await bindCreateTeacher();
    } catch (error) {
        logger.error('Teacher management init failed', LOG_CATEGORIES.ADMIN, {}, error);
    }
}

document.addEventListener('DOMContentLoaded', initTeacherManagement);

export default { initTeacherManagement };


