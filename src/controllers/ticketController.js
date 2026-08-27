const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const getTickets = async (req, res) => {
    try {
        const tickets = await prisma.ticket.findMany({
            include: { customer: true },
            orderBy: { createdAt: 'desc' }
        });
        res.json({ success: true, data: tickets });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const getTicketById = async (req, res) => {
    try {
        const { id } = req.params;
        const ticket = await prisma.ticket.findUnique({
            where: { id: parseInt(id) },
            include: { customer: true, messages: true }
        });
        if (!ticket) return res.status(404).json({ success: false, message: 'Ticket not found' });
        res.json({ success: true, data: ticket });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const getTicketsByCustomer = async (req, res) => {
    try {
        const { customerId } = req.params;
        const tickets = await prisma.ticket.findMany({
            where: { customerId: parseInt(customerId) },
            include: { customer: true },
            orderBy: { createdAt: 'desc' }
        });
        res.json({ success: true, data: tickets });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const createTicket = async (req, res) => {
    try {
        const { customerId, subject, description, priority } = req.body;
        const customer = await prisma.customer.findUnique({ where: { id: parseInt(customerId) } });
        if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });
        const ticket = await prisma.ticket.create({
            data: {
                customerId: parseInt(customerId),
                subject,
                description,
                priority: priority || 'medium',
                status: 'open'
            },
            include: { customer: true }
        });
        res.status(201).json({ success: true, data: ticket });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const updateTicketStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        const ticket = await prisma.ticket.update({
            where: { id: parseInt(id) },
            data: { status }
        });
        res.json({ success: true, data: ticket });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const updateTicket = async (req, res) => {
    try {
        const { id } = req.params;
        const { subject, description, priority, status } = req.body;
        const ticket = await prisma.ticket.update({
            where: { id: parseInt(id) },
            data: { subject, description, priority, status }
        });
        res.json({ success: true, data: ticket });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

const deleteTicket = async (req, res) => {
    try {
        const { id } = req.params;
        await prisma.ticket.delete({ where: { id: parseInt(id) } });
        res.json({ success: true, message: 'Ticket deleted' });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// ====== FITUR BARU: GET MESSAGES ======
const getMessages = async (req, res) => {
    try {
        const { id } = req.params;
        const messages = await prisma.message.findMany({
            where: { ticketId: parseInt(id) },
            orderBy: { createdAt: 'asc' }
        });
        res.json({ success: true, data: messages });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

module.exports = {
    getTickets,
    getTicketById,
    getTicketsByCustomer,
    createTicket,
    updateTicketStatus,
    updateTicket,
    deleteTicket,
    getMessages
};