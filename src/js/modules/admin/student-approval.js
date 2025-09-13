// Admin Student Approval Module
import authSystem, { USER_ROLES } from '../../utils/auth.js';
import { db, COLLECTIONS } from '../../config/firebase-config.js';
import { logger, LOG_CATEGORIES } from '../../utils/logger.js';
import { showToast } from '../../utils/common.js';
import { collection, getDocs, updateDoc, doc } from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js';

async function ensureAdmin() {
    await authSystem.waitForAuth();
    authSystem.requireAuth(USER_ROLES.ADMIN);
}

async function renderStudents() {
    const tbody = document.getElementById('studentsTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const snapshot = await getDocs(collection(db, COLLECTIONS.STUDENTS));
    snapshot.forEach((d) => {
        const s = d.data();
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${s.name}</td>
            <td>${s.profile?.studentId || ''}</td>
            <td>${s.profile?.department || ''}</td>
            <td>${s.email}</td>
            <td>${s.approved ? 'Approved' : 'Pending'}</td>
            <td>
                <button class="btn btn-success" data-action="approve" data-id="${d.id}">Approve</button>
                <button class="btn btn-warning" data-action="reject" data-id="${d.id}">Reject</button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    tbody.querySelectorAll('button[data-action]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-id');
            const action = btn.getAttribute('data-action');
            try {
                await updateDoc(doc(db, COLLECTIONS.USERS, id), { approved: action === 'approve' });
                await updateDoc(doc(db, COLLECTIONS.STUDENTS, id), { approved: action === 'approve' });
                showToast(`Student ${action === 'approve' ? 'approved' : 'rejected'}`, 'success');
                await renderStudents();
            } catch (error) {
                logger.error('Update student approval failed', LOG_CATEGORIES.ADMIN, {}, error);
                showToast('Failed to update student', 'error');
            }
        });
    });
}

export async function initStudentApproval() {
    try {
        await ensureAdmin();
        await renderStudents();
    } catch (error) {
        logger.error('Student approval init failed', LOG_CATEGORIES.ADMIN, {}, error);
    }
}

document.addEventListener('DOMContentLoaded', initStudentApproval);

export default { initStudentApproval };


