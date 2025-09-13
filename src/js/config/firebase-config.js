// Firebase Configuration
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js';
import { getAuth, connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js';
import { getFirestore, connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js';
import { getFunctions, connectFunctionsEmulator } from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-functions.js';

// Firebase configuration object
const firebaseConfig = {
    apiKey: "AIzaSyA1JUmxpFDhqh67Ru1Zx_LjNd7vbMBLnro",
    authDomain: "student-teacher-appointm-b5d93.firebaseapp.com",
    projectId: "student-teacher-appointm-b5d93",
    storageBucket: "student-teacher-appointm-b5d93.firebasestorage.app",
    messagingSenderId: "780962979989",
    appId: "1:780962979989:web:403df70ed79f9c05c1bb9c"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
const auth = getAuth(app);
const db = getFirestore(app);
const functions = getFunctions(app);

// Development environment detection
const isDevelopment = window.location.hostname === 'localhost' || 
                     window.location.hostname === '127.0.0.1' ||
                     window.location.hostname === '';

// Connect to emulators in development
if (isDevelopment) {
    try {
        connectAuthEmulator(auth, "http://localhost:9099");
        connectFirestoreEmulator(db, 'localhost', 8080);
        connectFunctionsEmulator(functions, "localhost", 5001);
        console.log('🔥 Connected to Firebase emulators');
    } catch (error) {
        console.warn('⚠️ Could not connect to emulators:', error.message);
    }
}

// Firestore collections
const COLLECTIONS = {
    USERS: 'users',
    TEACHERS: 'teachers',
    STUDENTS: 'students',
    APPOINTMENTS: 'appointments',
    MESSAGES: 'messages',
    ADMIN: 'admin',
    LOGS: 'logs'
};

// User roles
const USER_ROLES = {
    ADMIN: 'admin',
    TEACHER: 'teacher',
    STUDENT: 'student'
};

// Application status types
const STATUS_TYPES = {
    PENDING: 'pending',
    APPROVED: 'approved',
    REJECTED: 'rejected',
    CANCELLED: 'cancelled',
    COMPLETED: 'completed'
};

// Firebase error messages mapping
const ERROR_MESSAGES = {
    'auth/user-not-found': 'No user found with this email address.',
    'auth/wrong-password': 'Incorrect password. Please try again.',
    'auth/email-already-in-use': 'An account with this email already exists.',
    'auth/weak-password': 'Password should be at least 6 characters long.',
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/user-disabled': 'This account has been disabled.',
    'auth/too-many-requests': 'Too many failed attempts. Please try again later.',
    'permission-denied': 'You do not have permission to perform this action.',
    'unauthenticated': 'Please log in to continue.'
};

// Firebase initialization status
let isInitialized = false;

// Initialize Firebase with error handling
const initializeFirebase = async () => {
    try {
        // Wait for auth to be ready
        await new Promise((resolve) => {
            const unsubscribe = auth.onAuthStateChanged(() => {
                unsubscribe();
                resolve();
            });
        });
        
        isInitialized = true;
        console.log('🔥 Firebase initialized successfully');
        return true;
    } catch (error) {
        console.error('❌ Firebase initialization failed:', error);
        return false;
    }
};

// Get user-friendly error message
const getErrorMessage = (errorCode) => {
    return ERROR_MESSAGES[errorCode] || 'An unexpected error occurred. Please try again.';
};

// Check if Firebase is initialized
const checkInitialization = () => {
    if (!isInitialized) {
        throw new Error('Firebase not initialized. Please wait for initialization to complete.');
    }
};

// Export Firebase services and utilities
export {
    app,
    auth,
    db,
    functions,
    COLLECTIONS,
    USER_ROLES,
    STATUS_TYPES,
    ERROR_MESSAGES,
    initializeFirebase,
    getErrorMessage,
    checkInitialization,
    isDevelopment
};