const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const hashedPassword = bcrypt.hashSync('admin123', 10);
    
    await prisma.user.upsert({
        where: { email: 'admin@crmpro.web.id' },
        update: {},
        create: {
            name: 'Super Admin',
            email: 'admin@crmpro.web.id',
            password: hashedPassword,
            role: 'admin'
        }
    });
    console.log('✅ Admin berhasil dibuat!');
    console.log('📧 Email: admin@crmpro.web.id');
    console.log('🔑 Password: admin123');
}

main();