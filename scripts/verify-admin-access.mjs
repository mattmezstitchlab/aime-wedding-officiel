import assert from 'node:assert/strict';
import { createMockWorld, callHandler } from './verify-server-security.mjs';
const world = createMockWorld();
const { requireAdmin } = await import('../api/_auth.js');
const handler = async (req, res) => {
  const admin = await requireAdmin(req, res);
  if (admin) res.status(200).json({ kind: admin.kind });
};
const test = async (token, code, label) => {
  const result = await callHandler(handler, 'GET', { token });
  assert.equal(result.statusCode, code, label);
  console.log('OK:', label);
};
try {
  await test(undefined, 401, 'No session');
  await test('invalid-token', 403, 'Invalid token');
  await test('tok-user-a', 403, 'Verified account without admin grant');
  const row = { user_id: world.users['tok-user-a'].id, email: world.users['tok-user-a'].email, role: 'admin' };
  world.tables.launch_admin_users.push(row);
  await test('tok-user-a', 200, 'Verified explicitly-granted administrator');
  await test('tok-user-b', 403, 'Other verified user');
  row.role = 'viewer';
  await test('tok-user-a', 403, 'Non-admin role');
  row.role = 'admin'; row.email = 'other@example.fr';
  await test('tok-user-a', 403, 'Email mismatch');
  row.email = world.users['tok-user-a'].email;
  world.users['tok-user-a'].email_confirmed_at = null;
  await test('tok-user-a', 403, 'Email unconfirmed');
  await test(process.env.ADMIN_API_TOKEN, 200, 'Existing technical fallback');
  world.users['tok-user-a'].email_confirmed_at = '2026-12-31T09:00:00Z';
  world.tables.launch_admin_users.splice(0, 1);
  await test('tok-user-a', 403, 'Revoked administrator');
  const otp = (await import('../api/auth-otp.js')).default;
  const response = await callHandler(otp, 'POST', { body: { email: 'alice@example.fr', mode: 'login' } });
  assert.equal(response.statusCode, 200);
  assert.equal(world.authLog.otpCalls.at(-1).body.create_user, false);
  console.log('OK: OTP login never creates a new user while registrations are locked');
} finally { world.restore(); }
