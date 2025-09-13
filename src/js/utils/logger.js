// Comprehensive Logging System
import { db, COLLECTIONS, auth } from '../config/firebase-config.js';
import { addDoc, collection, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js';

// Log levels
const LOG_LEVELS = {
    ERROR: 'error',
    WARN: 'warn',
    INFO: 'info',
    DEBUG: 'debug'
};

// Log categories
const LOG_CATEGORIES = {
    AUTH: 'authentication',
    BOOKING: 'booking',
    ADMIN: 'admin',
    TEACHER: 'teacher',
    STUDENT: 'student',
    SYSTEM: 'system',
    PERFORMANCE: 'performance',
    ERROR: 'error'
};

class Logger {
    constructor() {
        this.isDevelopment = window.location.hostname === 'localhost' || 
                           window.location.hostname === '127.0.0.1';
        this.sessionId = this.generateSessionId();
        this.logQueue = [];
        this.maxQueueSize = 100;
        this.flushInterval = 30000; // 30 seconds
        
        // Start periodic flush
        this.startPeriodicFlush();
        
        // Flush logs before page unload
        window.addEventListener('beforeunload', () => {
            this.flushLogs(true);
        });

        // Log session start
        this.info('Session started', LOG_CATEGORIES.SYSTEM, {
            sessionId: this.sessionId,
            userAgent: navigator.userAgent,
            timestamp: new Date().toISOString(),
            url: window.location.href
        });
    }

    // Generate unique session ID
    generateSessionId() {
        return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    // Get current user context
    getCurrentUser() {
        const user = auth.currentUser;
        return user ? {
            uid: user.uid,
            email: user.email,
            role: localStorage.getItem('userRole') || 'unknown'
        } : { uid: 'anonymous', email: 'anonymous', role: 'anonymous' };
    }

    // Create log entry
    createLogEntry(level, message, category, data = {}) {
        const timestamp = new Date().toISOString();
        const user = this.getCurrentUser();

        return {
            timestamp,
            serverTimestamp: serverTimestamp(),
            level,
            message,
            category,
            sessionId: this.sessionId,
            user,
            data: {
                ...data,
                url: window.location.href,
                userAgent: navigator.userAgent
            }
        };
    }

    // Log error
    error(message, category = LOG_CATEGORIES.ERROR, data = {}, error = null) {
        const logEntry = this.createLogEntry(LOG_LEVELS.ERROR, message, category, {
            ...data,
            error: error ? {
                name: error.name,
                message: error.message,
                stack: error.stack
            } : null
        });

        this.addToQueue(logEntry);
        
        // Always log errors to console
        console.error(`[${category.toUpperCase()}] ${message}`, data, error);
        
        // Send critical errors immediately
        if (category === LOG_CATEGORIES.ERROR) {
            this.flushLogs();
        }
    }

    // Log warning
    warn(message, category = LOG_CATEGORIES.SYSTEM, data = {}) {
        const logEntry = this.createLogEntry(LOG_LEVELS.WARN, message, category, data);
        this.addToQueue(logEntry);
        
        if (this.isDevelopment) {
            console.warn(`[${category.toUpperCase()}] ${message}`, data);
        }
    }

    // Log info
    info(message, category = LOG_CATEGORIES.SYSTEM, data = {}) {
        const logEntry = this.createLogEntry(LOG_LEVELS.INFO, message, category, data);
        this.addToQueue(logEntry);
        
        if (this.isDevelopment) {
            console.info(`[${category.toUpperCase()}] ${message}`, data);
        }
    }

    // Log debug
    debug(message, category = LOG_CATEGORIES.SYSTEM, data = {}) {
        if (!this.isDevelopment) return;
        
        const logEntry = this.createLogEntry(LOG_LEVELS.DEBUG, message, category, data);
        this.addToQueue(logEntry);
        console.debug(`[${category.toUpperCase()}] ${message}`, data);
    }

    // Add log to queue
    addToQueue(logEntry) {
        this.logQueue.push(logEntry);
        
        // Flush if queue is full
        if (this.logQueue.length >= this.maxQueueSize) {
            this.flushLogs();
        }
    }

    // Start periodic flush
    startPeriodicFlush() {
        setInterval(() => {
            if (this.logQueue.length > 0) {
                this.flushLogs();
            }
        }, this.flushInterval);
    }

    // Flush logs to Firestore
    async flushLogs(isSync = false) {
        if (this.logQueue.length === 0) return;

        const logsToSend = [...this.logQueue];
        this.logQueue = [];

        try {
            // Send logs in batches
            const batchSize = 10;
            const batches = [];
            
            for (let i = 0; i < logsToSend.length; i += batchSize) {
                batches.push(logsToSend.slice(i, i + batchSize));
            }

            const promises = batches.map(batch => this.sendBatch(batch));
            
            if (isSync) {
                // For sync operations (page unload), use sendBeacon if available
                if (navigator.sendBeacon) {
                    const logData = JSON.stringify(logsToSend);
                    const blob = new Blob([logData], { type: 'application/json' });
                    navigator.sendBeacon('/api/logs', blob);
                } else {
                    await Promise.all(promises);
                }
            } else {
                await Promise.all(promises);
            }

            if (this.isDevelopment) {
                console.debug(`📝 Flushed ${logsToSend.length} logs to Firestore`);
            }
        } catch (error) {
            // If flush fails, add logs back to queue
            this.logQueue.unshift(...logsToSend);
            console.error('❌ Failed to flush logs:', error);
        }
    }

    // Send batch of logs to Firestore
    async sendBatch(logs) {
        const promises = logs.map(log => 
            addDoc(collection(db, COLLECTIONS.LOGS), log)
        );
        return Promise.all(promises);
    }

    // Log authentication events
    logAuth(action, success, data = {}) {
        const message = `Authentication ${action} ${success ? 'successful' : 'failed'}`;
        const level = success ? LOG_LEVELS.INFO : LOG_LEVELS.WARN;
        
        const logEntry = this.createLogEntry(level, message, LOG_CATEGORIES.AUTH, {
            action,
            success,
            ...data
        });
        
        this.addToQueue(logEntry);
    }

    // Log booking events
    logBooking(action, appointmentId, data = {}) {
        const message = `Appointment ${action}`;
        
        this.info(message, LOG_CATEGORIES.BOOKING, {
            action,
            appointmentId,
            ...data
        });
    }

    // Log admin actions
    logAdmin(action, targetUser = null, data = {}) {
        const message = `Admin action: ${action}`;
        
        this.info(message, LOG_CATEGORIES.ADMIN, {
            action,
            targetUser,
            ...data
        });
    }

    // Log performance metrics
    logPerformance(metric, value, data = {}) {
        this.info(`Performance metric: ${metric}`, LOG_CATEGORIES.PERFORMANCE, {
            metric,
            value,
            ...data
        });
    }

    // Log user activity
    logActivity(activity, data = {}) {
        const user = this.getCurrentUser();
        const category = user.role === 'teacher' ? LOG_CATEGORIES.TEACHER : 
                        user.role === 'student' ? LOG_CATEGORIES.STUDENT : 
                        LOG_CATEGORIES.SYSTEM;
        
        this.info(`User activity: ${activity}`, category, data);
    }

    // Performance timing wrapper
    async timeAsync(label, asyncFunction) {
        const startTime = performance.now();
        try {
            const result = await asyncFunction();
            const duration = performance.now() - startTime;
            this.logPerformance(label, duration, { unit: 'ms', success: true });
            return result;
        } catch (error) {
            const duration = performance.now() - startTime;
            this.logPerformance(label, duration, { unit: 'ms', success: false });
            this.error(`Performance timing error in ${label}`, LOG_CATEGORIES.PERFORMANCE, {}, error);
            throw error;
        }
    }

    // Track page views
    trackPageView(page) {
        this.logActivity('page_view', { 
            page,
            referrer: document.referrer,
            timestamp: new Date().toISOString()
        });
    }

    // Track user interactions
    trackInteraction(element, action, data = {}) {
        this.debug(`User interaction: ${action} on ${element}`, LOG_CATEGORIES.SYSTEM, {
            element,
            action,
            ...data
        });
    }
}

// Create global logger instance
const logger = new Logger();

// Export logger and utilities
export {
    logger,
    LOG_LEVELS,
    LOG_CATEGORIES
};

// Global error handler
window.addEventListener('error', (event) => {
    logger.error('Global error caught', LOG_CATEGORIES.ERROR, {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno
    }, event.error);
});

// Unhandled promise rejection handler
window.addEventListener('unhandledrejection', (event) => {
    logger.error('Unhandled promise rejection', LOG_CATEGORIES.ERROR, {
        reason: event.reason
    });
});

export default logger;