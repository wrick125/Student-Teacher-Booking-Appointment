// Teacher Appointment Management
import authSystem, { USER_ROLES } from '../../utils/auth.js';
import { db, COLLECTIONS, STATUS_TYPES } from '../../config/firebase-config.js';
import { logger, LOG_CATEGORIES } from '../../utils/logger.js';
import { showToast, DateTimeUtils } from '../../utils/common.js';
import { collection, query, where, getDocs, updateDoc, doc } from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js';

async function ensureTeacher() {
    await authSystem.waitForAuth();
    authSystem.requireAuth(USER_ROLES.TEACHER);
}

async function loadAppointments() {
    const { user } = authSystem.getCurrentUser();
    const tbody = document.getElementById('appointmentsTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    const q = query(collection(db, COLLECTIONS.APPOINTMENTS), where('teacherId', '==', user.uid));
    const snapshot = await getDocs(q);
    snapshot.forEach((d) => {
        const a = d.data();
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${a.studentName}</td>
            <td>${DateTimeUtils.formatDate(a.date, true)}</td>
            <td>${a.time}</td>
            <td>${a.status}</td>
            <td>
                <button class="btn btn-success" data-action="approve" data-id="${d.id}">Approve</button>
                <button class="btn btn-danger" data-action="cancel" data-id="${d.id}">Cancel</button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    tbody.querySelectorAll('button[data-action]').forEach((btn) => {
        btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-id');
            const action = btn.getAttribute('data-action');
            const status = action === 'approve' ? STATUS_TYPES.APPROVED : STATUS_TYPES.CANCELLED;
            try {
                await updateDoc(doc(db, COLLECTIONS.APPOINTMENTS, id), { status });
                showToast(`Appointment ${status}`, 'success');
                await loadAppointments();
            } catch (error) {
                logger.error('Update appointment failed', LOG_CATEGORIES.TEACHER, {}, error);
                showToast('Failed to update appointment', 'error');
            }
        });
    });
}

export async function initAppointmentManagement() {
    try {
        await ensureTeacher();
        await loadAppointments();
    } catch (error) {
        logger.error('Appointment management init failed', LOG_CATEGORIES.TEACHER, {}, error);
    }
}

document.addEventListener('DOMContentLoaded', initAppointmentManagement);

export default { initAppointmentManagement };


