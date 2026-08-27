// ===== EDGE COMPATIBLE + ACCELERATE =====
import { PrismaClient } from '@prisma/client/edge'
import { withAccelerate } from '@prisma/extension-accelerate'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import crypto from 'crypto'
import nodemailer from 'nodemailer'

const JWT_SECRET = 'crmpro_super_secret_12345'

let prisma = null

function getPrisma(env) {
    if (!prisma) {
        prisma = new PrismaClient({
            accelerateUrl: env.ACCELERATE_URL,
        }).$extends(withAccelerate())
    }
    return prisma
}

let transporter = null
async function getTransporter() {
    if (!transporter) {
        const testAccount = await nodemailer.createTestAccount()
        transporter = nodemailer.createTransport({
            host: testAccount.smtp.host,
            port: testAccount.smtp.port,
            secure: testAccount.smtp.secure,
            auth: { user: testAccount.user, pass: testAccount.pass }
        })
        console.log('📧 Ethereal email ready:', testAccount.user)
    }
    return transporter
}

function jsonResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json' }
    })
}

async function register(req, body, env) {
    const { name, email, password } = body
    if (!name || !email || !password) {
        return jsonResponse({ success: false, message: 'Semua field wajib' }, 400)
    }
    const prisma = getPrisma(env)
    const hashed = bcrypt.hashSync(password, 10)
    try {
        const user = await prisma.user.create({
            data: { name, email, password: hashed, role: 'agent' }
        })
        return jsonResponse({ success: true, data: { id: user.id, name, email, role: user.role } }, 201)
    } catch (e) {
        return jsonResponse({ success: false, message: e.message }, 500)
    }
}

async function login(req, body, env) {
    const { email, password } = body
    if (!email || !password) {
        return jsonResponse({ success: false, message: 'Email dan password wajib' }, 400)
    }
    const prisma = getPrisma(env)
    const user = await prisma.user.findUnique({ where: { email } })
    if (!user || !bcrypt.compareSync(password, user.password)) {
        return jsonResponse({ success: false, message: 'Email atau password salah' }, 401)
    }
    const token = jwt.sign({ id: user.id, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '7d' })
    return jsonResponse({
        success: true,
        token,
        user: { id: user.id, name: user.name, email: user.email, role: user.role }
    })
}

async function getMe(req, body, env, headers) {
    const auth = headers.get('Authorization')
    if (!auth) return jsonResponse({ success: false, message: 'No token' }, 401)
    const token = auth.split(' ')[1]
    try {
        const decoded = jwt.verify(token, JWT_SECRET)
        const prisma = getPrisma(env)
        const user = await prisma.user.findUnique({ where: { id: decoded.id } })
        if (!user) return jsonResponse({ success: false, message: 'User not found' }, 404)
        return jsonResponse({ success: true, data: { id: user.id, name: user.name, email: user.email, role: user.role } })
    } catch (e) {
        return jsonResponse({ success: false, message: 'Invalid token' }, 401)
    }
}

async function forgotPassword(req, body, env) {
    const { email } = body
    if (!email) return jsonResponse({ success: false, message: 'Email wajib' }, 400)
    const prisma = getPrisma(env)
    const user = await prisma.user.findUnique({ where: { email } })
    if (!user) return jsonResponse({ success: false, message: 'Email tidak terdaftar' }, 404)

    const resetToken = crypto.randomBytes(32).toString('hex')
    const expiresAt = new Date(Date.now() + 3600000)

    await prisma.passwordReset.create({
        data: {
            userId: user.id,
            token: resetToken,
            expiresAt
        }
    })

    const transporter = await getTransporter()
    const resetLink = `https://crmpro.my.id/reset-password.html?token=${resetToken}&email=${email}`
    await transporter.sendMail({
        from: '"CRMPro Support" <noreply@crmpro.com>',
        to: email,
        subject: 'Reset Password CRMPro',
        html: `Klik link berikut untuk reset password: <a href="${resetLink}">${resetLink}</a>`
    })

    return jsonResponse({ success: true, message: 'Email reset terkirim' })
}

async function resetPassword(req, body, env) {
    const { token, email, newPassword } = body
    if (!token || !email || !newPassword) {
        return jsonResponse({ success: false, message: 'Data tidak lengkap' }, 400)
    }
    const prisma = getPrisma(env)
    const reset = await prisma.passwordReset.findFirst({
        where: { token, expiresAt: { gt: new Date() } },
        include: { user: true }
    })
    if (!reset || reset.user.email !== email) {
        return jsonResponse({ success: false, message: 'Token tidak valid atau kadaluarsa' }, 400)
    }
    const hashed = bcrypt.hashSync(newPassword, 10)
    await prisma.user.update({ where: { id: reset.userId }, data: { password: hashed } })
    await prisma.passwordReset.deleteMany({ where: { userId: reset.userId } })
    return jsonResponse({ success: true, message: 'Password berhasil direset' })
}

async function getCustomers(req, body, env) {
    const prisma = getPrisma(env)
    const customers = await prisma.customer.findMany({ orderBy: { createdAt: 'desc' } })
    return jsonResponse({ success: true, data: customers })
}

async function createCustomer(req, body, env) {
    const { name, email, phone } = body
    if (!name || !email) return jsonResponse({ success: false, message: 'Nama dan email wajib' }, 400)
    const prisma = getPrisma(env)
    try {
        const customer = await prisma.customer.create({
            data: { name, email, phone: phone || null }
        })
        return jsonResponse({ success: true, data: customer }, 201)
    } catch (e) {
        return jsonResponse({ success: false, message: e.message }, 500)
    }
}

async function updateCustomer(req, body, env, url) {
    const id = parseInt(url.pathname.split('/').pop())
    if (isNaN(id)) return jsonResponse({ success: false, message: 'ID tidak valid' }, 400)
    const { name, email, phone } = body
    const prisma = getPrisma(env)
    try {
        const customer = await prisma.customer.update({
            where: { id },
            data: { name, email, phone }
        })
        return jsonResponse({ success: true, data: customer })
    } catch (e) {
        return jsonResponse({ success: false, message: e.message }, 500)
    }
}

async function deleteCustomer(req, body, env, url) {
    const id = parseInt(url.pathname.split('/').pop())
    if (isNaN(id)) return jsonResponse({ success: false, message: 'ID tidak valid' }, 400)
    const prisma = getPrisma(env)
    try {
        await prisma.customer.delete({ where: { id } })
        return jsonResponse({ success: true, message: 'Customer deleted' })
    } catch (e) {
        return jsonResponse({ success: false, message: e.message }, 500)
    }
}

async function getTickets(req, body, env) {
    const prisma = getPrisma(env)
    const tickets = await prisma.ticket.findMany({
        include: { customer: true },
        orderBy: { createdAt: 'desc' }
    })
    return jsonResponse({ success: true, data: tickets })
}

async function createTicket(req, body, env) {
    const { customerId, subject, description, priority } = body
    if (!customerId || !subject) return jsonResponse({ success: false, message: 'Customer dan subject wajib' }, 400)
    const prisma = getPrisma(env)
    const customer = await prisma.customer.findUnique({ where: { id: parseInt(customerId) } })
    if (!customer) return jsonResponse({ success: false, message: 'Customer not found' }, 404)
    try {
        const ticket = await prisma.ticket.create({
            data: {
                customerId: parseInt(customerId),
                subject,
                description: description || '',
                priority: priority || 'medium',
                status: 'open'
            },
            include: { customer: true }
        })
        return jsonResponse({ success: true, data: ticket }, 201)
    } catch (e) {
        return jsonResponse({ success: false, message: e.message }, 500)
    }
}

async function updateTicketStatus(req, body, env, url) {
    const id = parseInt(url.pathname.split('/')[3])
    if (isNaN(id)) return jsonResponse({ success: false, message: 'ID tidak valid' }, 400)
    const { status } = body
    const prisma = getPrisma(env)
    try {
        const ticket = await prisma.ticket.update({
            where: { id },
            data: { status }
        })
        return jsonResponse({ success: true, data: ticket })
    } catch (e) {
        return jsonResponse({ success: false, message: e.message }, 500)
    }
}

async function updateTicket(req, body, env, url) {
    const id = parseInt(url.pathname.split('/').pop())
    if (isNaN(id)) return jsonResponse({ success: false, message: 'ID tidak valid' }, 400)
    const { subject, description, priority, status } = body
    const prisma = getPrisma(env)
    try {
        const ticket = await prisma.ticket.update({
            where: { id },
            data: { subject, description, priority, status }
        })
        return jsonResponse({ success: true, data: ticket })
    } catch (e) {
        return jsonResponse({ success: false, message: e.message }, 500)
    }
}

async function deleteTicket(req, body, env, url) {
    const id = parseInt(url.pathname.split('/').pop())
    if (isNaN(id)) return jsonResponse({ success: false, message: 'ID tidak valid' }, 400)
    const prisma = getPrisma(env)
    try {
        await prisma.ticket.delete({ where: { id } })
        return jsonResponse({ success: true, message: 'Ticket deleted' })
    } catch (e) {
        return jsonResponse({ success: false, message: e.message }, 500)
    }
}

async function getMessages(req, body, env, url) {
    const id = parseInt(url.pathname.split('/')[3])
    if (isNaN(id)) return jsonResponse({ success: false, message: 'ID tidak valid' }, 400)
    const prisma = getPrisma(env)
    const messages = await prisma.message.findMany({
        where: { ticketId: id },
        orderBy: { createdAt: 'asc' }
    })
    return jsonResponse({ success: true, data: messages })
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url)
        const path = url.pathname
        const method = request.method

        if (method === 'OPTIONS') {
            return new Response(null, {
                status: 204,
                headers: {
                    'Access-Control-Allow-Origin': '*',
                    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
                    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
                }
            })
        }

        let body = {}
        if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
            try { body = await request.json() } catch (e) {}
        }

        let response = null

        if (path === '/api/health' && method === 'GET') {
            response = jsonResponse({ status: 'OK', message: 'Server CRMPro di Cloudflare' })
        }
        else if (path === '/api/auth/register' && method === 'POST') {
            response = await register(request, body, env)
        }
        else if (path === '/api/auth/login' && method === 'POST') {
            response = await login(request, body, env)
        }
        else if (path === '/api/auth/me' && method === 'GET') {
            response = await getMe(request, body, env, request.headers)
        }
        else if (path === '/api/auth/forgot-password' && method === 'POST') {
            response = await forgotPassword(request, body, env)
        }
        else if (path === '/api/auth/reset-password' && method === 'POST') {
            response = await resetPassword(request, body, env)
        }
        else if (path === '/api/customers' && method === 'GET') {
            response = await getCustomers(request, body, env)
        }
        else if (path === '/api/customers' && method === 'POST') {
            response = await createCustomer(request, body, env)
        }
        else if (path.match(/^\/api\/customers\/\d+$/) && method === 'PUT') {
            response = await updateCustomer(request, body, env, url)
        }
        else if (path.match(/^\/api\/customers\/\d+$/) && method === 'DELETE') {
            response = await deleteCustomer(request, body, env, url)
        }
        else if (path === '/api/tickets' && method === 'GET') {
            response = await getTickets(request, body, env)
        }
        else if (path === '/api/tickets' && method === 'POST') {
            response = await createTicket(request, body, env)
        }
        else if (path.match(/^\/api\/tickets\/\d+\/status$/) && method === 'PATCH') {
            response = await updateTicketStatus(request, body, env, url)
        }
        else if (path.match(/^\/api\/tickets\/\d+$/) && method === 'PUT') {
            response = await updateTicket(request, body, env, url)
        }
        else if (path.match(/^\/api\/tickets\/\d+$/) && method === 'DELETE') {
            response = await deleteTicket(request, body, env, url)
        }
        else if (path.match(/^\/api\/tickets\/\d+\/messages$/) && method === 'GET') {
            response = await getMessages(request, body, env, url)
        }
        else {
            response = jsonResponse({ success: false, message: 'Endpoint tidak ditemukan' }, 404)
        }

        response.headers.set('Access-Control-Allow-Origin', '*')
        response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
        response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')

        return response
    }
}