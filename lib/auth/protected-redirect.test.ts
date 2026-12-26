import assert from 'node:assert/strict';
import { getProtectedRedirect, shouldResetLoggingOut } from './protected-redirect';
import { LOGOUT_REDIRECT } from './logout-redirect';

assert.equal(LOGOUT_REDIRECT, '/');
// anonymous -> /login (S3)
assert.equal(getProtectedRedirect({ isLoading: false, isLoggingOut: false, userRole: null, requiredRole: 'patient' }), '/login');
// wrong role -> /login
assert.equal(getProtectedRedirect({ isLoading: false, isLoggingOut: false, userRole: 'patient', requiredRole: 'professional' }), '/login');
// correct role -> none
assert.equal(getProtectedRedirect({ isLoading: false, isLoggingOut: false, userRole: 'professional', requiredRole: 'professional' }), null);
// loading -> none
assert.equal(getProtectedRedirect({ isLoading: true, isLoggingOut: false, userRole: null, requiredRole: 'patient' }), null);
// logging out -> none (S2)
assert.equal(getProtectedRedirect({ isLoading: false, isLoggingOut: true, userRole: null, requiredRole: 'patient' }), null);
console.log('protected-redirect: ok');

// Flag reset (S2 follow-up)
assert.equal(shouldResetLoggingOut('/dashboard'), false);
assert.equal(shouldResetLoggingOut('/dashboard/patients'), false);
assert.equal(shouldResetLoggingOut('/patient'), false);
assert.equal(shouldResetLoggingOut('/patient/book'), false);
assert.equal(shouldResetLoggingOut('/'), true);
assert.equal(shouldResetLoggingOut('/login'), true);
assert.equal(shouldResetLoggingOut('/dashboardx'), true);
assert.equal(shouldResetLoggingOut('/patients-info'), true);
// Scenario: logout from /dashboard (flag stays), land on '/', flag resets, then anonymous /dashboard -> /login
let flag = true;
assert.equal(getProtectedRedirect({ isLoading: false, isLoggingOut: flag, userRole: null, requiredRole: 'professional' }), null);
if (shouldResetLoggingOut('/')) flag = false;
assert.equal(getProtectedRedirect({ isLoading: false, isLoggingOut: flag, userRole: null, requiredRole: 'professional' }), '/login');
console.log('reset: ok');
