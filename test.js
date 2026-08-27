const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function test() {
    try {
        console.log('Mencoba koneksi ke database...');
        const customers = await prisma.customer.findMany();
        console.log('✅ Customer:', customers);
        
        const tickets = await prisma.ticket.findMany();
        console.log('✅ Ticket:', tickets);
        
        console.log('✅ SEMUA BERHASIL!');
    } catch (error) {
        console.error('❌ ERROR:', error.message);
    }
}

test();