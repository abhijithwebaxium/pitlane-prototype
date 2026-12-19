/**
 * One-time demo seed: creates a platform admin and a test shop with a shop owner.
 * Run: cd apps/server && npx tsx seed-demo.ts
 */
import argon2 from 'argon2';
import { db } from './src/db.js';

async function main() {
  const adminExists = await db.user.findFirst({ where: { username: 'admin' } });
  if (!adminExists) {
    await db.user.create({
      data: {
        username: 'admin',
        displayName: 'Platform Admin',
        passwordHash: await argon2.hash('Admin#2024!'),
        status: 'ACTIVE',
      },
    });
    console.log('Created platform admin: admin / Admin#2024!');
  } else {
    console.log('Platform admin already exists');
  }

  let shop = await db.shop.findFirst({ where: { slug: 'demo-shop' } });
  if (!shop) {
    shop = await db.shop.create({
      data: { name: 'Demo Auto Works', slug: 'demo-shop', status: 'ACTIVE' },
    });
    console.log('Created shop: Demo Auto Works');
  }

  const ownerExists = await db.user.findFirst({ where: { username: 'shopowner' } });
  if (!ownerExists) {
    const owner = await db.user.create({
      data: {
        username: 'shopowner',
        displayName: 'Shop Owner',
        passwordHash: await argon2.hash('Owner#2024!'),
        status: 'ACTIVE',
      },
    });
    await db.shopMembership.create({
      data: { userId: owner.id, shopId: shop.id, role: 'SHOP_OWNER', status: 'ACTIVE' },
    });
    console.log('Created shop owner: shopowner / Owner#2024!');
  } else {
    console.log('Shop owner already exists');
  }

  await db.$disconnect();
  console.log('\nDone! You can now log in at http://localhost:3000/login');
  console.log('  Platform admin: admin / Admin#2024!  → goes to /platform');
  console.log('  Shop owner:     shopowner / Owner#2024!  → goes to /dashboard');
}

main().catch(err => { console.error(err); process.exit(1); });
