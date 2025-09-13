// Student Appointment Booking
import authSystem, { USER_ROLES } from '../../utils/auth.js';
import { db, COLLECTIONS, STATUS_TYPES } from '../../config/firebase-config.js';
import { logger, LOG_CATEGORIES } from '../../utils/logger.js';
import { showToast, DateTimeUtils } from '../../utils/common.js';
import { collection, addDoc, getDocs } from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js';

async function ensureStudent() {
    await authSystem.waitForAuth();
    authSystem.requireAuth(USER_ROLES.STUDENT);
}

async function populateTimeSlots() {
    const select = document.getElementById('timeSlot');
    if (!select) return;
    select.innerHTML = '';
    const slots = DateTimeUtils.generateTimeSlots(new Date());
    slots.forEach((s) => {
        const option = document.createElement('option');
        option.value = s.time;
        option.textContent = s.display;
        select.appendChild(option);
    });
}

async function populateTeachers() {
    const select = document.getElementById('teacher');
    if (!select) return;
    select.innerHTML = '';
    const snapshot = await getDocs(collection(db, COLLECTIONS.TEACHERS));
    snapshot.forEach((d) => {
        const t = d.data();
        const option = document.createElement('option');
        option.value = d.id;
        option.textContent = `${t.name} (${t.profile?.department || ''})`;
        select.appendChild(option);
    });
}

function bindBookingForm() {
    const form = document.getElementById('bookAppointmentForm');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const { user, userData } = authSystem.getCurrentUser();
        const teacherId = document.getElementById('teacher').value;
        const date = document.getElementById('date').value;
        const time = document.getElementById('timeSlot').value;
        const purpose = document.getElementById('purpose').value;
        try {
            await addDoc(collection(db, COLLECTIONS.APPOINTMENTS), {
                studentId: user.uid,
                studentName: userData?.name || user.email,
                teacherId,
                date,
                time,
                purpose,
                status: STATUS_TYPES.PENDING,
                createdAt: new Date().toISOString()
            });
            showToast('Appointment requested', 'success');
            form.reset();
        } catch (error) {
            logger.error('Appointment booking failed', LOG_CATEGORIES.STUDENT, {}, error);
            showToast('Failed to request appointment', 'error');
        }
    });
}

export async function initAppointmentBooking() {
    try {
        await ensureStudent();
        await Promise.all([populateTimeSlots(), populateTeachers()]);
        bindBookingForm();
    } catch (error) {
        logger.error('Appointment booking init failed', LOG_CATEGORIES.STUDENT, {}, error);
    }
}

document.addEventListener('DOMContentLoaded', initAppointmentBooking);

export default { initAppointmentBooking };


