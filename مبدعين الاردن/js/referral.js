/**
 * Jordan Creatives — نظام الإحالة والرصيد
 * 
 * منطق العمل:
 * - كل مستخدم له رابط: site.com?ref=userId
 * - لما شخص جديد يسجل عبر الرابط → يُسجّل referral في Firestore
 * - الرصيد يبدأ بـ 0 دائماً — لا يُضاف رصيد تلقائي
 * - المسؤول فقط يضيف رصيداً يدوياً من لوحة التحكم
 * - المستخدم يرى رصيده ويطلب سحب عبر نموذج
 * - كل شيء محفوظ في Firestore
 */

// ── 1. قراءة ?ref= من URL عند التحميل وحفظه ────────────────────────────────
(function captureReferral() {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    if (ref && ref.length > 3) {
        // نحفظ الـ ref مؤقتاً في sessionStorage حتى يكمل التسجيل
        sessionStorage.setItem('pendingRef', ref);
    }
})();

// ── 2. بعد إتمام التسجيل: تسجيل الإحالة في Firestore ───────────────────────
// تُستدعى من app.js بعد selectUserRole
window.processReferralAfterSignup = async function(newUserEmail, newUserName) {
    const refUserId = sessionStorage.getItem('pendingRef');
    if (!refUserId) return;

    // لا نحتاج التحقق من db لأنه معرّف في fetch-creatives.js
    const newUserId = newUserEmail.replace(/\./g, '_');

    // منع تسجيل نفسه كمُحيل
    if (refUserId === newUserId) {
        sessionStorage.removeItem('pendingRef');
        return;
    }

    try {
        // تحقق: هل سُجّلت هذه الإحالة مسبقاً؟
        const existing = await db.collection('referrals')
            .where('newUserId', '==', newUserId)
            .limit(1).get();

        if (!existing.empty) {
            sessionStorage.removeItem('pendingRef');
            return; // الإحالة مسجّلة قبل كذا
        }

        // سجّل الإحالة — الرصيد 0 حتى يضيفه المسؤول يدوياً
        await db.collection('referrals').add({
            referrerId: refUserId,
            newUserId: newUserId,
            newUserEmail: newUserEmail,
            newUserName: newUserName,
            creditAdded: false,   // false حتى يوافق المسؤول
            creditAmount: 0,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        });

        // إشعار للمُحيل بأن أحداً سجّل عبر رابطه
        await db.collection('notifications').add({
            toUserId: refUserId,
            type: 'referral_signup',
            message: `🎉 ${newUserName} سجّل عبر رابط إحالتك! بانتظار تأكيد الإدارة لإضافة الرصيد.`,
            read: false,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        });

        sessionStorage.removeItem('pendingRef');
        console.log('✅ Referral registered for:', refUserId);
    } catch (err) {
        console.warn('Referral tracking error:', err.message);
    }
};

// ── 3. جلب رصيد المستخدم من Firestore ───────────────────────────────────────
async function getUserBalance(userId) {
    try {
        const doc = await db.collection('wallets').doc(userId).get();
        return doc.exists ? (doc.data().balance || 0) : 0;
    } catch {
        return 0;
    }
}

// ── 4. جلب عدد الإحالات ──────────────────────────────────────────────────────
async function getReferralCount(userId) {
    try {
        const snap = await db.collection('referrals')
            .where('referrerId', '==', userId).get();
        return snap.size;
    } catch {
        return 0;
    }
}

// ── 5. فتح لوحة الإحالة ──────────────────────────────────────────────────────
window.openReferralPanel = async function() {
    const currentUser = JSON.parse(localStorage.getItem('userSession'));
    if (!currentUser || currentUser.email === 'guest@jordan.com') {
        showReferralToast('🚫 سجّل دخولك أولاً لعرض رابط الإحالة', 'warning');
        return;
    }

    const userId = currentUser.email.replace(/\./g, '_');
    const referralLink = `${window.location.origin}${window.location.pathname}?ref=${userId}`;

    // جلب البيانات
    const [balance, refCount] = await Promise.all([
        getUserBalance(userId),
        getReferralCount(userId)
    ]);

    const existing = document.getElementById('referral-panel-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'referral-panel-overlay';
    overlay.style.cssText = `
        position:fixed; inset:0; background:rgba(0,0,0,0.6); z-index:9999;
        display:flex; align-items:center; justify-content:center;
        backdrop-filter:blur(4px); padding:20px;
    `;

    overlay.innerHTML = `
        <div style="
            background:var(--card-bg); border-radius:20px; padding:28px;
            max-width:460px; width:100%; direction:rtl;
            font-family:'Tajawal','Cairo',sans-serif;
            border:1px solid var(--border-color);
            max-height:90vh; overflow-y:auto;
        ">
            <!-- رأس اللوحة -->
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:22px;">
                <div>
                    <h3 style="margin:0; font-size:1.15rem; font-weight:800; color:var(--text-color);">
                        🤝 نظام الإحالة والعمولات
                    </h3>
                    <p style="margin:4px 0 0 0; font-size:0.82rem; color:var(--text-muted);">
                        شارك رابطك واجمع رصيداً من كل مستخدم جديد
                    </p>
                </div>
                <button onclick="document.getElementById('referral-panel-overlay').remove()" style="
                    background:none; border:none; font-size:1.5rem; cursor:pointer; color:var(--text-muted);
                ">×</button>
            </div>

            <!-- بطاقات الإحصاء -->
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; margin-bottom:22px;">
                <div style="
                    background:linear-gradient(135deg, #4f46e5, #7c3aed);
                    border-radius:14px; padding:16px; text-align:center;
                ">
                    <div style="font-size:1.8rem; font-weight:800; color:white;">${refCount}</div>
                    <div style="font-size:0.8rem; color:rgba(255,255,255,0.85); margin-top:3px;">إحالة مسجّلة</div>
                </div>
                <div style="
                    background:linear-gradient(135deg, #10b981, #059669);
                    border-radius:14px; padding:16px; text-align:center;
                ">
                    <div style="font-size:1.8rem; font-weight:800; color:white;">$${balance.toFixed(2)}</div>
                    <div style="font-size:0.8rem; color:rgba(255,255,255,0.85); margin-top:3px;">رصيدك الحالي</div>
                </div>
            </div>

            <!-- رابط الإحالة -->
            <div style="margin-bottom:18px;">
                <p style="font-size:0.88rem; font-weight:700; color:var(--text-color); margin:0 0 8px 0;">
                    🔗 رابط إحالتك الخاص
                </p>
                <div style="
                    display:flex; gap:8px; align-items:center;
                    background:var(--secondary-color); border-radius:10px;
                    border:1px solid var(--border-color); overflow:hidden;
                ">
                    <input id="referral-link-input" type="text" value="${referralLink}" readonly style="
                        flex:1; background:transparent; border:none; padding:11px 14px;
                        font-size:0.82rem; color:var(--text-muted); font-family:monospace;
                        direction:ltr; outline:none; min-width:0;
                    ">
                    <button onclick="copyReferralLink()" style="
                        background:linear-gradient(135deg, #4f46e5, #ec4899);
                        color:white; border:none; padding:11px 16px;
                        font-family:inherit; font-size:0.85rem; font-weight:700;
                        cursor:pointer; white-space:nowrap; flex-shrink:0;
                    ">📋 نسخ</button>
                </div>
            </div>

            <!-- كيف يعمل -->
            <div style="
                background:var(--secondary-color); border-radius:12px;
                padding:15px; margin-bottom:18px;
                border:1px solid var(--border-color);
            ">
                <p style="font-size:0.88rem; font-weight:700; color:var(--text-color); margin:0 0 10px 0;">
                    ⚙️ كيف يعمل النظام؟
                </p>
                <div style="display:flex; flex-direction:column; gap:8px;">
                    ${[
                        ['1', 'انسخ رابطك وشاركه مع أصدقائك أو على السوشال ميديا'],
                        ['2', 'لما أحد يسجّل عبر رابطك، توصلك إشعار فوري'],
                        ['3', 'الإدارة تراجع الإحالة وتضيف الرصيد يدوياً لحسابك'],
                        ['4', 'تقدر تطلب سحب رصيدك عبر CliQ أو PayPal في أي وقت'],
                    ].map(([n, t]) => `
                        <div style="display:flex; gap:10px; align-items:flex-start;">
                            <div style="
                                width:22px; height:22px; border-radius:50%; flex-shrink:0;
                                background:linear-gradient(135deg, #4f46e5, #ec4899);
                                color:white; font-size:0.75rem; font-weight:800;
                                display:flex; align-items:center; justify-content:center;
                                margin-top:1px;
                            ">${n}</div>
                            <p style="margin:0; font-size:0.85rem; color:var(--text-muted); line-height:1.5;">${t}</p>
                        </div>
                    `).join('')}
                </div>
            </div>

            <!-- طلب السحب -->
            ${balance > 0 ? `
            <div style="
                background:#f0fdf4; border:2px solid #86efac;
                border-radius:12px; padding:16px; margin-bottom:14px;
            ">
                <p style="font-size:0.9rem; font-weight:700; color:#166534; margin:0 0 12px 0;">
                    💸 طلب سحب رصيدك ($${balance.toFixed(2)})
                </p>
                <div style="display:flex; flex-direction:column; gap:8px;">
                    <select id="withdraw-method" style="
                        padding:9px 12px; border:1px solid #86efac; border-radius:8px;
                        font-family:inherit; font-size:0.88rem; background:white;
                        color:#166534;
                    ">
                        <option value="">اختر طريقة الاستلام</option>
                        <option value="cliq">🇯🇴 CliQ — تحويل فوري</option>
                        <option value="paypal">💳 PayPal</option>
                        <option value="bank">🏦 تحويل بنكي</option>
                    </select>
                    <input type="text" id="withdraw-account" placeholder="رقم الهاتف / إيميل PayPal / IBAN" style="
                        padding:9px 12px; border:1px solid #86efac; border-radius:8px;
                        font-family:inherit; font-size:0.88rem; background:white;
                        color:#166534;
                    ">
                    <button onclick="submitWithdrawRequest('${userId}', ${balance})" style="
                        background:linear-gradient(135deg, #10b981, #059669);
                        color:white; border:none; padding:10px;
                        border-radius:8px; font-family:inherit; font-size:0.9rem;
                        font-weight:700; cursor:pointer;
                    ">💸 إرسال طلب السحب</button>
                </div>
            </div>
            ` : `
            <div style="
                background:var(--secondary-color); border-radius:12px;
                padding:14px; text-align:center; margin-bottom:14px;
            ">
                <p style="margin:0; font-size:0.85rem; color:var(--text-muted);">
                    💡 رصيدك حالياً $0.00 — ابدأ بمشاركة رابطك لتجميع الرصيد!
                </p>
            </div>
            `}

            <!-- مشاركة سريعة -->
            <div style="display:flex; gap:8px;">
                <button onclick="shareOnWhatsApp('${encodeURIComponent(referralLink)}')" style="
                    flex:1; padding:10px; background:#25D366; color:white;
                    border:none; border-radius:10px; font-family:inherit;
                    font-size:0.85rem; font-weight:700; cursor:pointer;
                ">📲 واتساب</button>
                <button onclick="shareOnTwitter('${encodeURIComponent(referralLink)}')" style="
                    flex:1; padding:10px; background:#1DA1F2; color:white;
                    border:none; border-radius:10px; font-family:inherit;
                    font-size:0.85rem; font-weight:700; cursor:pointer;
                ">🐦 تويتر</button>
                <button onclick="shareOnLinkedIn('${encodeURIComponent(referralLink)}')" style="
                    flex:1; padding:10px; background:#0A66C2; color:white;
                    border:none; border-radius:10px; font-family:inherit;
                    font-size:0.85rem; font-weight:700; cursor:pointer;
                ">💼 LinkedIn</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
};

// ── 6. نسخ الرابط ────────────────────────────────────────────────────────────
window.copyReferralLink = function() {
    const input = document.getElementById('referral-link-input');
    if (!input) return;
    navigator.clipboard.writeText(input.value).then(() => {
        showReferralToast('✅ تم نسخ رابط الإحالة!', 'success');
    }).catch(() => {
        input.select();
        document.execCommand('copy');
        showReferralToast('✅ تم النسخ!', 'success');
    });
};

// ── 7. المشاركة على السوشال ──────────────────────────────────────────────────
window.shareOnWhatsApp = function(encodedLink) {
    const msg = encodeURIComponent('🇯🇴 انضم لمنصة مبدعين الأردن — أفضل مستقلين المملكة!\n');
    window.open(`https://wa.me/?text=${msg}${encodedLink}`, '_blank');
};

window.shareOnTwitter = function(encodedLink) {
    const msg = encodeURIComponent('🇯🇴 انضم لمنصة #مبدعين_الأردن — تواصل مع أفضل المستقلين وأنجز مشاريعك!\n');
    window.open(`https://twitter.com/intent/tweet?text=${msg}&url=${encodedLink}`, '_blank');
};

window.shareOnLinkedIn = function(encodedLink) {
    window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodedLink}`, '_blank');
};

// ── 8. تقديم طلب السحب ───────────────────────────────────────────────────────
window.submitWithdrawRequest = async function(userId, balance) {
    const method = document.getElementById('withdraw-method')?.value;
    const account = document.getElementById('withdraw-account')?.value?.trim();

    if (!method) {
        showReferralToast('⚠️ اختر طريقة الاستلام أولاً', 'warning');
        return;
    }
    if (!account) {
        showReferralToast('⚠️ أدخل بيانات الحساب', 'warning');
        return;
    }

    const btn = event.target;
    btn.disabled = true;
    btn.textContent = 'جاري الإرسال...';

    try {
        // تحقق من الرصيد الحالي مرة أخرى (حماية ضد التلاعب)
        const freshBalance = await getUserBalance(userId);
        if (freshBalance <= 0) {
            showReferralToast('❌ رصيدك 0 — لا يمكن طلب السحب', 'error');
            btn.disabled = false;
            btn.textContent = '💸 إرسال طلب السحب';
            return;
        }

        await db.collection('withdraw_requests').add({
            userId,
            amount: freshBalance,
            method,
            accountDetails: account,
            status: 'pending', // pending → approved → paid
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        });

        // إشعار للمسؤول
        await db.collection('notifications').add({
            toUserId: 'admin',
            type: 'withdraw_request',
            message: `💸 طلب سحب جديد: $${freshBalance.toFixed(2)} عبر ${method} — المستخدم: ${userId}`,
            userId,
            amount: freshBalance,
            read: false,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        });

        document.getElementById('referral-panel-overlay').remove();
        showReferralToast(`✅ تم إرسال طلب السحب بنجاح! الإدارة ستراجعه وتحوّل لك $${freshBalance.toFixed(2)} خلال 1-3 أيام عمل`, 'success');

    } catch (err) {
        showReferralToast('❌ خطأ: ' + err.message, 'error');
        btn.disabled = false;
        btn.textContent = '💸 إرسال طلب السحب';
    }
};

// ── 9. Toast الإشعارات ───────────────────────────────────────────────────────
window.showReferralToast = function(message, type = 'info') {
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
        padding:13px 18px; border-radius:12px;
        font-family:'Tajawal','Cairo',sans-serif;
        font-size:0.88rem; font-weight:600; max-width:340px;
        box-shadow:0 8px 24px rgba(0,0,0,0.12); direction:rtl;
    `;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.transition = 'opacity 0.3s';
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 5000);
};

// ── 10. تشغيل processReferral بعد selectUserRole (hook لـ app.js) ─────────────
// يعمل من خلال MutationObserver على login-overlay
(function hookReferralToLogin() {
    const observer = new MutationObserver(() => {
        const overlay = document.getElementById('login-overlay');
        if (overlay && overlay.style.display === 'none') {
            const user = JSON.parse(localStorage.getItem('userSession') || 'null');
            if (user && user.role && user.email !== 'guest@jordan.com') {
                window.processReferralAfterSignup(user.email, user.name || 'مستخدم جديد');
            }
            observer.disconnect();
        }
    });
    const target = document.getElementById('login-overlay');
    if (target) observer.observe(target, { attributes: true, attributeFilter: ['style'] });
})();
