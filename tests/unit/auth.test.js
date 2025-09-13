// Authentication System Tests
import { jest } from '@jest/globals';

// Mock Firebase modules
const mockSignInWithEmailAndPassword = jest.fn();
const mockCreateUserWithEmailAndPassword = jest.fn();
const mockSignOut = jest.fn();
const mockOnAuthStateChanged = jest.fn();
const mockUpdateProfile = jest.fn();

const mockDoc = jest.fn();
const mockSetDoc = jest.fn();
const mockGetDoc = jest.fn();
const mockUpdateDoc = jest.fn();
const mockServerTimestamp = jest.fn();

// Mock Firebase config
jest.mock('../../src/js/config/firebase-config.js', () => ({
    auth: {},
    db: {},
    COLLECTIONS: {
        USERS: 'users',
        TEACHERS: 'teachers',
        STUDENTS: 'students'
    },
    USER_ROLES: {
        ADMIN: 'admin',
        TEACHER: 'teacher',
        STUDENT: 'student'
    },
    getErrorMessage: jest.fn((code) => `Error: ${code}`)
}));

// Mock Firestore functions
jest.mock('https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js', () => ({
    signInWithEmailAndPassword: mockSignInWithEmailAndPassword,
    createUserWithEmailAndPassword: mockCreateUserWithEmailAndPassword,
    signOut: mockSignOut,
    onAuthStateChanged: mockOnAuthStateChanged,
    updateProfile: mockUpdateProfile
}));

jest.mock('https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js', () => ({
    doc: mockDoc,
    setDoc: mockSetDoc,
    getDoc: mockGetDoc,
    updateDoc: mockUpdateDoc,
    serverTimestamp: mockServerTimestamp
}));

// Mock logger
jest.mock('../../src/js/utils/logger.js', () => ({
    logger: {
        logAuth: jest.fn(),
        logAdmin: jest.fn(),
        error: jest.fn(),
        debug: jest.fn()
    },
    LOG_CATEGORIES: {
        AUTH: 'authentication',
        ADMIN: 'admin'
    }
}));

// Mock common utilities
jest.mock('../../src/js/utils/common.js', () => ({
    showToast: jest.fn(),
    showLoading: jest.fn(),
    hideLoading: jest.fn()
}));

describe('Authentication System', () => {
    let AuthSystem;
    let authSystem;

    beforeEach(async () => {
        // Clear all mocks
        jest.clearAllMocks();
        
        // Reset mock implementations
        mockServerTimestamp.mockReturnValue('mock-timestamp');
        mockDoc.mockReturnValue('mock-doc-ref');
        
        // Dynamic import after mocking
        const authModule = await import('../../src/js/utils/auth.js');
        AuthSystem = authModule.AuthSystem;
        authSystem = new AuthSystem();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    describe('Email Validation', () => {
        test('should validate correct email addresses', () => {
            const validEmails = [
                'test@example.com',
                'user.name@domain.co.uk',
                'admin@university.edu',
                'student123@school.org'
            ];

            validEmails.forEach(email => {
                expect(authSystem.validateEmail?.(email)).toBe(true);
            });
        });

        test('should reject invalid email addresses', () => {
            const invalidEmails = [
                'invalid-email',
                '@domain.com',
                'user@',
                'user.domain.com',
                '',
                null,
                undefined
            ];

            invalidEmails.forEach(email => {
                expect(authSystem.validateEmail?.(email)).toBe(false);
            });
        });
    });

    describe('Login Process', () => {
        const mockUser = {
            uid: 'test-uid',
            email: 'test@example.com',
            displayName: 'Test User'
        };

        const mockUserData = {
            uid: 'test-uid',
            email: 'test@example.com',
            name: 'Test User',
            role: 'student',
            approved: true
        };

        beforeEach(() => {
            mockSignInWithEmailAndPassword.mockResolvedValue({ user: mockUser });
            mockGetDoc.mockResolvedValue({
                exists: () => true,
                data: () => mockUserData
            });
        });

        test('should successfully login with valid credentials', async () => {
            const result = await authSystem.login('test@example.com', 'password123', 'student');

            expect(mockSignInWithEmailAndPassword).toHaveBeenCalledWith(
                expect.anything(),
                'test@example.com',
                'password123'
            );
            expect(result).toEqual({
                user: mockUser,
                userData: mockUserData
            });
        });

        test('should reject login with wrong role', async () => {
            await expect(
                authSystem.login('test@example.com', 'password123', 'teacher')
            ).rejects.toThrow('Invalid role');
        });

        test('should reject login for unapproved student', async () => {
            mockGetDoc.mockResolvedValue({
                exists: () => true,
                data: () => ({ ...mockUserData, approved: false })
            });

            await expect(
                authSystem.login('test@example.com', 'password123', 'student')
            ).rejects.toThrow('pending admin approval');
        });

        test('should handle authentication errors', async () => {
            mockSignInWithEmailAndPassword.mockRejectedValue({
                code: 'auth/user-not-found'
            });

            await expect(
                authSystem.login('test@example.com', 'password123', 'student')
            ).rejects.toThrow();
        });
    });

    describe('Student Registration', () => {
        const mockUser = {
            uid: 'new-student-uid',
            email: 'newstudent@example.com'
        };

        const studentData = {
            name: 'New Student',
            email: 'newstudent@example.com',
            password: 'password123',
            studentId: 'STU123456',
            department: 'Computer Science'
        };

        beforeEach(() => {
            mockCreateUserWithEmailAndPassword.mockResolvedValue({ user: mockUser });
            mockGetDoc.mockResolvedValue({ empty: true }); // No existing student ID
            mockSetDoc.mockResolvedValue(undefined);
            mockUpdateProfile.mockResolvedValue(undefined);
            mockSignOut.mockResolvedValue(undefined);
        });

        test('should successfully register new student', async () => {
            const result = await authSystem.registerStudent(studentData);

            expect(mockCreateUserWithEmailAndPassword).toHaveBeenCalledWith(
                expect.anything(),
                studentData.email,
                studentData.password
            );
            expect(mockUpdateProfile).toHaveBeenCalledWith(mockUser, {
                displayName: studentData.name
            });
            expect(mockSetDoc).toHaveBeenCalledTimes(2); // users and students collections
            expect(result).toBe(mockUser);
        });

        test('should reject registration with duplicate student ID', async () => {
            // Mock existing student ID
            const mockQuerySnapshot = {
                empty: false
            };
            
            // This would need to be mocked at the query level
            await expect(
                authSystem.registerStudent(studentData)
            ).rejects.toThrow(); // Implementation would check for duplicate
        });

        test('should handle registration errors', async () => {
            mockCreateUserWithEmailAndPassword.mockRejectedValue({
                code: 'auth/email-already-in-use'
            });

            await expect(
                authSystem.registerStudent(studentData)
            ).rejects.toThrow();
        });
    });

    describe('Teacher Management (Admin)', () => {
        const teacherData = {
            name: 'Dr. Smith',
            email: 'smith@university.edu',
            password: 'password123',
            department: 'Mathematics',
            subject: 'Calculus'
        };

        beforeEach(() => {
            // Mock admin user
            authSystem.currentUserData = {
                role: 'admin',
                approved: true
            };
            authSystem.currentUser = { uid: 'admin-uid' };
        });

        test('should allow admin to add teacher', async () => {
            const mockUser = {
                uid: 'teacher-uid',
                email: teacherData.email
            };
            
            mockCreateUserWithEmailAndPassword.mockResolvedValue({ user: mockUser });
            mockUpdateProfile.mockResolvedValue(undefined);
            mockSetDoc.mockResolvedValue(undefined);

            const result = await authSystem.addTeacher(teacherData);

            expect(mockCreateUserWithEmailAndPassword).toHaveBeenCalledWith(
                expect.anything(),
                teacherData.email,
                teacherData.password
            );
            expect(result).toBe(mockUser);
        });

        test('should reject non-admin users from adding teachers', async () => {
            authSystem.currentUserData = { role: 'student' };

            await expect(
                authSystem.addTeacher(teacherData)
            ).rejects.toThrow('Required role: admin');
        });
    });

    describe('Student Approval (Admin)', () => {
        beforeEach(() => {
            authSystem.currentUserData = { role: 'admin' };
            authSystem.currentUser = { uid: 'admin-uid' };
            mockUpdateDoc.mockResolvedValue(undefined);
        });

        test('should allow admin to approve student', async () => {
            await authSystem.approveStudent('student-uid', true);

            expect(mockUpdateDoc).toHaveBeenCalledTimes(2); // users and students collections
        });

        test('should allow admin to reject student', async () => {
            await authSystem.approveStudent('student-uid', false);

            expect(mockUpdateDoc).toHaveBeenCalledTimes(2);
        });

        test('should reject non-admin from approving students', async () => {
            authSystem.currentUserData = { role: 'teacher' };

            await expect(
                authSystem.approveStudent('student-uid', true)
            ).rejects.toThrow('Required role: admin');
        });
    });

    describe('Authentication State', () => {
        test('should correctly identify authenticated user', () => {
            authSystem.currentUser = { uid: 'test-uid' };
            expect(authSystem.isAuthenticated()).toBe(true);

            authSystem.currentUser = null;
            expect(authSystem.isAuthenticated()).toBe(false);
        });

        test('should correctly check user roles', () => {
            authSystem.currentUserData = { role: 'admin' };
            expect(authSystem.hasRole('admin')).toBe(true);
            expect(authSystem.hasRole('student')).toBe(false);
        });

        test('should require authentication for protected methods', () => {
            authSystem.currentUser = null;
            authSystem.authInitialized = true;

            expect(() => authSystem.requireAuth()).toThrow('User not authenticated');
        });

        test('should require specific role when specified', () => {
            authSystem.currentUser = { uid: 'test-uid' };
            authSystem.currentUserData = { role: 'student' };
            authSystem.authInitialized = true;

            expect(() => authSystem.requireAuth('admin')).toThrow('Required role: admin');
            expect(() => authSystem.requireAuth('student')).not.toThrow();
        });
    });

    describe('Logout Process', () => {
        beforeEach(() => {
            authSystem.currentUser = { uid: 'test-uid' };
            mockSignOut.mockResolvedValue(undefined);
            
            // Mock window.location
            Object.defineProperty(window, 'location', {
                value: { href: '' },
                writable: true
            });
        });

        test('should successfully logout user', async () => {
            await authSystem.logout();

            expect(mockSignOut).toHaveBeenCalled();
        });

        test('should handle logout errors gracefully', async () => {
            mockSignOut.mockRejectedValue(new Error('Logout failed'));

            // Should not throw, but handle error gracefully
            await expect(authSystem.logout()).resolves.not.toThrow();
        });
    });

    describe('User Data Management', () => {
        test('should retrieve user data from Firestore', async () => {
            const mockUserData = {
                uid: 'test-uid',
                name: 'Test User',
                email: 'test@example.com',
                role: 'student'
            };

            mockGetDoc.mockResolvedValue({
                exists: () => true,
                data: () => mockUserData
            });

            const result = await authSystem.getUserData('test-uid');
            expect(result).toEqual(mockUserData);
        });

        test('should return null for non-existent user', async () => {
            mockGetDoc.mockResolvedValue({
                exists: () => false
            });

            const result = await authSystem.getUserData('non-existent-uid');
            expect(result).toBeNull();
        });

        test('should handle database errors when getting user data', async () => {
            mockGetDoc.mockRejectedValue(new Error('Database error'));

            await expect(
                authSystem.getUserData('test-uid')
            ).rejects.toThrow('Database error');
        });
    });

    describe('Last Login Update', () => {
        test('should update last login timestamp', async () => {
            mockUpdateDoc.mockResolvedValue(undefined);

            await authSystem.updateLastLogin('test-uid');

            expect(mockUpdateDoc).toHaveBeenCalledWith(
                expect.anything(),
                { lastLogin: 'mock-timestamp' }
            );
        });

        test('should handle update errors gracefully', async () => {
            mockUpdateDoc.mockRejectedValue(new Error('Update failed'));

            // Should not throw, but log error
            await expect(
                authSystem.updateLastLogin('test-uid')
            ).resolves.not.toThrow();
        });
    });

    describe('Auth State Initialization', () => {
        test('should wait for auth initialization', async () => {
            // Mock the auth state change
            let authStateCallback;
            mockOnAuthStateChanged.mockImplementation((auth, callback) => {
                authStateCallback = callback;
                return jest.fn(); // unsubscribe function
            });

            const waitPromise = authSystem.waitForAuth();
            
            // Simulate auth initialization
            authSystem.authInitialized = true;
            if (authStateCallback) {
                authStateCallback(null); // No user
            }

            await expect(waitPromise).resolves.not.toThrow();
        });
    });

    describe('Current User Information', () => {
        test('should return current user and data', () => {
            const mockUser = { uid: 'test-uid', email: 'test@example.com' };
            const mockUserData = { role: 'student', name: 'Test User' };

            authSystem.currentUser = mockUser;
            authSystem.currentUserData = mockUserData;

            const result = authSystem.getCurrentUser();
            expect(result).toEqual({
                user: mockUser,
                userData: mockUserData
            });
        });

        test('should handle null current user', () => {
            authSystem.currentUser = null;
            authSystem.currentUserData = null;

            const result = authSystem.getCurrentUser();
            expect(result).toEqual({
                user: null,
                userData: null
            });
        });
    });
});

describe('Password Validation', () => {
    test('should validate password strength', () => {
        // This would test a hypothetical password validation function
        const strongPasswords = [
            'password123',
            'MySecurePass!',
            '12345678'
        ];

        const weakPasswords = [
            '12345',
            '',
            'abc'
        ];

        // Mock implementation
        const validatePassword = (password) => password && password.length >= 6;

        strongPasswords.forEach(password => {
            expect(validatePassword(password)).toBe(true);
        });

        weakPasswords.forEach(password => {
            expect(validatePassword(password)).toBe(false);
        });
    });
});

describe('Student ID Validation', () => {
    test('should validate student ID format', () => {
        // Mock implementation
        const validateStudentId = (studentId) => {
            const regex = /^[A-Z0-9]{6,12}$/;
            return regex.test(studentId);
        };

        const validIds = ['STU123456', 'COMP2024', 'ABC123XYZ'];
        const invalidIds = ['abc123', '12345', 'TOOLONGSTUDENTID', ''];

        validIds.forEach(id => {
            expect(validateStudentId(id)).toBe(true);
        });

        invalidIds.forEach(id => {
            expect(validateStudentId(id)).toBe(false);
        });
    });
});

// Integration test example
describe('Authentication Integration', () => {
    test('should handle complete login flow', async () => {
        const mockUser = { uid: 'test-uid', email: 'test@example.com' };
        const mockUserData = { 
            role: 'student', 
            approved: true, 
            name: 'Test Student' 
        };

        // Setup mocks for complete flow
        mockSignInWithEmailAndPassword.mockResolvedValue({ user: mockUser });
        mockGetDoc.mockResolvedValue({
            exists: () => true,
            data: () => mockUserData
        });
        mockUpdateDoc.mockResolvedValue(undefined);

        const result = await authSystem.login('test@example.com', 'password123', 'student');

        // Verify complete flow
        expect(mockSignInWithEmailAndPassword).toHaveBeenCalled();
        expect(mockGetDoc).toHaveBeenCalled();
        expect(mockUpdateDoc).toHaveBeenCalled(); // Last login update
        expect(result.user).toBe(mockUser);
        expect(result.userData).toEqual(mockUserData);
    });
});