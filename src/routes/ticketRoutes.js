const express = require('express');
const router = express.Router();
const {
    getTickets,
    getTicketById,
    getTicketsByCustomer,
    createTicket,
    updateTicketStatus,
    updateTicket,
    deleteTicket,
    getMessages
} = require('../controllers/ticketController');

router.get('/', getTickets);
router.get('/:id', getTicketById);
router.get('/customer/:customerId', getTicketsByCustomer);
router.post('/', createTicket);
router.patch('/:id/status', updateTicketStatus);
router.put('/:id', updateTicket);
router.delete('/:id', deleteTicket);
router.get('/:id/messages', getMessages);

module.exports = router;