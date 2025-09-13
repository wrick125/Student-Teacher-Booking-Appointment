// Authentication System
import { auth, db, COLLECTIONS, USER_ROLES, STATUS_TYPES, getErrorMessage } from '../config/firebase-config.js';
import { logger, LOG_CATEGORIES } from './logger.js';
import { showToast, showLoading, hideLoading } from './common.js';

import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    updateProfile
} from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js';

import {
    doc,
    setDoc,
    getDoc,
    updateDoc,
    query,
    where,
    getDocs,
    collection,
    serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js';

class AuthSystem {
    constructor() {
        this.currentUser = null;
        this.currentUserData = null;
        this.authInitialized = false;
        this.initializeAuth();
    }

    // Initialize authentication state listener
    initializeAuth() {
        onAuthStateChanged(auth, async (user) => {
            this.authInitialized = true;
            
            if (user) {
                try {
                    // Get user data from Firestore
                    const userData = await this.getUserData(user.uid);
                    this.currentUser = user;
                    this.currentUserData = userData;
                    
                    logger.logAuth('state_changed', true, {
                        uid: user.uid,
                        email: user.email,
                        role: userData?.role
                    });

                    // Store role in localStorage for quick access
                    if (userData?.role) {
                        localStorage.setItem('userRole', userData.role);
                        localStorage.setItem('userApproved', userData.approved?.toString() || 'false');
                    }

                    this.handleAuthenticatedUser(userData);
                } catch (error) {
                    logger.error('Error getting user data after auth state change', LOG_CATEGORIES.AUTH, {}, error);
                    this.handleAuthError(error);
                }
            } else {
                this.currentUser = null;
                this.currentUserData = null;
                localStorage.removeItem('userRole');
                localStorage.removeItem('userApproved');
                
                logger.logAuth('state_changed', false);
                this.handleUnauthenticatedUser();
            }
        });
    }

    // Handle authenticated user
    handleAuthenticatedUser(userData) {
        // Check if user is approved (for students)
        if (userData.role === USER_ROLES.STUDENT && !userData.approved) {
            this.showPendingApprovalMessage();
            return;
        }

        // Redirect to appropriate dashboard
        this.redirectToDashboard(userData.role);
    }

    // Handle unauthenticated user
    handleUnauthenticatedUser() {
        // Only redirect if not on login page
        if (!window.location.pathname.includes('index.html') && 
            window.location.pathname !== '/') {
            window.location.href = '/index.html';
        }
    }

    // Show pending approval message
    showPendingApprovalMessage() {
        showToast('Your account is pending approval. Please wait for admin approval.', 'warning');
        setTimeout(() => {
            this.logout();
        }, 3000);
    }

    // Redirect to dashboard based on role (works in nested folders and hosting subpaths)
    redirectToDashboard(role) {
        const path = window.location.pathname;
        const srcIdx = path.indexOf('/src/');
        const root = srcIdx !== -1 ? path.slice(0, srcIdx) : path.replace(/\/[^/]*$/, '');
        const base = root.endsWith('/') ? root.slice(0, -1) : root;
        const dashboards = {
            [USER_ROLES.ADMIN]: `${base}/src/pages/admin/admin-dashboard.html`,
            [USER_ROLES.TEACHER]: `${base}/src/pages/teacher/teacher-dashboard.html`,
            [USER_ROLES.STUDENT]: `${base}/src/pages/student/student-dashboard.html`
        };
        const targetUrl = dashboards[role];
        if (targetUrl && !path.endsWith(targetUrl.split('/').pop())) {
            window.location.href = targetUrl;
        }
    }

    // Login user
    async login(email, password, role) {
        showLoading();
        logger.debug('Login attempt', LOG_CATEGORIES.AUTH, { email, role });

        try {
            // Sign in with Firebase Auth
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            // Get user data from Firestore
            const userData = await this.getUserData(user.uid);

            if (!userData) {
                throw new Error('User data not found. Please contact administrator.');
            }

            // Verify role matches
            if (userData.role !== role) {
                await signOut(auth);
                throw new Error(`Invalid role. This account is registered as ${userData.role}.`);
            }

            // Check if student is approved
            if (role === USER_ROLES.STUDENT && !userData.approved) {
                await signOut(auth);
                throw new Error('Your account is pending admin approval.');
            }

            // Update last login
            await this.updateLastLogin(user.uid);

            logger.logAuth('login', true, { 
                uid: user.uid, 
                email: user.email, 
                role: userData.role 
            });

            showToast('Login successful!', 'success');
            
            // Small delay to show success message
            setTimeout(() => {
                hideLoading();
                this.redirectToDashboard(role);
            }, 1000);

            return { user, userData };

        } catch (error) {
            hideLoading();
            const errorMessage = getErrorMessage(error.code) || error.message;
            logger.logAuth('login', false, { email, role, error: errorMessage });
            showToast(errorMessage, 'error');
            throw error;
        }
    }

    // Register student
    async registerStudent(userData) {
        showLoading();
        logger.debug('Student registration attempt', LOG_CATEGORIES.AUTH, { 
            email: userData.email,
            studentId: userData.studentId,
            department: userData.department
        });

        try {
            // Check if student ID already exists
            const studentIdQuery = query(
                collection(db, COLLECTIONS.STUDENTS),
                where('studentId', '==', userData.studentId)
            );
            const studentIdSnapshot = await getDocs(studentIdQuery);

            if (!studentIdSnapshot.empty) {
                throw new Error('Student ID already exists.');
            }

            // Create Firebase Auth user
            const userCredential = await createUserWithEmailAndPassword(
                auth, 
                userData.email, 
                userData.password
            );
            const user = userCredential.user;

            // Update display name
            await updateProfile(user, {
                displayName: userData.name
            });

            // Create user document in Firestore
            const userDoc = {
                uid: user.uid,
                email: userData.email,
                name: userData.name,
                role: USER_ROLES.STUDENT,
                approved: false,
                createdAt: serverTimestamp(),
                lastLogin: null,
                profile: {
                    studentId: userData.studentId,
                    department: userData.department,
                    contactNumber: userData.contactNumber || '',
                    address: userData.address || ''
                }
            };

            // Save to both users and students collections
            await Promise.all([
                setDoc(doc(db, COLLECTIONS.USERS, user.uid), userDoc),
                setDoc(doc(db, COLLECTIONS.STUDENTS, user.uid), userDoc)
            ]);

            logger.logAuth('register', true, { 
                uid: user.uid, 
                email: user.email,
                studentId: userData.studentId,
                department: userData.department
            });

            // Sign out user (they need admin approval first)
            await signOut(auth);

            hideLoading();
            showToast('Registration successful! Please wait for admin approval.', 'success');

            return user;

        } catch (error) {
            hideLoading();
            const errorMessage = getErrorMessage(error.code) || error.message;
            logger.logAuth('register', false, { 
                email: userData.email, 
                error: errorMessage 
            });
            showToast(errorMessage, 'error');
            throw error;
        }
    }

    // Add teacher (admin only)
    async addTeacher(teacherData) {
        try {
            this.requireAuth(USER_ROLES.ADMIN);
            
            showLoading();
            logger.debug('Adding teacher', LOG_CATEGORIES.ADMIN, { 
                email: teacherData.email,
                department: teacherData.department
            });

            // Create Firebase Auth user
            const userCredential = await createUserWithEmailAndPassword(
                auth, 
                teacherData.email, 
                teacherData.password
            );
            const user = userCredential.user;

            // Update display name
            await updateProfile(user, {
                displayName: teacherData.name
            });

            // Create user document
            const userDoc = {
                uid: user.uid,
                email: teacherData.email,
                name: teacherData.name,
                role: USER_ROLES.TEACHER,
                approved: true,
                createdAt: serverTimestamp(),
                lastLogin: null,
                profile: {
                    department: teacherData.department,
                    subject: teacherData.subject,
                    qualification: teacherData.qualification || '',
                    contactNumber: teacherData.contactNumber || '',
                    officeHours: teacherData.officeHours || '',
                    bio: teacherData.bio || ''
                }
            };

            // Save to both users and teachers collections
            await Promise.all([
                setDoc(doc(db, COLLECTIONS.USERS, user.uid), userDoc),
                setDoc(doc(db, COLLECTIONS.TEACHERS, user.uid), userDoc)
            ]);

            logger.logAdmin('add_teacher', user.uid, {
                teacherEmail: teacherData.email,
                department: teacherData.department
            });

            hideLoading();
            showToast('Teacher added successfully!', 'success');

            return user;

        } catch (error) {
            hideLoading();
            const errorMessage = getErrorMessage(error.code) || error.message;
            logger.error('Error adding teacher', LOG_CATEGORIES.ADMIN, {}, error);
            showToast(errorMessage, 'error');
            throw error;
        }
    }

    // Approve student (admin only)
    async approveStudent(studentId, approved = true) {
        try {
            this.requireAuth(USER_ROLES.ADMIN);
            
            // Update approval status
            await Promise.all([
                updateDoc(doc(db, COLLECTIONS.USERS, studentId), { 
                    approved,
                    approvedAt: serverTimestamp()
                }),
                updateDoc(doc(db, COLLECTIONS.STUDENTS, studentId), { 
                    approved,
                    approvedAt: serverTimestamp()
                })
            ]);

            logger.logAdmin('student_approval', studentId, { approved });
            
            const action = approved ? 'approved' : 'rejected';
            showToast(`Student ${action} successfully!`, 'success');

        } catch (error) {
            logger.error('Error updating student approval', LOG_CATEGORIES.ADMIN, {}, error);
            showToast('Error updating student status.', 'error');
            throw error;
        }
    }

    // Get user data from Firestore
    async getUserData(uid) {
        try {
            const userDoc = await getDoc(doc(db, COLLECTIONS.USERS, uid));
            return userDoc.exists() ? userDoc.data() : null;
        } catch (error) {
            logger.error('Error getting user data', LOG_CATEGORIES.AUTH, { uid }, error);
            throw error;
        }
    }

    // Update last login timestamp
    async updateLastLogin(uid) {
        try {
            await updateDoc(doc(db, COLLECTIONS.USERS, uid), {
                lastLogin: serverTimestamp()
            });
        } catch (error) {
            logger.error('Error updating last login', LOG_CATEGORIES.AUTH, { uid }, error);
        }
    }

    // Logout user
    async logout() {
        try {
            const uid = this.currentUser?.uid;
            await signOut(auth);
            
            logger.logAuth('logout', true, { uid });
            showToast('Logged out successfully!', 'success');
            
            // Redirect to login page
            setTimeout(() => {
                window.location.href = '/index.html';
            }, 1000);

        } catch (error) {
            logger.error('Error during logout', LOG_CATEGORIES.AUTH, {}, error);
            showToast('Error logging out.', 'error');
        }
    }

    // Check if user is authenticated
    isAuthenticated() {
        return !!this.currentUser;
    }

    // Check if user has specific role
    hasRole(role) {
        return this.currentUserData?.role === role;
    }

    // Require authentication
    requireAuth(requiredRole = null) {
        if (!this.authInitialized) {
            throw new Error('Authentication not initialized');
        }

        if (!this.isAuthenticated()) {
            throw new Error('User not authenticated');
        }

        if (requiredRole && !this.hasRole(requiredRole)) {
            throw new Error(`Required role: ${requiredRole}`);
        }

        return true;
    }

    // Get current user info
    getCurrentUser() {
        return {
            user: this.currentUser,
            userData: this.currentUserData
        };
    }

    // Wait for auth initialization
    async waitForAuth() {
        return new Promise((resolve) => {
            if (this.authInitialized) {
                resolve();
                return;
            }

            const unsubscribe = onAuthStateChanged(auth, () => {
                if (this.authInitialized) {
                    unsubscribe();
                    resolve();
                }
            });
        });
    }
}

// Create global auth instance
const authSystem = new AuthSystem();

// Export auth system
export {
    authSystem,
    USER_ROLES
};

export default authSystem;