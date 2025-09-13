// Teacher Message Handler
import authSystem, { USER_ROLES } from '../../utils/auth.js';
import { db, COLLECTIONS } from '../../config/firebase-config.js';
import { logger, LOG_CATEGORIES } from '../../utils/logger.js';
import { showToast, DateTimeUtils } from '../../utils/common.js';
import { collection, query, where, getDocs, addDoc } from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js';

async function ensureTeacher() {
    await authSystem.waitForAuth();
    authSystem.requireAuth(USER_ROLES.TEACHER);
}

async function renderMessages() {
    const { user } = authSystem.getCurrentUser();
    const list = document.getElementById('messagesList');
    if (!list) return;
    list.innerHTML = '';

    const q = query(collection(db, COLLECTIONS.MESSAGES), where('teacherId', '==', user.uid));
    const snapshot = await getDocs(q);
    snapshot.forEach((d) => {
        const m = d.data();
        const li = document.createElement('li');
        li.innerHTML = `<strong>${m.studentName}</strong>: ${m.text} <em>${DateTimeUtils.getRelativeTime(m.createdAt)}</em>`;
        list.appendChild(li);
    });
}

function bindReply() {
    const form = document.getElementById('replyForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const { user } = authSystem.getCurrentUser();
        const message = form.querySelector('textarea[name="message"]').value;
        const studentId = form.querySelector('input[name="studentId"]').value;
        try {
            await addDoc(collection(db, COLLECTIONS.MESSAGES), {
                teacherId: user.uid,
                studentId,
                text: message,
                from: 'teacher',
                createdAt: new Date().toISOString()
            });
            showToast('Message sent', 'success');
            form.reset();
            await renderMessages();
        } catch (error) {
            logger.error('Send reply failed', LOG_CATEGORIES.TEACHER, {}, error);
            showToast('Failed to send message', 'error');
        }
    });
}

export async function initMessageHandler() {
    try {
        await ensureTeacher();
        await renderMessages();
        bindReply();
    } catch (error) {
        logger.error('Message handler init failed', LOG_CATEGORIES.TEACHER, {}, error);
    }
}

document.addEventListener('DOMContentLoaded', initMessageHandler);

export default { initMessageHandler };


