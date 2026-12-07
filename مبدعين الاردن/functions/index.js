const { onRequest } = require("firebase-functions/v2/https");
const { GoogleGenAI } = require("@google/genai");
const admin = require("firebase-admin");

// تهيئة Firebase Admin
if (!admin.apps.length) {
    admin.initializeApp();
}
const db = admin.firestore();

// تهيئة الذكاء الاصطناعي
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "AQ.Ab8RN6LIwhpJopduMW7_HXF9TuWZ8qowltdvA4m8uT3xa6WOLQ" });

// ── مساعد CORS — يعالج OPTIONS ويضيف الـ headers على كل رد ────────────────
const ALLOWED_ORIGINS = [
    "https://jordan-creatives.web.app",
    "https://jordan-creatives.firebaseapp.com",
];

function setCorsHeaders(req, res) {
    const origin = req.headers.origin;
    // السماح للـ origin المعروفة أو localhost للتطوير
    if (ALLOWED_ORIGINS.includes(origin) || (origin && origin.startsWith("http://localhost"))) {
        res.set("Access-Control-Allow-Origin", origin);
    } else {
        res.set("Access-Control-Allow-Origin", ALLOWED_ORIGINS[0]);
    }
    res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.set("Access-Control-Max-Age", "3600");
}

function handleCors(req, res) {
    setCorsHeaders(req, res);
    if (req.method === "OPTIONS") {
        res.status(204).send("");
        return true; // تم التعامل مع الطلب
    }
    return false; // استمر في المعالجة
}

// ── Gemini Chatbot ─────────────────────────────────────────────────────────
exports.askGemini = onRequest(async (req, res) => {
    if (handleCors(req, res)) return;

    try {
        const userMessage = req.body.message;
        if (!userMessage) return res.status(400).send({ error: "الرسالة فارغة!" });

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: userMessage,
            config: {
                systemInstruction: "أنت مساعد ذكي ولطيف لمنصة 'مبدعين الأردن'، وهي منصة تجمع المبدعين والمستقلين الأردنيين بأصحاب المشاريع. أجب باختصار، وقدم الدعم باللهجة الأردنية الودية أو العربية الفصحى المبسطة.",
            }
        });

        res.status(200).send({ reply: response.text });
    } catch (error) {
        console.error("خطأ في askGemini:", error);
        res.status(500).send({ error: "حدث خطأ داخلي." });
    }
});

// ── إنشاء طلب (Order) مع Escrow ───────────────────────────────────────────
exports.createOrder = onRequest(async (req, res) => {
    if (handleCors(req, res)) return;
    if (req.method !== "POST") return res.status(405).send({ error: "Method not allowed" });

    try {
        const { gigId, gigTitle, gigPrice, buyerEmail, buyerName, sellerId, sellerEmail, sellerName, paymentMethod, buyerNote } = req.body;

        if (!gigId || !buyerEmail || !sellerEmail || !paymentMethod) {
            return res.status(400).send({ error: "بيانات ناقصة" });
        }

        const platformFeePercent = 0.12;
        const platformFee = parseFloat((gigPrice * platformFeePercent).toFixed(2));
        const sellerAmount = parseFloat((gigPrice - platformFee).toFixed(2));

        const orderData = {
            gigId,
            gigTitle,
            gigPrice: parseFloat(gigPrice),
            platformFee,
            sellerAmount,
            buyerEmail,
            buyerName,
            buyerId: buyerEmail.replace(/\./g, '_'),
            sellerId: sellerEmail.replace(/\./g, '_'),
            sellerEmail,
            sellerName,
            paymentMethod,
            buyerNote: buyerNote || "",
            status: "pending_payment",
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        };

        const orderRef = await db.collection("orders").add(orderData);

        await db.collection("notifications").add({
            toUserId: sellerEmail.replace(/\./g, '_'),
            toEmail: sellerEmail,
            type: "new_order",
            message: `طلب جديد من ${buyerName} على خدمة: ${gigTitle}`,
            orderId: orderRef.id,
            read: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        res.status(200).send({
            success: true,
            orderId: orderRef.id,
            paymentMethod,
            gigPrice: parseFloat(gigPrice),
            platformFee,
            sellerAmount,
        });

    } catch (error) {
        console.error("خطأ في createOrder:", error);
        res.status(500).send({ error: "فشل إنشاء الطلب: " + error.message });
    }
});

// ── تأكيد الدفع ────────────────────────────────────────────────────────────
exports.confirmPayment = onRequest(async (req, res) => {
    if (handleCors(req, res)) return;
    if (req.method !== "POST") return res.status(405).send({ error: "Method not allowed" });

    try {
        const { orderId, buyerEmail, transactionRef } = req.body;
        if (!orderId || !buyerEmail) return res.status(400).send({ error: "بيانات ناقصة" });

        const orderRef = db.collection("orders").doc(orderId);
        const orderDoc = await orderRef.get();
        if (!orderDoc.exists) return res.status(404).send({ error: "الطلب غير موجود" });

        const order = orderDoc.data();
        if (order.buyerEmail !== buyerEmail) return res.status(403).send({ error: "غير مصرح" });

        await orderRef.update({
            status: "paid_escrow",
            transactionRef: transactionRef || "manual",
            paidAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        await db.collection("notifications").add({
            toUserId: order.sellerEmail.replace(/\./g, '_'),
            toEmail: order.sellerEmail,
            type: "payment_escrowed",
            message: `✅ تم تأكيد دفع ${order.buyerName}! المبلغ محجوز بأمان. ابدأ تنفيذ: ${order.gigTitle}`,
            orderId,
            read: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        res.status(200).send({ success: true, newStatus: "paid_escrow" });
    } catch (error) {
        console.error("خطأ في confirmPayment:", error);
        res.status(500).send({ error: error.message });
    }
});

// ── تحرير الدفع للبائع ─────────────────────────────────────────────────────
exports.releasePayment = onRequest(async (req, res) => {
    if (handleCors(req, res)) return;
    if (req.method !== "POST") return res.status(405).send({ error: "Method not allowed" });

    try {
        const { orderId, buyerEmail } = req.body;
        if (!orderId || !buyerEmail) return res.status(400).send({ error: "بيانات ناقصة" });

        const orderRef = db.collection("orders").doc(orderId);
        const orderDoc = await orderRef.get();
        if (!orderDoc.exists) return res.status(404).send({ error: "الطلب غير موجود" });

        const order = orderDoc.data();
        if (order.buyerEmail !== buyerEmail) return res.status(403).send({ error: "غير مصرح" });
        if (order.status !== "paid_escrow") return res.status(400).send({ error: "لا يمكن تحرير الدفع إلا بعد التأكيد" });

        await orderRef.update({
            status: "completed",
            completedAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        await db.collection("notifications").add({
            toUserId: order.sellerEmail.replace(/\./g, '_'),
            toEmail: order.sellerEmail,
            type: "payment_released",
            message: `🎉 تم تحرير مبلغ $${order.sellerAmount} لحسابك بعد تأكيد ${order.buyerName} استلام الخدمة!`,
            orderId,
            read: false,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        res.status(200).send({ success: true, newStatus: "completed", releasedAmount: order.sellerAmount });
    } catch (error) {
        console.error("خطأ في releasePayment:", error);
        res.status(500).send({ error: error.message });
    }
});
