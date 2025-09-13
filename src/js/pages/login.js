// Standalone login page handler
import { authSystem, USER_ROLES } from '../utils/auth.js';
import { showToast, FormValidator } from '../utils/common.js';

function getRoleFromQuery() {
  const params = new URLSearchParams(window.location.search);
  const role = params.get('role');
  if (role && Object.values(USER_ROLES).includes(role)) return role;
  return USER_ROLES.STUDENT;
}

function setRole(role) {
  const roleInput = document.getElementById('userRole');
  if (roleInput) roleInput.value = role;
  const header = document.querySelector('header h1');
  if (header) header.textContent = `${role.charAt(0).toUpperCase() + role.slice(1)} Login`;
}

async function handleLogin(e) {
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
  if (!validator.isValid()) {
    validator.showErrors();
    return;
  }

  try {
    await authSystem.login(data.email, data.password, data.userRole);
  } catch (err) {
    showToast(err?.message || 'Login failed', 'error');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const role = getRoleFromQuery();
  setRole(role);
  const form = document.getElementById('loginForm');
  if (form) form.addEventListener('submit', handleLogin);
});


