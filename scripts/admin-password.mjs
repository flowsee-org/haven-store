/** Generates an scrypt hash for ADMIN_PASSWORD_HASH. */
import { hashAdminPassword } from '../src/lib/auth/admin-credentials.ts';

const password = process.argv[2];
if (!password) {
  console.error('Usage: npm run admin:hash -- "your-new-password"');
  process.exit(1);
}
console.log(hashAdminPassword(password));
