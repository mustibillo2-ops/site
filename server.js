require('dotenv').config();

const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');

const app = express();
const PORT = process.env.PORT || 3000;

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(express.json());
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
    },
}));

app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
});

const ensureConfig = () => {
    const requiredEnv = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'MAIL_TO', 'MAIL_FROM'];
    const missing = requiredEnv.filter((key) => !process.env[key]);
    if (missing.length) {
        throw new Error(`Missing environment variables: ${missing.join(', ')}`);
    }
};

const createTransporter = () => {
    ensureConfig();
    return nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
        },
    });
};

app.post('/api/agent', async (req, res) => {
    const { الاسم, الهاتف, البريد, المنطقة, 'تفاصيل إضافية': تفاصيل } = req.body || {};

    if (!الاسم || !الهاتف || !البريد || !المنطقة) {
        return res.status(400).json({
            message: 'الرجاء تعبئة جميع الحقول المطلوبة.',
        });
    }

    try {
        const transporter = createTransporter();
        const submittedAt = new Date().toLocaleString('ar-SY', { timeZone: 'Asia/Damascus' });

        await transporter.sendMail({
            from: process.env.MAIL_FROM,
            to: process.env.MAIL_TO,
            subject: `طلب وكيل جديد من ${الاسم}`,
            replyTo: البريد,
            text: `تفاصيل الطلب:\n\nالاسم: ${الاسم}\nالهاتف: ${الهاتف}\nالبريد: ${البريد}\nالمنطقة: ${المنطقة}\nالتفاصيل: ${تفاصيل || '-'}\n\nتاريخ الإرسال: ${submittedAt}`,
            html: `
                <h2>طلب وكيل جديد</h2>
                <p><strong>الاسم:</strong> ${الاسم}</p>
                <p><strong>الهاتف:</strong> ${الهاتف}</p>
                <p><strong>البريد:</strong> <a href="mailto:${البريد}">${البريد}</a></p>
                <p><strong>المنطقة:</strong> ${المنطقة}</p>
                <p><strong>تفاصيل إضافية:</strong></p>
                <p>${(تفاصيل || '-').replace(/\n/g, '<br>')}</p>
                <hr>
                <small>أُرسل في ${submittedAt}</small>
            `,
        });

        res.json({ message: 'تم إرسال الطلب بنجاح.' });
    } catch (error) {
        console.error('Failed to send agent request email:', error);
        res.status(500).json({
            message: ' تعذر إرسال البريد الإلكتروني. يرجى المحاولة لاحقاً. او التواصل عبر واتساب',
        });
    }
});

app.use((err, _req, res, _next) => {
    console.error('Unhandled error:', err);
    res.status(500).json({ message: 'حدث خطأ داخلي في الخادم.' });
});

app.listen(PORT, () => {
    console.log(`Agent form server listening on port ${PORT}`);
});

