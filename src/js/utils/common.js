// Common Utilities and Helper Functions
import { logger, LOG_CATEGORIES } from './logger.js';

// Toast notification system
let toastContainer = null;

// Initialize toast container
function initToastContainer() {
    if (!toastContainer) {
        toastContainer = document.getElementById('toastContainer');
        if (!toastContainer) {
            toastContainer = document.createElement('div');
            toastContainer.id = 'toastContainer';
            toastContainer.className = 'toast-container';
            document.body.appendChild(toastContainer);
        }
    }
    return toastContainer;
}

// Show toast notification
export function showToast(message, type = 'info', duration = 5000) {
    const container = initToastContainer();
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <div class="toast-content">
            <span class="toast-message">${message}</span>
            <button class="toast-close" onclick="this.parentElement.parentElement.remove()">&times;</button>
        </div>
    `;
    
    container.appendChild(toast);
    
    // Auto remove after duration
    setTimeout(() => {
        if (toast.parentElement) {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(100px)';
            setTimeout(() => toast.remove(), 300);
        }
    }, duration);
    
    logger.debug('Toast shown', LOG_CATEGORIES.SYSTEM, { message, type });
}

// Loading spinner functions
export function showLoading(message = 'Loading...') {
    let spinner = document.getElementById('loadingSpinner');
    if (!spinner) {
        spinner = document.createElement('div');
        spinner.id = 'loadingSpinner';
        spinner.className = 'loading-spinner';
        spinner.innerHTML = `
            <div class="spinner"></div>
            <p id="loadingMessage">${message}</p>
        `;
        document.body.appendChild(spinner);
    }
    
    const loadingMessage = document.getElementById('loadingMessage');
    if (loadingMessage) {
        loadingMessage.textContent = message;
    }
    
    spinner.classList.remove('hidden');
    logger.debug('Loading shown', LOG_CATEGORIES.SYSTEM, { message });
}

export function hideLoading() {
    const spinner = document.getElementById('loadingSpinner');
    if (spinner) {
        spinner.classList.add('hidden');
    }
    logger.debug('Loading hidden', LOG_CATEGORIES.SYSTEM);
}

// Form validation utilities
export class FormValidator {
    constructor(formElement) {
        this.form = formElement;
        this.errors = {};
    }

    // Validate email
    validateEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    // Validate password
    validatePassword(password, minLength = 6) {
        return password && password.length >= minLength;
    }

    // Validate required field
    validateRequired(value, fieldName) {
        if (!value || value.trim() === '') {
            this.errors[fieldName] = `${fieldName} is required`;
            return false;
        }
        return true;
    }

    // Validate student ID format
    validateStudentId(studentId) {
        const studentIdRegex = /^[A-Z0-9]{6,12}$/;
        return studentIdRegex.test(studentId);
    }

    // Add error
    addError(field, message) {
        this.errors[field] = message;
    }

    // Clear errors
    clearErrors() {
        this.errors = {};
        // Remove error classes and messages from form
        const errorElements = this.form.querySelectorAll('.error, .error-message');
        errorElements.forEach(el => el.remove());
        
        const inputElements = this.form.querySelectorAll('.input-error');
        inputElements.forEach(el => el.classList.remove('input-error'));
    }

    // Show errors in form
    showErrors() {
        this.clearErrors();
        
        Object.keys(this.errors).forEach(field => {
            const input = this.form.querySelector(`[name="${field}"]`);
            if (input) {
                input.classList.add('input-error');
                
                const errorDiv = document.createElement('div');
                errorDiv.className = 'error-message';
                errorDiv.textContent = this.errors[field];
                input.parentNode.appendChild(errorDiv);
            }
        });
    }

    // Check if form is valid
    isValid() {
        return Object.keys(this.errors).length === 0;
    }

    // Validate entire form
    validateForm(data) {
        this.clearErrors();
        
        // Common validations based on data
        if (data.email && !this.validateEmail(data.email)) {
            this.addError('email', 'Please enter a valid email address');
        }
        
        if (data.password && !this.validatePassword(data.password)) {
            this.addError('password', 'Password must be at least 6 characters long');
        }
        
        if (data.name && !this.validateRequired(data.name, 'Name')) {
            this.addError('name', 'Name is required');
        }
        
        if (data.studentId && !this.validateStudentId(data.studentId)) {
            this.addError('studentId', 'Student ID must be 6-12 alphanumeric characters');
        }
        
        if (!this.isValid()) {
            this.showErrors();
        }
        
        return this.isValid();
    }
}

// Date and time utilities
export class DateTimeUtils {
    // Format date for display
    static formatDate(date, includeTime = false) {
        if (!date) return '';
        
        const d = date instanceof Date ? date : new Date(date);
        const options = {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        };
        
        if (includeTime) {
            options.hour = '2-digit';
            options.minute = '2-digit';
        }
        
        return d.toLocaleDateString('en-US', options);
    }
    
    // Format time for display
    static formatTime(date) {
        if (!date) return '';
        
        const d = date instanceof Date ? date : new Date(date);
        return d.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit'
        });
    }
    
    // Get relative time (e.g., "2 hours ago")
    static getRelativeTime(date) {
        if (!date) return '';
        
        const d = date instanceof Date ? date : new Date(date);
        const now = new Date();
        const diffInMs = now - d;
        const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
        const diffInHours = Math.floor(diffInMinutes / 60);
        const diffInDays = Math.floor(diffInHours / 24);
        
        if (diffInMinutes < 1) return 'Just now';
        if (diffInMinutes < 60) return `${diffInMinutes} minutes ago`;
        if (diffInHours < 24) return `${diffInHours} hours ago`;
        if (diffInDays < 7) return `${diffInDays} days ago`;
        
        return this.formatDate(d);
    }
    
    // Check if date is today
    static isToday(date) {
        if (!date) return false;
        
        const d = date instanceof Date ? date : new Date(date);
        const today = new Date();
        
        return d.toDateString() === today.toDateString();
    }
    
    // Check if date is in the future
    static isFuture(date) {
        if (!date) return false;
        
        const d = date instanceof Date ? date : new Date(date);
        return d > new Date();
    }
    
    // Get business hours for appointment scheduling
    static getBusinessHours() {
        return {
            start: '09:00',
            end: '17:00',
            excludeWeekends: true,
            lunchBreak: {
                start: '12:00',
                end: '13:00'
            }
        };
    }
    
    // Generate time slots for a given date
    static generateTimeSlots(date, duration = 60, businessHours = null) {
        const hours = businessHours || this.getBusinessHours();
        const slots = [];
        
        const [startHour, startMinute] = hours.start.split(':').map(Number);
        const [endHour, endMinute] = hours.end.split(':').map(Number);
        const [lunchStartHour, lunchStartMinute] = hours.lunchBreak.start.split(':').map(Number);
        const [lunchEndHour, lunchEndMinute] = hours.lunchBreak.end.split(':').map(Number);
        
        const startTime = startHour * 60 + startMinute;
        const endTime = endHour * 60 + endMinute;
        const lunchStart = lunchStartHour * 60 + lunchStartMinute;
        const lunchEnd = lunchEndHour * 60 + lunchEndMinute;
        
        for (let time = startTime; time < endTime; time += duration) {
            // Skip lunch break
            if (time >= lunchStart && time < lunchEnd) {
                continue;
            }
            
            const hour = Math.floor(time / 60);
            const minute = time % 60;
            const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
            
            slots.push({
                time: timeString,
                display: this.formatTimeSlot(timeString),
                available: true
            });
        }
        
        return slots;
    }
    
    // Format time slot for display
    static formatTimeSlot(timeString) {
        const [hour, minute] = timeString.split(':').map(Number);
        const period = hour >= 12 ? 'PM' : 'AM';
        const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
        return `${displayHour}:${minute.toString().padStart(2, '0')} ${period}`;
    }
}

// Local storage utilities with error handling
export class StorageUtils {
    // Set item in localStorage
    static setItem(key, value) {
        try {
            const serializedValue = JSON.stringify(value);
            localStorage.setItem(key, serializedValue);
            return true;
        } catch (error) {
            logger.error('Error saving to localStorage', LOG_CATEGORIES.SYSTEM, { key }, error);
            return false;
        }
    }
    
    // Get item from localStorage
    static getItem(key, defaultValue = null) {
        try {
            const item = localStorage.getItem(key);
            return item ? JSON.parse(item) : defaultValue;
        } catch (error) {
            logger.error('Error reading from localStorage', LOG_CATEGORIES.SYSTEM, { key }, error);
            return defaultValue;
        }
    }
    
    // Remove item from localStorage
    static removeItem(key) {
        try {
            localStorage.removeItem(key);
            return true;
        } catch (error) {
            logger.error('Error removing from localStorage', LOG_CATEGORIES.SYSTEM, { key }, error);
            return false;
        }
    }
    
    // Clear all localStorage
    static clear() {
        try {
            localStorage.clear();
            return true;
        } catch (error) {
            logger.error('Error clearing localStorage', LOG_CATEGORIES.SYSTEM, {}, error);
            return false;
        }
    }
}

// DOM utilities
export class DOMUtils {
    // Wait for element to exist
    static waitForElement(selector, timeout = 5000) {
        return new Promise((resolve, reject) => {
            const element = document.querySelector(selector);
            if (element) {
                resolve(element);
                return;
            }
            
            const observer = new MutationObserver((mutations, obs) => {
                const element = document.querySelector(selector);
                if (element) {
                    obs.disconnect();
                    resolve(element);
                }
            });
            
            observer.observe(document.body, {
                childList: true,
                subtree: true
            });
            
            setTimeout(() => {
                observer.disconnect();
                reject(new Error(`Element ${selector} not found within ${timeout}ms`));
            }, timeout);
        });
    }
    
    // Create element with attributes
    static createElement(tag, attributes = {}, content = '') {
        const element = document.createElement(tag);
        
        Object.keys(attributes).forEach(key => {
            if (key === 'className') {
                element.className = attributes[key];
            } else {
                element.setAttribute(key, attributes[key]);
            }
        });
        
        if (content) {
            element.innerHTML = content;
        }
        
        return element;
    }
    
    // Add event listener with cleanup
    static addEventListener(element, event, handler, options = {}) {
        element.addEventListener(event, handler, options);
        
        // Return cleanup function
        return () => {
            element.removeEventListener(event, handler, options);
        };
    }
    
    // Debounce function
    static debounce(func, wait, immediate = false) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                timeout = null;
                if (!immediate) func.apply(this, args);
            };
            const callNow = immediate && !timeout;
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
            if (callNow) func.apply(this, args);
        };
    }
    
    // Throttle function
    static throttle(func, limit) {
        let inThrottle;
        return function (...args) {
            if (!inThrottle) {
                func.apply(this, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    }
}

// API utilities
export class APIUtils {
    // Make API request with retry logic
    static async request(url, options = {}, retries = 3) {
        const defaultOptions = {
            headers: {
                'Content-Type': 'application/json'
            }
        };
        
        const requestOptions = { ...defaultOptions, ...options };
        
        for (let i = 0; i < retries; i++) {
            try {
                const response = await fetch(url, requestOptions);
                
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }
                
                return await response.json();
            } catch (error) {
                logger.error(`API request failed (attempt ${i + 1}/${retries})`, LOG_CATEGORIES.SYSTEM, {
                    url,
                    error: error.message
                });
                
                if (i === retries - 1) {
                    throw error;
                }
                
                // Wait before retry (exponential backoff)
                await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 1000));
            }
        }
    }
}

// Performance utilities
export class PerformanceUtils {
    // Measure function execution time
    static async measure(name, fn) {
        const start = performance.now();
        try {
            const result = await fn();
            const duration = performance.now() - start;
            logger.logPerformance(name, duration, { success: true });
            return result;
        } catch (error) {
            const duration = performance.now() - start;
            logger.logPerformance(name, duration, { success: false });
            throw error;
        }
    }
    
    // Monitor page load performance
    static monitorPageLoad() {
        window.addEventListener('load', () => {
            setTimeout(() => {
                const navigation = performance.getEntriesByType('navigation')[0];
                if (navigation) {
                    logger.logPerformance('page_load', navigation.loadEventEnd - navigation.fetchStart, {
                        domContentLoaded: navigation.domContentLoadedEventEnd - navigation.fetchStart,
                        firstContentfulPaint: this.getFirstContentfulPaint()
                    });
                }
            }, 0);
        });
    }
    
    // Get First Contentful Paint
    static getFirstContentfulPaint() {
        const paintEntries = performance.getEntriesByType('paint');
        const fcp = paintEntries.find(entry => entry.name === 'first-contentful-paint');
        return fcp ? fcp.startTime : null;
    }
}

// Initialize performance monitoring
PerformanceUtils.monitorPageLoad();

// Export all utilities
export {
    FormValidator,
    DateTimeUtils,
    StorageUtils,
    DOMUtils,
    APIUtils,
    PerformanceUtils
};