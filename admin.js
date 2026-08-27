const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
    const hashed = bcrypt.hashSync('admin123', 10);
    await prisma.user.create({
        data: {
            name: 'Admin',
            email: 'admin@crmpro.web.id',
            password: hashed,
            role: 'admin'
        }
    });
    console.log('SUKSES!');
}

main();