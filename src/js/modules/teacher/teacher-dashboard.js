// Teacher Dashboard Module
import authSystem, { USER_ROLES } from '../../utils/auth.js';
import { logger } from '../../utils/logger.js';
import { showToast } from '../../utils/common.js';

async function ensureTeacher() {
    await authSystem.waitForAuth();
    authSystem.requireAuth(USER_ROLES.TEACHER);
}

function initNav() {
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            try {
                await authSystem.logout();
            } catch {
                showToast('Failed to logout', 'error');
            }
        });
    }
}

export async function initTeacherDashboard() {
    try {
        await ensureTeacher();
        logger.trackPageView('teacher_dashboard');
        initNav();
        showToast('Welcome, Teacher!', 'success', 2000);
    } catch (error) {
        logger.error('Teacher access denied', 'teacher', {}, error);
        showToast('Access denied. Teachers only.', 'error');
        setTimeout(() => (window.location.href = '/index.html'), 1200);
    }
}

document.addEventListener('DOMContentLoaded', initTeacherDashboard);

export default { initTeacherDashboard };


