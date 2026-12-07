document.addEventListener('DOMContentLoaded', () => {
    // 1. محرك تفعيل الوضع الليلي والمضيء الأساسي
    const themeToggleBtn = document.getElementById('theme-toggle');
    const body = document.documentElement;
    
    const currentTheme = localStorage.getItem('theme');
    if (currentTheme === 'dark') {
        body.setAttribute('data-theme', 'dark');
        if(themeToggleBtn) themeToggleBtn.textContent = '☀️ وضع مضيء';
    }

    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', () => {
            if (body.getAttribute('data-theme') === 'dark') {
                body.removeAttribute('data-theme');
                localStorage.setItem('theme', 'light');
                themeToggleBtn.textContent = '🌙 وضع ليلي';
            } else {
                body.setAttribute('data-theme', 'dark');
                localStorage.setItem('theme', 'dark');
                themeToggleBtn.textContent = '☀️ وضع مضيء';
            }
        });
    }

    // 2. ملاحظة: نموذج إضافة المشروع يُعالج في projects-bidding.js

    // 3. زر تبديل الرتبة السريع (تم نقله هنا ليعمل بسلاسة دون تعليق)
    const switchRoleBtn = document.getElementById('switch-role-btn');
    if (switchRoleBtn) {
        switchRoleBtn.addEventListener('click', () => {
            const savedUser = localStorage.getItem('userSession');
            if (!savedUser) return alert("الرجاء تسجيل الدخول أولاً!");

            const userObj = JSON.parse(savedUser);
            if(userObj.email === "guest@jordan.com") {
                alert("⚠️ حساب الضيف لا يدعم التبديل لبائع. يرجى الدخول بحساب Google أولاً!");
                return;
            }
            
            // تبديل الدور وحفظه في الـ LocalStorage
            userObj.role = userObj.role === 'buyer' ? 'seller' : 'buyer';
            localStorage.setItem('userSession', JSON.stringify(userObj));
            
            applyRolePermissions(userObj);
            renderUserProfile(userObj);
            
            // عمل تحديث لضمان مزامنة حالة الأزرار في الملفات الأخرى
            location.reload();
        });
    }

    // 4. تفعيل منظومة توزيع الصلاحيات والتحقق عند بدء الصفحة
    initAuthSystem();

    // ═══════════════════════════════════════════════════════════════════════════
    // 🤖 محرك روبوت محادثة Gemini API المباشر (مجاني بالكامل بدون Blaze)
    // ═══════════════════════════════════════════════════════════════════════════
    initGeminiChatbot();
});

// ═══════════════════════════════════════════════════════════════════════════
// 🌐 الدوال العامة والمنظومة الأمنية (خارج الـ DOMContentLoaded لتكون Global)
// ═══════════════════════════════════════════════════════════════════════════

function initGeminiChatbot() {
    const chatContainer = document.getElementById("chat-container");
    const toggleChatBtn = document.getElementById("toggle-chat-btn");
    const closeChat = document.getElementById("close-chat");
    const chatInput = document.getElementById("chat-input");
    const sendBtn = document.getElementById("send-btn");
    const chatOutput = document.getElementById("chat-output");

    // التحقق من وجود عناصر واجهة البوت قبل التشغيل لضمان عدم حدوث خطأ
    if (!toggleChatBtn || !chatContainer) return;

    // وضع المفتاح السري المباشر لنموذج Gemini 2.5 Flash للتجربة المحلية المجانية
    const apiKey = "AQ.Ab8RN6LIwhpJopduMW7_HXF9TuWZ8qowltdvA4m8uT3xa6WOLQ";
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    // إظهار صندوق المحادثة وإخفاء الزر العائم
    toggleChatBtn.addEventListener("click", () => {
        chatContainer.style.display = "flex";
        toggleChatBtn.style.display = "none";
    });

    // إغلاق صندوق المحادثة وإعادة إظهار الزر العائم
    if (closeChat) {
        closeChat.addEventListener("click", () => {
            chatContainer.style.display = "none";
            toggleChatBtn.style.display = "flex";
        });
    }

    // دالة معالجة وإرسال الرسائل
    async function handleSendMessage() {
        const message = chatInput.value.trim();
        if (!message) return;

        // 1. عرض رسالة المستخدم في الشاشة
        if (chatOutput) {
            chatOutput.innerHTML += `<div style="align-self: flex-end; background: #e1ffeb; padding: 8px 12px; border-radius: 8px; max-width: 80%; margin-bottom: 5px;"><b>أنت:</b> ${message}</div>`;
            chatOutput.scrollTop = chatOutput.scrollHeight;
        }
        chatInput.value = "";

        // 2. إظهار مؤشر الانتظار (جاري التفكير)
        const loadingDiv = document.createElement("div");
        loadingDiv.id = "gemini-loading";
        loadingDiv.style.alignSelf = "flex-start";
        loadingDiv.style.color = "#666";
        loadingDiv.style.marginBottom = "5px";
        loadingDiv.innerHTML = "<i>جاري التفكير...</i>";
        if (chatOutput) {
            chatOutput.appendChild(loadingDiv);
            chatOutput.scrollTop = chatOutput.scrollHeight;
        }

        // تجهيز بيانات الطلب المباشر لهيكلية Google API
        const requestBody = {
            contents: [{ parts: [{ text: message }] }],
            systemInstruction: {
                parts: [{ text: "أنت مساعد ذكي ولطيف لمنصة 'مبدعين الأردن'، وهي منصة تجمع المبدعين والمستقلين الأردنيين بأصحاب المشاريع. أجب باختصار، وقدم الدعم باللهجة الأردنية الودية أو العربية الفصحى المبسطة." }]
            }
        };

        try {
            // 3. إرسال طلب POST المباشر إلى سيرفرات جوجل للذكاء الاصطناعي
            const response = await fetch(geminiUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(requestBody)
            });

            const data = await response.json();
            
            // إزالة مؤشر الانتظار
            const currentLoading = document.getElementById("gemini-loading");
            if (currentLoading) currentLoading.remove();

            // 4. استخراج نص الرد وعرضه
            if (data.candidates && data.candidates[0].content.parts[0].text) {
                const replyText = data.candidates[0].content.parts[0].text;
                if (chatOutput) {
                    chatOutput.innerHTML += `<div style="align-self: flex-start; background: #e8f0fe; padding: 8px 12px; border-radius: 8px; max-width: 80%; color: #004085; margin-bottom: 5px;"><b>المساعد:</b> ${replyText}</div>`;
                }
            } else {
                if (chatOutput) chatOutput.innerHTML += `<div style="align-self: flex-start; color: red; margin-bottom: 5px;"><b>خطأ:</b> لم أتمكن من معالجة الرد.</div>`;
            }
        } catch (error) {
            console.error("حدث خطأ أثناء الاتصال بالخادم الذكي:", error);
            const currentLoading = document.getElementById("gemini-loading");
            if (currentLoading) currentLoading.remove();
            if (chatOutput) chatOutput.innerHTML += `<div style="align-self: flex-start; color: red; margin-bottom: 5px;"><b>خطأ:</b> مشكلة في الاتصال بالذكاء الاصطناعي.</div>`;
        }

        if (chatOutput) chatOutput.scrollTop = chatOutput.scrollHeight;
    }

    // ربط الأزرار والضغط على زر Enter لتشغيل الإرسال
    if (sendBtn) sendBtn.addEventListener("click", handleSendMessage);
    if (chatInput) {
        chatInput.addEventListener("keypress", (e) => {
            if (e.key === "Enter") handleSendMessage();
        });
    }
}

function initAuthSystem() {
    const loginOverlay = document.getElementById('login-overlay');
    const guestBtn = document.getElementById('guest-login-btn');
    const savedUser = localStorage.getItem('userSession');

    if (savedUser) {
        const userObj = JSON.parse(savedUser);
        if (userObj.role) {
            if (loginOverlay) loginOverlay.style.display = 'none';
            applyRolePermissions(userObj);
            renderUserProfile(userObj);
            if (typeof window.syncUserInbox === 'function') window.syncUserInbox();
        } else {
            if (document.getElementById('auth-step-1')) document.getElementById('auth-step-1').style.display = 'none';
            if (document.getElementById('auth-step-2')) document.getElementById('auth-step-2').style.display = 'block';
        }
    } else {
        if (loginOverlay) loginOverlay.style.display = 'flex';
        if (document.getElementById('auth-step-1')) document.getElementById('auth-step-1').style.display = 'block';
        if (document.getElementById('auth-step-2')) document.getElementById('auth-step-2').style.display = 'none';
    }

    if (guestBtn) {
        guestBtn.addEventListener('click', () => {
            const guestUser = {
                name: "زائر المنصة",
                email: "guest@jordan.com",
                picture: "https://api.dicebear.com/7.x/avataaars/svg?seed=guest",
                role: "buyer"
            };
            localStorage.setItem('userSession', JSON.stringify(guestUser));
            if (loginOverlay) loginOverlay.style.display = 'none';
            applyRolePermissions(guestUser);
            renderUserProfile(guestUser);
            if (typeof window.syncUserInbox === 'function') window.syncUserInbox();
            alert("👋 أهلاً بك كضيف! يمكنك التصفح والمراسلة، ولنشر الخدمات يرجى استخدام حساب Google.");
        });
    }

    // تهيئة محاكي الدخول بحساب جوجل
    setTimeout(() => {
        if (typeof google !== 'undefined') {
            google.accounts.id.initialize({
                client_id: "208422593318-5m04m9bm72f1rc4ckb2fh0bmg8nm0l0m.apps.googleusercontent.com", 
                callback: handleGoogleAuthSuccess
            });
            const googleBtnContainer = document.getElementById("google-login-btn");
            if (googleBtnContainer) {
                google.accounts.id.renderButton(
                    googleBtnContainer,
                    { theme: "outline", size: "large", text: "signin_with" }
                );
            }
        }
    }, 1000);
}

function handleGoogleAuthSuccess(response) {
    try {
        const base64Url = response.credential.split('.')[1];
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
        const googleProfile = JSON.parse(window.atob(base64));

        const verifiedUser = {
            name: googleProfile.name,
            picture: googleProfile.picture,
            email: googleProfile.email,
            role: null
        };

        localStorage.setItem('userSession', JSON.stringify(verifiedUser));
        if (document.getElementById('auth-step-1')) document.getElementById('auth-step-1').style.display = 'none';
        if (document.getElementById('auth-step-2')) document.getElementById('auth-step-2').style.display = 'block';
    } catch (error) {
        console.error("خطأ تسجيل قوقل:", error);
    }
}

// دالة اختيار الرتبة وحفظها بالجلسة
window.selectUserRole = function(role) {
    const savedUser = localStorage.getItem('userSession');
    if (!savedUser) return;

    const userObj = JSON.parse(savedUser);
    userObj.role = role;

    localStorage.setItem('userSession', JSON.stringify(userObj));
    if (document.getElementById('login-overlay')) document.getElementById('login-overlay').style.display = 'none';
    
    applyRolePermissions(userObj);
    renderUserProfile(userObj);
    
    if (typeof window.syncUserInbox === 'function') {
        window.syncUserInbox();
    }
    
    alert(`🎯 تم تفعيل حسابك كـ ${role === 'buyer' ? 'مشتري للخدمات' : 'بائع ومستقل'} بنجاح!`);
}

// تطبيق شروط الواجهة بناءً على الرتبة المحددة
function applyRolePermissions(userObj) {
    const addGigBtn = document.getElementById('open-form-btn');
    const roleBadge = document.getElementById('global-role-badge');
    const heroTitle = document.getElementById('hero-title');

    if (userObj.role === 'seller') {
        if (addGigBtn) addGigBtn.style.display = 'inline-block'; // يظهر زر إضافة خدمة للبائع
        if (roleBadge) { roleBadge.textContent = "حساب بائع/مستقل"; roleBadge.className = "role-badge seller-badge"; }
        if (heroTitle) heroTitle.textContent = "أدر خدماتك وتواصل مع المشترين لإنجاز المشاريع";
    } else {
        if (addGigBtn) addGigBtn.style.display = 'none'; // يختفي زر إضافة خدمة للمشتري
        if (roleBadge) { roleBadge.textContent = "حساب مشتري"; roleBadge.className = "role-badge buyer-badge"; }
        if (heroTitle) heroTitle.textContent = "أنجز أعمالك ومشاريعك عبر أفضل مستقلين الأردن";
    }
}

function renderUserProfile(userObj) {
    const userWidget = document.getElementById('user-profile-widget');
    if (!userWidget) return;

    // استخدام الصورة والاسم المخصصَين إن وجدا
    const displayPicture = userObj.customPicture || userObj.picture;
    const displayName    = userObj.customName    || userObj.name;

    userWidget.innerHTML = `
        <img src="${displayPicture}" alt="${displayName}" class="user-widget-avatar" 
             style="cursor:pointer; border: 2px solid transparent; transition: 0.2s;"
             title="انقر لعرض ملفك الشخصي"
             onclick="openOwnProfile()">
        <div style="display: flex; flex-direction: column; align-items: flex-start;">
            <span class="user-widget-name">${displayName}</span>
            <button class="btn-logout" onclick="logoutUser()">🚪 خروج</button>
        </div>
    `;
}

// فتح البروفايل الشخصي مباشرة من الـ navbar
window.openOwnProfile = function() {
    const userObj = JSON.parse(localStorage.getItem('userSession') || 'null');
    if (!userObj || !userObj.email) return;
    if (typeof openSellerProfile === 'function') {
        const displayName = userObj.customName || userObj.name;
        openSellerProfile(userObj.email, displayName);
    }
};

window.logoutUser = function() {
    if (confirm("هل تريد تسجيل الخروج والعودة لشاشة الدخول؟")) {
        localStorage.removeItem('userSession');
        location.reload();
    }
}