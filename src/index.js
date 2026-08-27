const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const http = require('http');
const socketIo = require('socket.io');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

const customerRoutes = require('./routes/customerRoutes');
const ticketRoutes = require('./routes/ticketRoutes');
const authRoutes = require('./routes/authRoutes');

app.use(cors({ origin: '*', credentials: true }));
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/tickets', ticketRoutes);

app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', message: 'Server CRMPro dengan Socket.IO' });
});

const server = http.createServer(app);
const io = socketIo(server, { cors: { origin: "*", methods: ["GET", "POST"] } });

io.on('connection', (socket) => {
    console.log('Client terhubung:', socket.id);

    socket.on('join-ticket', (ticketId) => {
        socket.join(`ticket_${ticketId}`);
        console.log(`Socket join ticket_${ticketId}`);
    });

    socket.on('send-message', async (data) => {
        const { ticketId, sender, senderId, content, isCustomer } = data;
        try {
            const { PrismaClient } = require('@prisma/client');
            const prisma = new PrismaClient();
            const message = await prisma.message.create({
                data: {
                    ticketId: parseInt(ticketId),
                    sender: isCustomer ? 'customer' : 'agent',
                    senderId: senderId || null,
                    content: content
                }
            });
            io.to(`ticket_${ticketId}`).emit('new-message', {
                id: message.id,
                sender: message.sender,
                content: message.content,
                createdAt: message.createdAt,
                senderId: message.senderId
            });
        } catch (err) {
            console.error('Gagal simpan pesan:', err);
        }
    });

    socket.on('disconnect', () => {
        console.log('Client terputus:', socket.id);
    });
});

server.listen(PORT, () => {
    console.log(`🚀 Server berjalan di http://localhost:${PORT} dengan Socket.IO`);
});