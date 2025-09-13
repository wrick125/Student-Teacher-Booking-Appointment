// Student Dashboard Module
import authSystem, { USER_ROLES } from '../../utils/auth.js';
import { logger } from '../../utils/logger.js';
import { showToast } from '../../utils/common.js';

async function ensureStudent() {
    await authSystem.waitForAuth();
    authSystem.requireAuth(USER_ROLES.STUDENT);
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

export async function initStudentDashboard() {
    try {
        await ensureStudent();
        logger.trackPageView('student_dashboard');
        initNav();
        showToast('Welcome, Student!', 'success', 2000);
    } catch (error) {
        logger.error('Student access denied', 'student', {}, error);
        showToast('Access denied. Students only.', 'error');
        setTimeout(() => (window.location.href = '/index.html'), 1200);
    }
}

document.addEventListener('DOMContentLoaded', initStudentDashboard);

export default { initStudentDashboard };

// Student Dashboard Module
import { auth, db, COLLECTIONS, STATUS_TYPES } from '../../config/firebase-config.js';
import { authSystem } from '../../utils/auth.js';
import { logger, LOG_CATEGORIES } from '../../utils/logger.js';
import { showToast, showLoading, hideLoading, DateTimeUtils } from '../../utils/common.js';

import {
    collection,
    query,
    where,
    orderBy,
    limit,
    getDocs,
    onSnapshot,
    doc,
    updateDoc
} from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js';

class StudentDashboard {
    constructor() {
        this.currentSection = 'overview';
        this.currentUser = null;
        this.appointmentsListener = null;
        this.messagesListener = null;
        this.stats = {
            total: 0,
            pending: 0,
            approved: 0,
            upcoming: 0
        };
        
        this.initialize();
    }

    // Initialize dashboard
    async initialize() {
        try {
            // Wait for authentication
            await authSystem.waitForAuth();
            
            if (!authSystem.isAuthenticated()) {
                window.location.href = '/index.html';
                return;
            }

            // Verify student role
            const { user, userData } = authSystem.getCurrentUser();
            if (!userData || userData.role !== 'student') {
                showToast('Access denied. Student account required.', 'error');
                setTimeout(() => authSystem.logout(), 2000);
                return;
            }

            // Check if approved
            if (!userData.approved) {
                showToast('Your account is pending approval.', 'warning');
                setTimeout(() => authSystem.logout(), 3000);
                return;
            }

            this.currentUser = userData;
            
            // Initialize UI
            this.setupEventListeners();
            this.loadUserProfile();
            this.setupRealtimeListeners();
            this.loadDashboardData();
            
            logger.logActivity('dashboard_loaded', { role: 'student' });
            
        } catch (error) {
            logger.error('Dashboard initialization failed', LOG_CATEGORIES.STUDENT, {}, error);
            showToast('Failed to load dashboard. Please refresh the page.', 'error');
        }
    }

    // Setup event listeners
    setupEventListeners() {
        // Navigation
        const navLinks = document.querySelectorAll('.nav-link');
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const section = e.currentTarget.getAttribute('onclick')?.match(/showSection\('(.+?)'\)/)?.[1];
                if (section) {
                    this.showSection(section);
                }
            });
        });

        // Profile form
        const profileForm = document.getElementById('profileForm');
        if (profileForm) {
            profileForm.addEventListener('submit', (e) => this.updateProfile(e));
        }

        // Compose message form
        const composeForm = document.getElementById('composeMessageForm');
        if (composeForm) {
            composeForm.addEventListener('submit', (e) => this.sendMessage(e));
        }

        // Global functions for HTML onclick handlers
        window.showSection = (section) => this.showSection(section);
        window.logout = () => authSystem.logout();
        window.showComposeMessage = () => this.showComposeMessage();
        window.closeComposeMessage = () => this.closeComposeMessage();
        window.filterAppointments = (filter) => this.filterAppointments(filter);

        logger.debug('Event listeners setup complete', LOG_CATEGORIES.STUDENT);
    }

    // Load user profile data
    loadUserProfile() {
        const userNameElement = document.getElementById('userName');
        if (userNameElement) {
            userNameElement.textContent = this.currentUser.name || 'Student';
        }

        // Fill profile form
        this.fillProfileForm();
    }

    // Fill profile form with user data
    fillProfileForm() {
        const fields = {
            'profileName': this.currentUser.name || '',
            'profileEmail': this.currentUser.email || '',
            'profileStudentId': this.currentUser.profile?.studentId || '',
            'profileDepartment': this.currentUser.profile?.department || '',
            'profilePhone': this.currentUser.profile?.contactNumber || ''
        };

        Object.entries(fields).forEach(([fieldId, value]) => {
            const field = document.getElementById(fieldId);
            if (field) {
                field.value = value;
            }
        });
    }

    // Setup realtime listeners
    setupRealtimeListeners() {
        const userId = authSystem.getCurrentUser().user.uid;

        // Listen to appointments
        const appointmentsQuery = query(
            collection(db, COLLECTIONS.APPOINTMENTS),
            where('studentId', '==', userId),
            orderBy('createdAt', 'desc')
        );

        this.appointmentsListener = onSnapshot(appointmentsQuery, (snapshot) => {
            this.handleAppointmentsUpdate(snapshot);
        }, (error) => {
            logger.error('Appointments listener error', LOG_CATEGORIES.STUDENT, {}, error);
        });

        // Listen to messages
        const messagesQuery = query(
            collection(db, COLLECTIONS.MESSAGES),
            where('recipientId', '==', userId),
            orderBy('createdAt', 'desc'),
            limit(10)
        );

        this.messagesListener = onSnapshot(messagesQuery, (snapshot) => {
            this.handleMessagesUpdate(snapshot);
        }, (error) => {
            logger.error('Messages listener error', LOG_CATEGORIES.STUDENT, {}, error);
        });
    }

    // Handle appointments update
    handleAppointmentsUpdate(snapshot) {
        const appointments = [];
        
        snapshot.forEach((doc) => {
            appointments.push({
                id: doc.id,
                ...doc.data()
            });
        });

        this.updateAppointmentStats(appointments);
        this.updateAppointmentsList(appointments);
        this.updateUpcomingAppointments(appointments);
    }

    // Handle messages update
    handleMessagesUpdate(snapshot) {
        const messages = [];
        
        snapshot.forEach((doc) => {
            messages.push({
                id: doc.id,
                ...doc.data()
            });
        });

        this.updateRecentMessages(messages);
    }

    // Update appointment statistics
    updateAppointmentStats(appointments) {
        const now = new Date();
        
        this.stats = {
            total: appointments.length,
            pending: appointments.filter(apt => apt.status === STATUS_TYPES.PENDING).length,
            approved: appointments.filter(apt => apt.status === STATUS_TYPES.APPROVED).length,
            upcoming: appointments.filter(apt => {
                if (apt.status !== STATUS_TYPES.APPROVED) return false;
                const aptDate = new Date(apt.date);
                return aptDate > now;
            }).length
        };

        // Update UI
        document.getElementById('totalAppointments').textContent = this.stats.total;
        document.getElementById('pendingAppointments').textContent = this.stats.pending;
        document.getElementById('approvedAppointments').textContent = this.stats.approved;
        document.getElementById('upcomingAppointments').textContent = this.stats.upcoming;
    }

    // Update appointments list
    updateAppointmentsList(appointments, filter = 'all') {
        const container = document.getElementById('appointmentsList');
        if (!container) return;

        let filteredAppointments = appointments;
        
        if (filter !== 'all') {
            filteredAppointments = appointments.filter(apt => apt.status === filter);
        }

        if (filteredAppointments.length === 0) {
            container.innerHTML = `
                <div class="placeholder">
                    ${filter === 'all' ? 'No appointments found.' : `No ${filter} appointments.`}
                </div>
            `;
            return;
        }

        const appointmentsHTML = filteredAppointments.map(appointment => 
            this.renderAppointmentItem(appointment)
        ).join('');

        container.innerHTML = appointmentsHTML;
    }

    // Render appointment item
    renderAppointmentItem(appointment) {
        const statusClass = `status-${appointment.status}`;
        const appointmentDate = new Date(appointment.date);
        const isUpcoming = appointment.status === STATUS_TYPES.APPROVED && appointmentDate > new Date();

        return `
            <div class="appointment-item" data-status="${appointment.status}">
                <div class="appointment-header">
                    <div>
                        <div class="appointment-title">${appointment.purpose || 'Meeting'}</div>
                        <div class="appointment-teacher">${appointment.teacherName}</div>
                    </div>
                    <span class="appointment-status ${statusClass}">${appointment.status}</span>
                </div>
                
                <div class="appointment-details">
                    <div class="detail-item">
                        <span>📅</span>
                        <span>${DateTimeUtils.formatDate(appointmentDate, true)}</span>
                    </div>
                    <div class="detail-item">
                        <span>⏰</span>
                        <span>${appointment.time}</span>
                    </div>
                    <div class="detail-item">
                        <span>⏱️</span>
                        <span>${appointment.duration} minutes</span>
                    </div>
                    <div class="detail-item">
                        <span>🏢</span>
                        <span>${appointment.teacherDepartment}</span>
                    </div>
                </div>

                ${appointment.message ? `
                    <div class="appointment-message">
                        <strong>Message:</strong> ${appointment.message}
                    </div>
                ` : ''}

                ${appointment.teacherNotes ? `
                    <div class="teacher-notes">
                        <strong>Teacher Notes:</strong> ${appointment.teacherNotes}
                    </div>
                ` : ''}

                <div class="appointment-actions">
                    ${appointment.status === STATUS_TYPES.PENDING ? `
                        <button class="btn btn-secondary btn-sm" onclick="cancelAppointment('${appointment.id}')">
                            Cancel
                        </button>
                    ` : ''}
                    
                    ${isUpcoming ? `
                        <button class="btn btn-primary btn-sm" onclick="sendMessage('${appointment.teacherId}', 'Appointment: ${appointment.purpose}')">
                            Message Teacher
                        </button>
                    ` : ''}
                </div>
            </div>
        `;
    }

    // Update upcoming appointments widget
    updateUpcomingAppointments(appointments) {
        const container = document.getElementById('upcomingAppointmentsList');
        if (!container) return;

        const now = new Date();
        const upcoming = appointments
            .filter(apt => apt.status === STATUS_TYPES.APPROVED && new Date(apt.date) > now)
            .sort((a, b) => new Date(a.date) - new Date(b.date))
            .slice(0, 5);

        if (upcoming.length === 0) {
            container.innerHTML = '<div class="placeholder">No upcoming appointments</div>';
            return;
        }

        const upcomingHTML = upcoming.map(appointment => `
            <div class="appointment-summary">
                <div class="summary-info">
                    <div class="summary-title">${appointment.purpose}</div>
                    <div class="summary-teacher">${appointment.teacherName}</div>
                    <div class="summary-time">
                        ${DateTimeUtils.formatDate(new Date(appointment.date))} at ${appointment.time}
                    </div>
                </div>
            </div>
        `).join('');

        container.innerHTML = upcomingHTML;
    }

    // Update recent messages widget
    updateRecentMessages(messages) {
        const container = document.getElementById('recentMessagesList');
        if (!container) return;

        if (messages.length === 0) {
            container.innerHTML = '<div class="placeholder">No recent messages</div>';
            return;
        }

        const messagesHTML = messages.slice(0, 5).map(message => `
            <div class="message-summary">
                <div class="summary-info">
                    <div class="summary-subject">${message.subject}</div>
                    <div class="summary-from">From: ${message.senderName}</div>
                    <div class="summary-time">
                        ${DateTimeUtils.getRelativeTime(message.createdAt?.toDate())}
                    </div>
                </div>
            </div>
        `).join('');

        container.innerHTML = messagesHTML;
    }

    // Show section
    showSection(sectionName) {
        // Update navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
        });
        document.querySelector(`[onclick*="${sectionName}"]`)?.parentElement?.classList?.add('active');

        // Update content sections
        document.querySelectorAll('.content-section').forEach(section => {
            section.classList.remove('active');
        });
        
        const targetSection = document.getElementById(`${sectionName}-section`);
        if (targetSection) {
            targetSection.classList.add('active');
            this.currentSection = sectionName;
            
            // Load section-specific data
            this.loadSectionData(sectionName);
            
            logger.logActivity('section_viewed', { section: sectionName });
        }
    }

    // Load section-specific data
    loadSectionData(sectionName) {
        switch (sectionName) {
            case 'overview':
                this.loadDashboardData();
                break;
            case 'search':
                // Search data loaded on demand
                break;
            case 'book':
                this.loadAvailableTeachers();
                break;
            case 'messages':
                this.loadAllMessages();
                break;
        }
    }

    // Load dashboard data
    async loadDashboardData() {
        // Data is loaded via realtime listeners
        logger.debug('Dashboard data loaded', LOG_CATEGORIES.STUDENT);
    }

    // Load available teachers for booking
    async loadAvailableTeachers() {
        const container = document.getElementById('availableTeachers');
        if (!container) return;

        try {
            showLoading('Loading teachers...');
            
            const teachersQuery = query(collection(db, COLLECTIONS.TEACHERS));
            const snapshot = await getDocs(teachersQuery);
            
            const teachers = [];
            snapshot.forEach(doc => {
                teachers.push({ id: doc.id, ...doc.data() });
            });

            this.renderTeacherSelection(teachers);
            
        } catch (error) {
            logger.error('Error loading teachers', LOG_CATEGORIES.STUDENT, {}, error);
            showToast('Failed to load teachers', 'error');
        } finally {
            hideLoading();
        }
    }

    // Render teacher selection
    renderTeacherSelection(teachers) {
        const container = document.getElementById('availableTeachers');
        if (!container) return;

        if (teachers.length === 0) {
            container.innerHTML = '<div class="placeholder">No teachers available</div>';
            return;
        }

        const teachersHTML = teachers.map(teacher => `
            <div class="teacher-card" onclick="selectTeacher('${teacher.id}', '${teacher.name}', '${teacher.profile?.department}')">
                <div class="teacher-info">
                    <div class="teacher-name">${teacher.name}</div>
                    <div class="teacher-department">${teacher.profile?.department}</div>
                    <div class="teacher-subject">${teacher.profile?.subject}</div>
                </div>
                <div class="teacher-actions">
                    <button class="btn btn-sm btn-primary">Select</button>
                </div>
            </div>
        `).join('');

        container.innerHTML = teachersHTML;

        // Make selectTeacher available globally
        window.selectTeacher = (teacherId, teacherName, department) => {
            this.selectTeacher(teacherId, teacherName, department);
        };
    }

    // Select teacher for booking
    selectTeacher(teacherId, teacherName, department) {
        // Store selected teacher data
        this.selectedTeacher = { id: teacherId, name: teacherName, department };
        
        // Update UI to show selection
        document.querySelectorAll('.teacher-card').forEach(card => {
            card.classList.remove('selected');
        });
        event.currentTarget.classList.add('selected');
        
        // Show next step
        document.getElementById('selectTeacherStep').classList.add('completed');
        document.getElementById('selectTimeStep').classList.remove('hidden');
        
        // Set minimum date to today
        const dateInput = document.getElementById('appointmentDate');
        if (dateInput) {
            const today = new Date().toISOString().split('T')[0];
            dateInput.min = today;
        }
        
        logger.logActivity('teacher_selected', { teacherId, teacherName });
    }

    // Update profile
    async updateProfile(event) {
        event.preventDefault();
        
        const formData = new FormData(event.target);
        const profileData = {
            name: formData.get('name')?.trim(),
            profile: {
                ...this.currentUser.profile,
                department: formData.get('department'),
                contactNumber: formData.get('phone')?.trim()
            }
        };

        try {
            showLoading('Updating profile...');
            
            const userId = authSystem.getCurrentUser().user.uid;
            await updateDoc(doc(db, COLLECTIONS.USERS, userId), profileData);
            
            showToast('Profile updated successfully!', 'success');
            logger.logActivity('profile_updated');
            
        } catch (error) {
            logger.error('Profile update failed', LOG_CATEGORIES.STUDENT, {}, error);
            showToast('Failed to update profile', 'error');
        } finally {
            hideLoading();
        }
    }

    // Filter appointments
    filterAppointments(filter) {
        // Update active filter tab
        document.querySelectorAll('.filter-tab').forEach(tab => {
            tab.classList.remove('active');
        });
        event.currentTarget.classList.add('active');
        
        // Apply filter logic here
        logger.logActivity('appointments_filtered', { filter });
    }

    // Show compose message modal
    showComposeMessage(teacherId = null, subject = null) {
        const modal = document.getElementById('composeMessageModal');
        if (modal) {
            modal.style.display = 'block';
            
            // Pre-fill if provided
            if (teacherId) {
                const teacherSelect = document.getElementById('messageTeacher');
                if (teacherSelect) {
                    teacherSelect.value = teacherId;
                }
            }
            
            if (subject) {
                const subjectInput = document.getElementById('messageSubject');
                if (subjectInput) {
                    subjectInput.value = subject;
                }
            }
        }
    }

    // Close compose message modal
    closeComposeMessage() {
        const modal = document.getElementById('composeMessageModal');
        if (modal) {
            modal.style.display = 'none';
            
            // Clear form
            const form = document.getElementById('composeMessageForm');
            if (form) {
                form.reset();
            }
        }
    }

    // Load all messages
    async loadAllMessages() {
        const container = document.getElementById('messagesList');
        if (!container) return;
        
        // Messages are updated via realtime listener
        logger.debug('Messages section loaded', LOG_CATEGORIES.STUDENT);
    }

    // Cleanup
    cleanup() {
        if (this.appointmentsListener) {
            this.appointmentsListener();
        }
        
        if (this.messagesListener) {
            this.messagesListener();
        }
    }
}

// Initialize dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.studentDashboard = new StudentDashboard();
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (window.studentDashboard) {
        window.studentDashboard.cleanup();
    }
});

export { StudentDashboard };