import { PrismaClient, RoleName, Transmission, FuelType, CarStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? 'superadmin@carsome.test';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? 'SuperAdmin123!';

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') + '-' + Math.random().toString(36).slice(2, 6);
}

async function main() {
  console.log('Seeding roles...');
  const roleNames = Object.values(RoleName);
  for (const name of roleNames) {
    await prisma.role.upsert({ where: { name }, update: {}, create: { name } });
  }
  const roles = Object.fromEntries((await prisma.role.findMany()).map((r) => [r.name, r.id]));

  const pwd = await bcrypt.hash(ADMIN_PASSWORD, 10);
  const demoPwd = await bcrypt.hash('Password123!', 10);

  console.log('Seeding users...');
  const superAdmin = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: {},
    create: { fullName: 'Super Admin', email: ADMIN_EMAIL, passwordHash: pwd, roleId: roles[RoleName.SUPER_ADMIN] },
  });

  const demoUsers: { email: string; name: string; role: RoleName }[] = [
    { email: 'admin@carsome.test', name: 'Admin User', role: RoleName.ADMIN },
    { email: 'inspector@carsome.test', name: 'Inspector User', role: RoleName.INSPECTOR },
    { email: 'sales@carsome.test', name: 'Sales User', role: RoleName.SALES },
    { email: 'dealer@carsome.test', name: 'Dealer User', role: RoleName.DEALER },
    { email: 'customer@carsome.test', name: 'Customer User', role: RoleName.CUSTOMER },
  ];
  const created: Record<string, string> = {};
  for (const u of demoUsers) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { fullName: u.name, email: u.email, passwordHash: demoPwd, roleId: roles[u.role] },
    });
    created[u.role] = user.id;
  }

  console.log('Seeding dealer profile...');
  const dealer = await prisma.dealer.upsert({
    where: { userId: created[RoleName.DEALER] },
    update: {},
    create: {
      userId: created[RoleName.DEALER],
      companyName: 'Prime Auto Gallery',
      city: 'Jakarta',
      province: 'DKI Jakarta',
      isVerified: true,
    },
  });

  console.log('Seeding cars...');
  const sampleCars = [
    { brand: 'Toyota', model: 'Avanza', variant: '1.5 G', year: 2021, price: 185000000, mileage: 32000, transmission: Transmission.AUTOMATIC, fuelType: FuelType.PETROL, color: 'Silver', city: 'Jakarta', province: 'DKI Jakarta' },
    { brand: 'Honda', model: 'Brio', variant: 'RS', year: 2022, price: 175000000, mileage: 18000, transmission: Transmission.CVT, fuelType: FuelType.PETROL, color: 'Red', city: 'Bandung', province: 'Jawa Barat' },
    { brand: 'Mitsubishi', model: 'Xpander', variant: 'Ultimate', year: 2020, price: 215000000, mileage: 45000, transmission: Transmission.AUTOMATIC, fuelType: FuelType.PETROL, color: 'White', city: 'Surabaya', province: 'Jawa Timur' },
    { brand: 'Daihatsu', model: 'Rocky', variant: '1.0 Turbo', year: 2023, price: 235000000, mileage: 9000, transmission: Transmission.CVT, fuelType: FuelType.PETROL, color: 'Black', city: 'Jakarta', province: 'DKI Jakarta' },
    { brand: 'Toyota', model: 'Fortuner', variant: 'VRZ', year: 2019, price: 425000000, mileage: 68000, transmission: Transmission.AUTOMATIC, fuelType: FuelType.DIESEL, color: 'Grey', city: 'Medan', province: 'Sumatera Utara' },
    { brand: 'Wuling', model: 'Air EV', variant: 'Long Range', year: 2023, price: 245000000, mileage: 5000, transmission: Transmission.AUTOMATIC, fuelType: FuelType.ELECTRIC, color: 'Blue', city: 'Jakarta', province: 'DKI Jakarta' },
  ];

  for (const c of sampleCars) {
    const title = `${c.brand} ${c.model} ${c.variant} ${c.year}`;
    const car = await prisma.car.create({
      data: {
        ...c,
        title,
        slug: slugify(title),
        status: CarStatus.PUBLISHED,
        isFeatured: Math.random() > 0.5,
        dealerId: dealer.id,
        description: `Well maintained ${title}. Single owner, full service record.`,
        specification: {
          create: { seats: 5, doors: 5, bodyType: 'MPV', features: ['ABS', 'Airbag', 'Touchscreen', 'Reverse Camera'] },
        },
        images: {
          create: [
            { url: `https://picsum.photos/seed/${encodeURIComponent(title)}/800/600`, isPrimary: true, sortOrder: 0 },
            { url: `https://picsum.photos/seed/${encodeURIComponent(title + '-2')}/800/600`, sortOrder: 1 },
          ],
        },
      },
    });
    console.log(`  + ${car.title}`);
  }

  console.log('Seeding banners & FAQs...');
  await prisma.banner.createMany({
    data: [
      { title: 'Buy Certified Used Cars', imageUrl: 'https://picsum.photos/seed/banner1/1200/400', position: 0 },
      { title: 'Sell Your Car in 60 Minutes', imageUrl: 'https://picsum.photos/seed/banner2/1200/400', position: 1 },
    ],
  });
  await prisma.faq.createMany({
    data: [
      { question: 'How do I book a test drive?', answer: 'Open any car detail page and click "Book Test Drive".', category: 'Buying', position: 0 },
      { question: 'How does selling my car work?', answer: 'Submit the sell form, book an inspection, then accept our offer.', category: 'Selling', position: 1 },
      { question: 'Can I apply for a loan?', answer: 'Yes, use the loan simulator and submit an application from any car page.', category: 'Financing', position: 2 },
    ],
  });

  console.log('\nSeed complete.');
  console.log(`Super admin: ${superAdmin.email} / ${ADMIN_PASSWORD}`);
  console.log('Demo users (password: Password123!): admin@, inspector@, sales@, dealer@, customer@carsome.test');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
