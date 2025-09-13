// Main Application Entry Point
import { initializeFirebase } from './config/firebase-config.js';
import { logger, LOG_CATEGORIES } from './utils/logger.js';
import { authSystem, USER_ROLES } from './utils/auth.js';
import { showToast, hideLoading, FormValidator, DOMUtils } from './utils/common.js';

class AppController {
    constructor() {
        this.isInitialized = false;
        this.currentModal = null;
        this.validators = {};

        // Attach UI handlers immediately so modals work even if Firebase isn't ready
        this.setupEventListeners();
        this.setupValidators();

        // Continue with async initialization (Firebase/Auth)
        this.initialize();
    }

    // Initialize the application
    async initialize() {
        try {
            logger.info('Initializing application', LOG_CATEGORIES.SYSTEM);
            
            // Initialize Firebase
            const firebaseInitialized = await initializeFirebase();
            if (!firebaseInitialized) {
                throw new Error('Firebase initialization failed');
            }

            // Wait for auth initialization
            await authSystem.waitForAuth();

            this.isInitialized = true;
            logger.info('Application initialized successfully', LOG_CATEGORIES.SYSTEM);
            
            // Hide loading spinner if present
            hideLoading();

        } catch (error) {
            logger.error('Application initialization failed', LOG_CATEGORIES.SYSTEM, {}, error);
            showToast('Application failed to initialize. Please refresh the page.', 'error');
        }
    }

    // Setup event listeners
    setupEventListeners() {
        // Modal close on background click
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('modal')) {
                this.closeModal();
            }
        });

        // Escape key to close modals
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.currentModal) {
                this.closeModal();
            }
        });

        // Login form submission
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => this.handleLogin(e));
        }

        // Registration form submission
        const registerForm = document.getElementById('registerForm');
        if (registerForm) {
            registerForm.addEventListener('submit', (e) => this.handleRegistration(e));
        }

        // Open register via link (works without inline onclick)
        const openRegister = document.getElementById('openRegisterLink');
        if (openRegister) {
            openRegister.addEventListener('click', (e) => {
                e.preventDefault();
                this.showRegisterModal();
            });
        }

        // Track user interactions for analytics
        document.addEventListener('click', (e) => {
            if (e.target.matches('button, a, .login-card')) {
                logger.trackInteraction(e.target.tagName, 'click', {
                    className: e.target.className,
                    id: e.target.id,
                    text: e.target.textContent?.slice(0, 50)
                });
            }
        });

        // Open login modal via delegated handler (works without inline onclick)
        document.addEventListener('click', (e) => {
            const card = e.target.closest('.login-card');
            if (!card) return;
            const role = card.getAttribute('data-role');
            if (role) this.showLoginModal(role);
        });

        logger.debug('Event listeners setup complete', LOG_CATEGORIES.SYSTEM);
    }

    // Setup form validators
    setupValidators() {
        const loginForm = document.getElementById('loginForm');
        if (loginForm) {
            this.validators.login = new FormValidator(loginForm);
        }

        const registerForm = document.getElementById('registerForm');
        if (registerForm) {
            this.validators.register = new FormValidator(registerForm);
        }

        logger.debug('Form validators setup complete', LOG_CATEGORIES.SYSTEM);
    }

    // Handle login form submission
    async handleLogin(event) {
        event.preventDefault();
        
        if (!this.isInitialized) {
            showToast('Application is still loading. Please wait.', 'warning');
            return;
        }

        const formData = new FormData(event.target);
        const loginData = {
            email: formData.get('email').trim(),
            password: formData.get('password'),
            role: formData.get('userRole') || document.getElementById('userRole').value
        };

        // Validate form
        if (!this.validateLoginForm(loginData)) {
            return;
        }

        try {
            await authSystem.login(loginData.email, loginData.password, loginData.role);
            this.closeModal();
        } catch (error) {
            // Error is already handled in authSystem.login
            console.error('Login failed:', error);
        }
    }

    // Handle registration form submission
    async handleRegistration(event) {
        event.preventDefault();
        
        if (!this.isInitialized) {
            showToast('Application is still loading. Please wait.', 'warning');
            return;
        }

        const formData = new FormData(event.target);
        const registrationData = {
            name: formData.get('name').trim(),
            email: formData.get('email').trim(),
            password: formData.get('password'),
            studentId: formData.get('studentId').trim().toUpperCase(),
            department: formData.get('department')
        };

        // Validate form
        if (!this.validateRegistrationForm(registrationData)) {
            return;
        }

        try {
            await authSystem.registerStudent(registrationData);
            this.closeRegisterModal();
        } catch (error) {
            // Error is already handled in authSystem.registerStudent
            console.error('Registration failed:', error);
        }
    }

    // Validate login form
    validateLoginForm(data) {
        const validator = this.validators.login;
        if (!validator) return true;

        validator.clearErrors();

        // Email validation
        if (!data.email) {
            validator.addError('email', 'Email is required');
        } else if (!validator.validateEmail(data.email)) {
            validator.addError('email', 'Please enter a valid email address');
        }

        // Password validation
        if (!data.password) {
            validator.addError('password', 'Password is required');
        }

        // Role validation
        if (!data.role || !Object.values(USER_ROLES).includes(data.role)) {
            showToast('Please select a valid user role', 'error');
            return false;
        }

        if (!validator.isValid()) {
            validator.showErrors();
            return false;
        }

        return true;
    }

    // Validate registration form
    validateRegistrationForm(data) {
        const validator = this.validators.register;
        if (!validator) return true;

        validator.clearErrors();

        // Name validation
        if (!data.name) {
            validator.addError('name', 'Full name is required');
        } else if (data.name.length < 2) {
            validator.addError('name', 'Name must be at least 2 characters long');
        }

        // Email validation
        if (!data.email) {
            validator.addError('email', 'Email is required');
        } else if (!validator.validateEmail(data.email)) {
            validator.addError('email', 'Please enter a valid email address');
        }

        // Password validation
        if (!data.password) {
            validator.addError('password', 'Password is required');
        } else if (!validator.validatePassword(data.password)) {
            validator.addError('password', 'Password must be at least 6 characters long');
        }

        // Student ID validation
        if (!data.studentId) {
            validator.addError('studentId', 'Student ID is required');
        } else if (!validator.validateStudentId(data.studentId)) {
            validator.addError('studentId', 'Student ID must be 6-12 alphanumeric characters');
        }

        // Department validation
        if (!data.department) {
            validator.addError('department', 'Please select a department');
        }

        if (!validator.isValid()) {
            validator.showErrors();
            return false;
        }

        return true;
    }

    // Show login modal
    showLoginModal(role) {
        if (!this.isInitialized) {
            showToast('Application is still loading. Please wait.', 'warning');
            return;
        }

        const modal = document.getElementById('loginModal');
        const modalTitle = document.getElementById('modalTitle');
        const userRoleInput = document.getElementById('userRole');

        if (modal && modalTitle && userRoleInput) {
            modalTitle.textContent = `${role.charAt(0).toUpperCase() + role.slice(1)} Login`;
            userRoleInput.value = role;
            modal.style.display = 'block';
            this.currentModal = 'login';

            // Focus on email input
            setTimeout(() => {
                const emailInput = document.getElementById('email');
                if (emailInput) emailInput.focus();
            }, 100);

            logger.logActivity('modal_opened', { modalType: 'login', role });
        }
    }

    // Show registration modal
    showRegisterModal() {
        if (!this.isInitialized) {
            showToast('Application is still loading. Please wait.', 'warning');
            return;
        }

        const modal = document.getElementById('registerModal');
        if (modal) {
            modal.style.display = 'block';
            this.currentModal = 'register';

            // Focus on name input
            setTimeout(() => {
                const nameInput = document.getElementById('regName');
                if (nameInput) nameInput.focus();
            }, 100);

            logger.logActivity('modal_opened', { modalType: 'register' });
        }
    }

    // Close login modal
    closeModal() {
        const modal = document.getElementById('loginModal');
        if (modal) {
            modal.style.display = 'none';
            this.currentModal = null;

            // Clear form
            const form = document.getElementById('loginForm');
            if (form) {
                form.reset();
                if (this.validators.login) {
                    this.validators.login.clearErrors();
                }
            }

            logger.logActivity('modal_closed', { modalType: 'login' });
        }
    }

    // Close registration modal
    closeRegisterModal() {
        const modal = document.getElementById('registerModal');
        if (modal) {
            modal.style.display = 'none';
            this.currentModal = null;

            // Clear form
            const form = document.getElementById('registerForm');
            if (form) {
                form.reset();
                if (this.validators.register) {
                    this.validators.register.clearErrors();
                }
            }

            logger.logActivity('modal_closed', { modalType: 'register' });
        }
    }

    // Check application status
    getStatus() {
        return {
            initialized: this.isInitialized,
            currentModal: this.currentModal,
            authenticated: authSystem.isAuthenticated(),
            userRole: authSystem.getCurrentUser()?.userData?.role
        };
    }
}

// Global functions for HTML onclick handlers
window.showLoginModal = (role) => {
    if (window.appController) {
        window.appController.showLoginModal(role);
    }
};

window.showRegisterModal = () => {
    if (window.appController) {
        window.appController.showRegisterModal();
    }
};

window.closeModal = () => {
    if (window.appController) {
        window.appController.closeModal();
    }
};

window.closeRegisterModal = () => {
    if (window.appController) {
        window.appController.closeRegisterModal();
    }
};

// Initialize application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    logger.info('DOM loaded, initializing application controller', LOG_CATEGORIES.SYSTEM);
    window.appController = new AppController();
    
    // Track page view
    logger.trackPageView(window.location.pathname);
});

// Handle page visibility changes
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
        logger.logActivity('page_visible');
    } else {
        logger.logActivity('page_hidden');
    }
});

// Handle network status changes
window.addEventListener('online', () => {
    logger.info('Network connection restored', LOG_CATEGORIES.SYSTEM);
    showToast('Connection restored', 'success', 2000);
});

window.addEventListener('offline', () => {
    logger.warn('Network connection lost', LOG_CATEGORIES.SYSTEM);
    showToast('Connection lost. Some features may not work properly.', 'warning', 5000);
});

// Export app controller for testing
export { AppController };