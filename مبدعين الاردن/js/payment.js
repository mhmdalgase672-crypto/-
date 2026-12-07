/**
 * Jordan Creatives — نظام الدفع المحلي مع Escrow
 * يدعم: CliQ، PayPal، وتحويل يدوي
 * 
 * الحالات: pending_payment → paid_escrow → completed
 */

// ── رابط الـ Firebase Functions (يُحدَّث بعد النشر) ─────────────────────────
// غيّر هذا الرابط برابط مشروعك الفعلي بعد `firebase deploy --only functions`
const FUNCTIONS_BASE_URL = "https://us-central1-jordan-creatives.cloudfunctions.net";

// ── معلومات CliQ الخاصة بالمنصة (تُغيّر حسب حسابك) ─────────────────────────
const CLIQ_INFO = {
    alias: "JordanCreatives",         // اسم الكنية في CliQ
    iban: "JO94CBJO0010000000012345678901", // IBAN البنكي (مثال)
    accountName: "Jordan Creatives Platform",
    bankName: "Arab Bank Jordan"
};

const PAYPAL_EMAIL = "payments@jordancreatives.com"; // إيميل PayPal الخاص بالمنصة

// ── فتح نافذة الدفع الرئيسية ────────────────────────────────────────────────
window.openPaymentModal = function(gigId, gigTitle, gigPrice, sellerEmail, sellerName) {
    const currentUser = JSON.parse(localStorage.getItem('userSession'));
    if (!currentUser || currentUser.email === 'guest@jordan.com') {
        alert('🚫 يجب تسجيل الدخول بحساب Google لإتمام الطلب!');
        return;
    }

    // حساب الرسوم
    const platformFee = parseFloat((gigPrice * 0.12).toFixed(2));
    const totalAmount = parseFloat((gigPrice).toFixed(2));

    // إنشاء المودال
    const existingModal = document.getElementById('payment-modal-overlay');
    if (existingModal) existingModal.remove();

    const overlay = document.createElement('div');
    overlay.id = 'payment-modal-overlay';
    overlay.style.cssText = `
        position: fixed; inset: 0; background: rgba(0,0,0,0.6); z-index: 9999;
        display: flex; align-items: center; justify-content: center;
        backdrop-filter: blur(4px); padding: 20px;
    `;

    overlay.innerHTML = `
        <div id="payment-modal-box" style="
            background: var(--card-bg); border-radius: 20px; padding: 30px;
            max-width: 480px; width: 100%; direction: rtl;
            border: 1px solid var(--border-color);
            box-shadow: 0 24px 60px rgba(0,0,0,0.2);
            font-family: 'Tajawal', 'Cairo', sans-serif;
            max-height: 90vh; overflow-y: auto;
        ">
            <!-- رأس المودال -->
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
                <h3 style="margin:0; font-size:1.2rem; color:var(--text-color); font-weight:800;">
                    🛒 إتمام الطلب
                </h3>
                <button onclick="document.getElementById('payment-modal-overlay').remove()" style="
                    background:none; border:none; font-size:1.5rem; cursor:pointer;
                    color:var(--text-muted); line-height:1;
                ">×</button>
            </div>

            <!-- ملخص الخدمة -->
            <div style="
                background: var(--secondary-color); border-radius: 12px;
                padding: 15px; margin-bottom: 20px;
            ">
                <p style="margin:0 0 6px 0; font-size:0.85rem; color:var(--text-muted);">الخدمة المطلوبة</p>
                <p style="margin:0 0 12px 0; font-weight:700; color:var(--text-color); font-size:1rem;">${escapeHtml(gigTitle)}</p>
                <p style="margin:0 0 4px 0; font-size:0.85rem; color:var(--text-muted);">المستقل: <strong>${escapeHtml(sellerName)}</strong></p>
                <div style="border-top:1px solid var(--border-color); margin-top:12px; padding-top:12px;">
                    <div style="display:flex; justify-content:space-between; font-size:0.9rem; margin-bottom:5px;">
                        <span style="color:var(--text-muted);">سعر الخدمة</span>
                        <strong style="color:var(--text-color);">$${totalAmount}</strong>
                    </div>
                    <div style="display:flex; justify-content:space-between; font-size:0.85rem; margin-bottom:5px;">
                        <span style="color:var(--text-muted);">رسوم المنصة (12%)</span>
                        <span style="color:var(--text-muted);">$${platformFee} <small>(محسوبة من البائع)</small></span>
                    </div>
                    <div style="display:flex; justify-content:space-between; font-size:1rem; margin-top:8px; padding-top:8px; border-top:2px solid var(--border-color);">
                        <span style="font-weight:800; color:var(--text-color);">إجمالي المدفوع</span>
                        <span style="font-weight:800; color:#10b981; font-size:1.2rem;">$${totalAmount}</span>
                    </div>
                </div>
            </div>

            <!-- ملاحظة للبائع -->
            <div style="margin-bottom:16px;">
                <label style="font-size:0.9rem; font-weight:600; color:var(--text-color); display:block; margin-bottom:6px;">
                    ملاحظة للمستقل (اختياري)
                </label>
                <textarea id="buyer-note-input" placeholder="اكتب متطلباتك أو تفاصيل إضافية هنا..." rows="2" style="
                    width:100%; padding:10px 12px; border:1px solid var(--border-color);
                    border-radius:10px; font-family:inherit; font-size:0.9rem;
                    background:var(--bg-color); color:var(--text-color); resize:none;
                    box-sizing:border-box;
                "></textarea>
            </div>

            <!-- اختيار طريقة الدفع -->
            <p style="font-size:0.9rem; font-weight:700; margin:0 0 12px 0; color:var(--text-color);">
                اختر طريقة الدفع:
            </p>
            <div style="display:flex; flex-direction:column; gap:10px; margin-bottom:20px;">

                <!-- CliQ -->
                <label id="pay-cliq-label" style="
                    border: 2px solid var(--border-color); border-radius: 12px;
                    padding: 14px 16px; cursor: pointer; display: flex;
                    align-items: center; gap: 12px; transition: 0.2s;
                ">
                    <input type="radio" name="payment_method" value="cliq" style="width:18px; height:18px; accent-color:#4f46e5;" onchange="highlightPayMethod()">
                    <div style="flex:1;">
                        <div style="font-weight:700; font-size:0.95rem; color:var(--text-color);">
                            🇯🇴 CliQ — تحويل فوري
                        </div>
                        <div style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">
                            أسرع طريقة للأردنيين — لحظي وبدون رسوم إضافية
                        </div>
                    </div>
                    <span style="background:#e0e7ff; color:#4f46e5; font-size:0.75rem; padding:3px 8px; border-radius:6px; font-weight:600;">مُوصى</span>
                </label>

                <!-- PayPal -->
                <label id="pay-paypal-label" style="
                    border: 2px solid var(--border-color); border-radius: 12px;
                    padding: 14px 16px; cursor: pointer; display: flex;
                    align-items: center; gap: 12px; transition: 0.2s;
                ">
                    <input type="radio" name="payment_method" value="paypal" style="width:18px; height:18px; accent-color:#0070ba;" onchange="highlightPayMethod()">
                    <div style="flex:1;">
                        <div style="font-weight:700; font-size:0.95rem; color:var(--text-color);">
                            💳 PayPal
                        </div>
                        <div style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">
                            للدفع الدولي — تحويل آمن بالبريد الإلكتروني
                        </div>
                    </div>
                </label>

                <!-- تحويل بنكي يدوي -->
                <label id="pay-manual-label" style="
                    border: 2px solid var(--border-color); border-radius: 12px;
                    padding: 14px 16px; cursor: pointer; display: flex;
                    align-items: center; gap: 12px; transition: 0.2s;
                ">
                    <input type="radio" name="payment_method" value="manual" style="width:18px; height:18px; accent-color:#64748b;" onchange="highlightPayMethod()">
                    <div style="flex:1;">
                        <div style="font-weight:700; font-size:0.95rem; color:var(--text-color);">
                            🏦 تحويل بنكي مباشر
                        </div>
                        <div style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">
                            IBAN — يتطلب تأكيداً يدوياً من الفريق
                        </div>
                    </div>
                </label>
            </div>

            <!-- زر الإرسال -->
            <button id="submit-order-btn" onclick="submitOrder('${gigId}', '${escapeHtml(gigTitle)}', ${gigPrice}, '${sellerEmail}', '${escapeHtml(sellerName)}')" style="
                width:100%; padding:14px; background:linear-gradient(135deg, #4f46e5, #ec4899);
                color:white; border:none; border-radius:12px; font-size:1rem;
                font-weight:800; cursor:pointer; font-family:inherit;
                transition: opacity 0.2s; letter-spacing:0.3px;
            " onmouseover="this.style.opacity='0.9'" onmouseout="this.style.opacity='1'">
                تأكيد الطلب وإرسال للبائع 🚀
            </button>

            <p style="text-align:center; font-size:0.78rem; color:var(--text-muted); margin-top:12px;">
                🔒 المبلغ محجوز بأمان (Escrow) ولا يُحرَّر للبائع إلا بعد تأكيدك الاستلام
            </p>
        </div>
    `;

    document.body.appendChild(overlay);

    // إغلاق عند النقر على الخلفية
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.remove();
    });
};

// ── تمييز طريقة الدفع المختارة ──────────────────────────────────────────────
window.highlightPayMethod = function() {
    const methods = ['cliq', 'paypal', 'manual'];
    methods.forEach(m => {
        const label = document.getElementById(`pay-${m}-label`);
        const radio = label ? label.querySelector('input') : null;
        if (label && radio) {
            if (radio.checked) {
                label.style.borderColor = '#4f46e5';
                label.style.background = 'rgba(79,70,229,0.04)';
            } else {
                label.style.borderColor = 'var(--border-color)';
                label.style.background = '';
            }
        }
    });
};

// ── تقديم الطلب ─────────────────────────────────────────────────────────────
window.submitOrder = async function(gigId, gigTitle, gigPrice, sellerEmail, sellerName) {
    const currentUser = JSON.parse(localStorage.getItem('userSession'));
    if (!currentUser) return;

    const selectedMethod = document.querySelector('input[name="payment_method"]:checked');
    if (!selectedMethod) {
        showPaymentToast('⚠️ الرجاء اختيار طريقة الدفع أولاً', 'warning');
        return;
    }

    const buyerNote = document.getElementById('buyer-note-input')?.value || '';
    const btn = document.getElementById('submit-order-btn');
    btn.disabled = true;
    btn.textContent = 'جاري إنشاء الطلب...';

    try {
        const response = await fetch(`${FUNCTIONS_BASE_URL}/createOrder`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                gigId,
                gigTitle,
                gigPrice,
                buyerEmail: currentUser.email,
                buyerName: currentUser.name,
                sellerId: sellerEmail.replace(/\./g, '_'),
                sellerEmail,
                sellerName,
                paymentMethod: selectedMethod.value,
                buyerNote,
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.error || 'خطأ في الاتصال بالخادم');
        }

        // أغلق مودال الطلب وافتح تعليمات الدفع
        document.getElementById('payment-modal-overlay').remove();
        showPaymentInstructions(data, selectedMethod.value);

    } catch (error) {
        console.error('خطأ في submitOrder:', error);
        showPaymentToast('❌ خطأ: ' + error.message, 'error');
        btn.disabled = false;
        btn.textContent = 'تأكيد الطلب وإرسال للبائع 🚀';
    }
};

// ── عرض تعليمات الدفع بعد إنشاء الطلب ──────────────────────────────────────
function showPaymentInstructions(orderData, method) {
    const { orderId, gigPrice, platformFee, sellerAmount } = orderData;
    const currentUser = JSON.parse(localStorage.getItem('userSession'));

    let instructionsHTML = '';
    let methodTitle = '';

    if (method === 'cliq') {
        methodTitle = '🇯🇴 تعليمات الدفع عبر CliQ';
        instructionsHTML = `
            <div style="background:#f0fdf4; border:2px solid #86efac; border-radius:12px; padding:18px; margin-bottom:16px;">
                <p style="font-weight:800; font-size:1rem; color:#166534; margin:0 0 12px 0;">📱 خطوات الدفع عبر CliQ:</p>
                <ol style="margin:0; padding-right:20px; line-height:2; color:#166534; font-size:0.9rem;">
                    <li>افتح تطبيق البنك الخاص بك</li>
                    <li>اذهب إلى <strong>CliQ → تحويل بالكنية</strong></li>
                    <li>اكتب الكنية: <code style="background:#dcfce7; padding:2px 8px; border-radius:4px; font-size:0.95rem;"><strong>${CLIQ_INFO.alias}</strong></code></li>
                    <li>أدخل المبلغ: <strong style="font-size:1.1rem;">$${gigPrice}</strong></li>
                    <li>في خانة الملاحظة اكتب رقم طلبك: <code style="background:#dcfce7; padding:2px 8px; border-radius:4px;"><strong>${orderId.slice(0,8).toUpperCase()}</strong></code></li>
                    <li>أرسل التحويل وانسخ رقم المرجع</li>
                </ol>
            </div>
            <div style="background:var(--secondary-color); border-radius:10px; padding:14px; margin-bottom:14px; font-size:0.85rem; color:var(--text-muted);">
                <strong style="color:var(--text-color);">بيانات الحساب:</strong><br>
                اسم الحساب: ${CLIQ_INFO.accountName}<br>
                البنك: ${CLIQ_INFO.bankName}
            </div>
        `;
    } else if (method === 'paypal') {
        methodTitle = '💳 تعليمات الدفع عبر PayPal';
        instructionsHTML = `
            <div style="background:#eff6ff; border:2px solid #93c5fd; border-radius:12px; padding:18px; margin-bottom:16px;">
                <p style="font-weight:800; font-size:1rem; color:#1e40af; margin:0 0 12px 0;">💳 خطوات الدفع عبر PayPal:</p>
                <ol style="margin:0; padding-right:20px; line-height:2; color:#1e40af; font-size:0.9rem;">
                    <li>افتح تطبيق PayPal أو الموقع</li>
                    <li>اضغط <strong>Send Money → إرسال للأصدقاء والعائلة</strong></li>
                    <li>أدخل البريد: <code style="background:#dbeafe; padding:2px 8px; border-radius:4px;"><strong>${PAYPAL_EMAIL}</strong></code></li>
                    <li>المبلغ: <strong style="font-size:1.1rem;">$${gigPrice}</strong></li>
                    <li>في الملاحظة اكتب: <code style="background:#dbeafe; padding:2px 8px; border-radius:4px;"><strong>ORDER-${orderId.slice(0,8).toUpperCase()}</strong></code></li>
                </ol>
            </div>
        `;
    } else {
        methodTitle = '🏦 تعليمات التحويل البنكي';
        instructionsHTML = `
            <div style="background:#fefce8; border:2px solid #fde047; border-radius:12px; padding:18px; margin-bottom:16px;">
                <p style="font-weight:800; font-size:1rem; color:#92400e; margin:0 0 12px 0;">🏦 بيانات التحويل البنكي:</p>
                <div style="line-height:2; font-size:0.9rem; color:#92400e;">
                    <div>اسم المستفيد: <strong>${CLIQ_INFO.accountName}</strong></div>
                    <div>IBAN: <code style="background:#fef9c3; padding:2px 6px; border-radius:4px;">${CLIQ_INFO.iban}</code></div>
                    <div>البنك: <strong>${CLIQ_INFO.bankName}</strong></div>
                    <div>المبلغ: <strong>$${gigPrice}</strong></div>
                    <div>المرجع: <strong>ORDER-${orderId.slice(0,8).toUpperCase()}</strong></div>
                </div>
                <p style="font-size:0.8rem; color:#92400e; margin:10px 0 0 0; padding-top:8px; border-top:1px solid #fde047;">
                    ⏳ التحويل البنكي قد يستغرق 1-2 يوم عمل للتأكيد
                </p>
            </div>
        `;
    }

    const overlay = document.createElement('div');
    overlay.id = 'payment-instructions-overlay';
    overlay.style.cssText = `
        position:fixed; inset:0; background:rgba(0,0,0,0.65); z-index:9999;
        display:flex; align-items:center; justify-content:center;
        backdrop-filter:blur(4px); padding:20px;
    `;

    overlay.innerHTML = `
        <div style="
            background:var(--card-bg); border-radius:20px; padding:28px;
            max-width:500px; width:100%; direction:rtl;
            font-family:'Tajawal','Cairo',sans-serif;
            max-height:90vh; overflow-y:auto;
            border:1px solid var(--border-color);
        ">
            <div style="text-align:center; margin-bottom:20px;">
                <div style="font-size:2.5rem; margin-bottom:8px;">✅</div>
                <h3 style="margin:0; font-size:1.1rem; color:var(--text-color); font-weight:800;">تم إنشاء طلبك بنجاح!</h3>
                <p style="margin:6px 0 0 0; font-size:0.85rem; color:var(--text-muted);">
                    رقم الطلب: <strong>#${orderId.slice(0,8).toUpperCase()}</strong>
                </p>
            </div>

            <h4 style="font-size:1rem; font-weight:700; margin:0 0 14px 0; color:var(--text-color);">${methodTitle}</h4>

            ${instructionsHTML}

            <!-- زر تأكيد الدفع -->
            <div style="margin-bottom:14px;">
                <label style="font-size:0.85rem; color:var(--text-muted); display:block; margin-bottom:6px;">
                    رقم مرجع العملية / رقم التأكيد (اختياري)
                </label>
                <input type="text" id="transaction-ref-input" placeholder="مثال: TXN-123456 أو رقم من التطبيق" style="
                    width:100%; padding:10px 12px; border:1px solid var(--border-color);
                    border-radius:10px; font-family:inherit; font-size:0.9rem;
                    background:var(--bg-color); color:var(--text-color); box-sizing:border-box;
                ">
            </div>

            <button onclick="confirmPaymentSent('${orderId}', '${currentUser.email}')" style="
                width:100%; padding:13px; background:linear-gradient(135deg, #10b981, #059669);
                color:white; border:none; border-radius:12px; font-size:0.95rem;
                font-weight:800; cursor:pointer; font-family:inherit; margin-bottom:10px;
            ">
                ✅ أرسلت المبلغ — تأكيد الدفع
            </button>

            <button onclick="document.getElementById('payment-instructions-overlay').remove()" style="
                width:100%; padding:11px; background:transparent;
                color:var(--text-muted); border:1px solid var(--border-color);
                border-radius:12px; font-size:0.9rem; cursor:pointer; font-family:inherit;
            ">
                سأدفع لاحقاً (الطلب محفوظ)
            </button>

            <p style="text-align:center; font-size:0.77rem; color:var(--text-muted); margin-top:12px;">
                🔒 مبلغك محجوز بنظام Escrow — لن يصل للبائع إلا بعد تأكيدك الاستلام
            </p>
        </div>
    `;

    document.body.appendChild(overlay);
}

// ── تأكيد إرسال المبلغ ──────────────────────────────────────────────────────
window.confirmPaymentSent = async function(orderId, buyerEmail) {
    const transactionRef = document.getElementById('transaction-ref-input')?.value || '';
    const btn = event.target;
    btn.disabled = true;
    btn.textContent = 'جاري التأكيد...';

    try {
        const response = await fetch(`${FUNCTIONS_BASE_URL}/confirmPayment`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId, buyerEmail, transactionRef })
        });

        const data = await response.json();

        if (!response.ok || !data.success) throw new Error(data.error || 'خطأ');

        document.getElementById('payment-instructions-overlay').remove();
        showPaymentToast('🎉 تم تأكيد الدفع! المبلغ محجوز بأمان وتم إشعار المستقل لبدء العمل.', 'success');

    } catch (error) {
        showPaymentToast('❌ خطأ: ' + error.message, 'error');
        btn.disabled = false;
        btn.textContent = '✅ أرسلت المبلغ — تأكيد الدفع';
    }
};

// ── عرض طلباتي كمشتري ───────────────────────────────────────────────────────
window.openMyOrders = function() {
    const currentUser = JSON.parse(localStorage.getItem('userSession'));
    if (!currentUser || currentUser.email === 'guest@jordan.com') {
        alert('🚫 يجب تسجيل الدخول لعرض طلباتك!');
        return;
    }

    const overlay = document.createElement('div');
    overlay.id = 'my-orders-overlay';
    overlay.style.cssText = `
        position:fixed; inset:0; background:rgba(0,0,0,0.6); z-index:9999;
        display:flex; align-items:center; justify-content:center;
        backdrop-filter:blur(4px); padding:20px;
    `;

    overlay.innerHTML = `
        <div style="
            background:var(--card-bg); border-radius:20px; padding:24px;
            max-width:600px; width:100%; direction:rtl;
            font-family:'Tajawal','Cairo',sans-serif;
            max-height:85vh; overflow-y:auto;
            border:1px solid var(--border-color);
        ">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
                <h3 style="margin:0; font-weight:800; color:var(--text-color);">📦 طلباتي</h3>
                <button onclick="document.getElementById('my-orders-overlay').remove()" style="background:none;border:none;font-size:1.5rem;cursor:pointer;color:var(--text-muted);">×</button>
            </div>
            <div id="my-orders-list">
                <p style="text-align:center; color:var(--text-muted);">جاري تحميل طلباتك...</p>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });

    loadMyOrders(currentUser.email);
};

async function loadMyOrders(buyerEmail) {
    const container = document.getElementById('my-orders-list');
    try {
        const snapshot = await db.collection('orders')
            .where('buyerEmail', '==', buyerEmail)
            .orderBy('createdAt', 'desc')
            .limit(20)
            .get();

        if (snapshot.empty) {
            container.innerHTML = `<p style="text-align:center; color:var(--text-muted); padding:30px;">لا توجد طلبات حتى الآن</p>`;
            return;
        }

        const statusMap = {
            'pending_payment': { label: '⏳ بانتظار الدفع', color: '#f59e0b', bg: '#fef3c7' },
            'paid_escrow':     { label: '🔒 مدفوع (Escrow)', color: '#3b82f6', bg: '#eff6ff' },
            'completed':       { label: '✅ مكتمل', color: '#10b981', bg: '#f0fdf4' },
            'cancelled':       { label: '❌ ملغي', color: '#ef4444', bg: '#fef2f2' },
        };

        let html = '';
        snapshot.forEach(doc => {
            const o = doc.data();
            const orderId = doc.id;
            const s = statusMap[o.status] || { label: o.status, color: '#64748b', bg: '#f1f5f9' };

            const releaseBtn = (o.status === 'paid_escrow') ? `
                <button onclick="releasePaymentForOrder('${orderId}', '${buyerEmail}')" style="
                    background:#10b981; color:white; border:none; padding:6px 14px;
                    border-radius:8px; font-family:inherit; font-size:0.82rem;
                    font-weight:700; cursor:pointer; margin-top:8px;
                ">✅ تأكيد الاستلام وتحرير الدفع</button>
            ` : '';

            html += `
                <div style="
                    border:1px solid var(--border-color); border-radius:12px;
                    padding:16px; margin-bottom:12px;
                ">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:8px;">
                        <div style="flex:1;">
                            <p style="margin:0 0 4px 0; font-weight:700; color:var(--text-color); font-size:0.95rem;">${escapeHtml(o.gigTitle)}</p>
                            <p style="margin:0; font-size:0.82rem; color:var(--text-muted);">المستقل: ${escapeHtml(o.sellerName)}</p>
                        </div>
                        <div style="text-align:left;">
                            <span style="background:${s.bg}; color:${s.color}; padding:3px 10px; border-radius:20px; font-size:0.78rem; font-weight:700;">${s.label}</span>
                            <p style="margin:4px 0 0 0; text-align:left; font-weight:800; color:var(--text-color);">$${o.gigPrice}</p>
                        </div>
                    </div>
                    <p style="margin:8px 0 0 0; font-size:0.78rem; color:var(--text-muted);">
                        رقم الطلب: #${orderId.slice(0,8).toUpperCase()}
                    </p>
                    ${releaseBtn}
                </div>
            `;
        });

        container.innerHTML = html;
    } catch (error) {
        container.innerHTML = `<p style="color:red; text-align:center;">خطأ في تحميل الطلبات: ${error.message}</p>`;
    }
}

// ── تحرير الدفع للبائع من قبل المشتري ──────────────────────────────────────
window.releasePaymentForOrder = async function(orderId, buyerEmail) {
    if (!confirm('هل تأكدت من استلام الخدمة بشكل كامل ومرضٍ؟\nسيتم تحرير المبلغ للمستقل فور موافقتك.')) return;

    const btn = event.target;
    btn.disabled = true;
    btn.textContent = 'جاري التحرير...';

    try {
        const response = await fetch(`${FUNCTIONS_BASE_URL}/releasePayment`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ orderId, buyerEmail })
        });

        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || 'خطأ');

        showPaymentToast(`🎉 تم تحرير $${data.releasedAmount} للمستقل بنجاح!`, 'success');
        document.getElementById('my-orders-overlay').remove();

    } catch (error) {
        showPaymentToast('❌ ' + error.message, 'error');
        btn.disabled = false;
        btn.textContent = '✅ تأكيد الاستلام وتحرير الدفع';
    }
};

// ── Toast للإشعارات السريعة ──────────────────────────────────────────────────
window.showPaymentToast = function(message, type = 'info') {
    const colors = {
        success: { bg: '#f0fdf4', border: '#86efac', text: '#166534' },
        error:   { bg: '#fef2f2', border: '#fca5a5', text: '#991b1b' },
        warning: { bg: '#fefce8', border: '#fde047', text: '#92400e' },
        info:    { bg: '#eff6ff', border: '#93c5fd', text: '#1e40af' },
    };
    const c = colors[type] || colors.info;

    const toast = document.createElement('div');
    toast.style.cssText = `
        position:fixed; bottom:24px; right:24px; z-index:99999;
        background:${c.bg}; border:2px solid ${c.border}; color:${c.text};
        padding:14px 20px; border-radius:12px; font-family:'Tajawal','Cairo',sans-serif;
        font-size:0.9rem; font-weight:600; max-width:340px;
        box-shadow:0 8px 24px rgba(0,0,0,0.12); direction:rtl;
        animation: slideUp 0.3s ease;
    `;

    const style = document.createElement('style');
    style.textContent = `@keyframes slideUp { from { transform: translateY(20px); opacity:0; } to { transform: translateY(0); opacity:1; } }`;
    document.head.appendChild(style);

    toast.textContent = message;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.style.transition = 'opacity 0.3s';
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 4500);
};

// ── دالة مساعدة: escapeHtml ──────────────────────────────────────────────────
function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');
}
