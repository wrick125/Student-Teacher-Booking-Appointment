// Admin Dashboard Module
import authSystem, { USER_ROLES } from '../../utils/auth.js';
import { logger } from '../../utils/logger.js';
import { showToast } from '../../utils/common.js';

function initNav() {
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            try {
                await authSystem.logout();
            } catch (error) {
                showToast('Failed to logout', 'error');
            }
        });
    }
}

async function ensureAdmin() {
    await authSystem.waitForAuth();
    authSystem.requireAuth(USER_ROLES.ADMIN);
}

export async function initAdminDashboard() {
    try {
        await ensureAdmin();
        logger.trackPageView('admin_dashboard');
        initNav();
        showToast('Welcome, Admin!', 'success', 2000);
    } catch (error) {
        logger.error('Admin access denied', 'admin', {}, error);
        showToast('Access denied. Admins only.', 'error');
        setTimeout(() => (window.location.href = '/index.html'), 1200);
    }
}

document.addEventListener('DOMContentLoaded', initAdminDashboard);

export default { initAdminDashboard };


