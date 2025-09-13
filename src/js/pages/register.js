// Standalone student registration handler
import { authSystem } from '../utils/auth.js';
import { showToast, FormValidator } from '../utils/common.js';

async function handleRegister(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const validator = new FormValidator(form);
  validator.clearErrors();

  const data = Object.fromEntries(new FormData(form).entries());
  if (!validator.validateEmail(data.email)) {
    validator.addError('email', 'Please enter a valid email');
  }
  if (!validator.validatePassword(data.password)) {
    validator.addError('password', 'Password must be at least 6 characters');
  }
  if (!data.name) {
    validator.addError('name', 'Name is required');
  }
  if (!data.studentId) {
    validator.addError('studentId', 'Student ID is required');
  }
  if (!data.department) {
    validator.addError('department', 'Department is required');
  }
  if (!validator.isValid()) {
    validator.showErrors();
    return;
  }

  try {
    await authSystem.registerStudent({
      name: data.name,
      email: data.email,
      password: data.password,
      studentId: data.studentId.toUpperCase(),
      department: data.department
    });
    showToast('Registration successful. Wait for admin approval.', 'success');
    setTimeout(() => {
      window.location.href = '/src/pages/login.html?role=student';
    }, 1200);
  } catch (err) {
    showToast(err?.message || 'Registration failed', 'error');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('registerForm');
  if (form) form.addEventListener('submit', handleRegister);
});



