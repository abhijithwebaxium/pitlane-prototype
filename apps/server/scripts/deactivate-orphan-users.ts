import { db } from '../src/db.js';
const result = await db.user.updateMany({ where: { username: { notIn: ['admin', 'shopowner'] }, status: 'ACTIVE' }, data: { status: 'SUSPENDED' } });
await db.refreshToken.updateMany({ where: { user: { username: { notIn: ['admin', 'shopowner'] } }, revokedAt: null }, data: { revokedAt: new Date() } });
console.log(`Suspended ${result.count} orphan test users and revoked their sessions.`);
await db.$disconnect();
