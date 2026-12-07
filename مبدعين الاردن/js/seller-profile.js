// =========================================================================
// 🏪 محرك صفحة بروفايل البائع المتكامل
// =========================================================================

window.openSellerProfile = function(ownerEmail, ownerName) {
    const modal = document.getElementById('seller-profile-modal');
    if (!modal) return;

    // إعادة تعيين المحتوى وإظهار حالة التحميل
    document.getElementById('profile-body').innerHTML = `
        <div class="profile-loading">
            <div class="profile-spinner"></div>
            <p>جاري تحميل بيانات البائع...</p>
        </div>
    `;
    modal.style.display = 'flex';

    // جلب كل خدمات البائع من Firestore
    db.collection("gigs")
        .where("ownerEmail", "==", ownerEmail)
        .orderBy("createdAt", "desc")
        .get()
        .then((snapshot) => {
            const gigs = [];
            snapshot.forEach(doc => gigs.push({ id: doc.id, ...doc.data() }));
            renderSellerProfile(ownerEmail, ownerName, gigs);
        })
        .catch((err) => {
            // fallback: جلب من allGigs في الذاكرة إذا فشل Firestore
            if (typeof allGigs !== 'undefined') {
                const gigs = allGigs.filter(g => g.ownerEmail === ownerEmail || g.owner === ownerName);
                renderSellerProfile(ownerEmail, ownerName, gigs);
            } else {
                document.getElementById('profile-body').innerHTML = `
                    <p style="text-align:center; color:red; padding:2rem;">تعذّر تحميل بيانات البائع.</p>
                `;
            }
        });
};

function renderSellerProfile(ownerEmail, ownerName, gigs) {
    const avatarUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(ownerName)}`;

    // حساب إحصائيات البائع
    const totalReviews = gigs.reduce((sum, g) => sum + (g.reviews || 0), 0);
    const avgRating = gigs.length > 0
        ? (gigs.reduce((sum, g) => sum + (parseFloat(g.rating) || 5), 0) / gigs.length).toFixed(1)
        : '5.0';
    const minPrice = gigs.length > 0 ? Math.min(...gigs.map(g => g.price || 0)) : 0;
    const categories = [...new Set(gigs.map(g => g.category).filter(Boolean))];

    // التحقق إذا المستخدم الحالي هو نفس البائع
    const currentUser = JSON.parse(localStorage.getItem('userSession') || 'null');
    const isOwnProfile = currentUser && currentUser.email === ownerEmail;

    // بناء كروت الخدمات
    const gigsHtml = gigs.length === 0
        ? `<p class="profile-no-gigs">لا توجد خدمات منشورة بعد.</p>`
        : gigs.map(gig => {
            const gigImage = gig.image || "https://images.unsplash.com/photo-1499951360447-b19be8fe80f5?auto=format&fit=crop&w=400&q=80";
            return `
                <div class="profile-gig-card" onclick="closeProfileAndOpenGig('${gig.id}')">
                    <div class="profile-gig-img-wrap">
                        <img src="${gigImage}" alt="${escapeHtml(gig.title)}" class="profile-gig-img">
                        <span class="profile-gig-category">${escapeHtml(gig.category || '')}</span>
                    </div>
                    <div class="profile-gig-info">
                        <p class="profile-gig-title">${escapeHtml(gig.title)}</p>
                        <div class="profile-gig-meta">
                            <span class="profile-gig-rating">⭐ ${gig.rating || '5.0'} <small>(${gig.reviews || 0})</small></span>
                            <span class="profile-gig-price">$${gig.price}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

    // بناء شارات التخصصات
    const categoriesHtml = categories.map(cat =>
        `<span class="profile-skill-tag">${escapeHtml(cat)}</span>`
    ).join('');

    // جلب صورة المستخدم المخصصة إن وجدت
    const savedUser = JSON.parse(localStorage.getItem('userSession') || 'null');
    const customPicture = isOwnProfile && savedUser && savedUser.customPicture 
        ? savedUser.customPicture 
        : (isOwnProfile && savedUser && savedUser.picture ? savedUser.picture : avatarUrl);
    const displayName = isOwnProfile && savedUser && savedUser.customName 
        ? savedUser.customName 
        : ownerName;

    document.getElementById('profile-body').innerHTML = `
        <div class="profile-hero">
            <div class="profile-avatar-wrap" style="position:relative;">
                <img src="${customPicture}" alt="${escapeHtml(displayName)}" class="profile-avatar-img" id="profile-display-avatar" style="width:90px;height:90px;border-radius:50%;object-fit:cover;border:3px solid var(--primary-color);">
                <span class="profile-online-dot" title="متاح للعمل">●</span>
                ${isOwnProfile ? `
                    <label for="avatar-upload-input" title="تغيير الصورة" style="position:absolute;bottom:0;right:0;background:var(--primary-color);color:white;border-radius:50%;width:28px;height:28px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:0.9rem;box-shadow:0 2px 6px rgba(0,0,0,0.3);">📷</label>
                    <input type="file" id="avatar-upload-input" accept="image/*" style="display:none;">
                ` : ''}
            </div>
            <div class="profile-hero-info">
                ${isOwnProfile ? `
                    <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
                        <input type="text" id="edit-display-name" value="${escapeHtml(displayName)}" 
                            style="font-size:1.3rem;font-weight:700;font-family:'Cairo',sans-serif;border:none;border-bottom:2px dashed var(--primary-color);background:transparent;color:var(--text-color);outline:none;padding:2px 4px;max-width:220px;">
                        <button onclick="saveProfileChanges('${ownerEmail}')" 
                            style="background:var(--primary-color);color:white;border:none;border-radius:8px;padding:5px 12px;cursor:pointer;font-family:'Cairo',sans-serif;font-size:0.8rem;white-space:nowrap;">💾 حفظ</button>
                    </div>
                ` : `
                    <h2 class="profile-name">${escapeHtml(displayName)}</h2>
                `}
                <p class="profile-email">✉️ ${escapeHtml(ownerEmail)}</p>
                <div class="profile-skills">
                    ${categoriesHtml || '<span class="profile-skill-tag">مستقل</span>'}
                </div>
            </div>
        </div>

        <div class="profile-stats-bar">
            <div class="profile-stat">
                <span class="stat-value">${gigs.length}</span>
                <span class="stat-label">خدمة منشورة</span>
            </div>
            <div class="profile-stat">
                <span class="stat-value">⭐ ${avgRating}</span>
                <span class="stat-label">متوسط التقييم</span>
            </div>
            <div class="profile-stat">
                <span class="stat-value">${totalReviews}</span>
                <span class="stat-label">إجمالي التقييمات</span>
            </div>
            <div class="profile-stat">
                <span class="stat-value">من $${minPrice}</span>
                <span class="stat-label">أدنى سعر</span>
            </div>
        </div>

        <div class="profile-actions">
            ${!isOwnProfile ? `
                <button class="btn-profile-chat" onclick="startChatFromProfile('${ownerEmail}', '${escapeHtml(ownerName)}')">
                    💬 مراسلة مباشرة
                </button>
            ` : `
                <div class="profile-own-badge">👤 هذا ملفك الشخصي — يمكنك تعديل اسمك وصورتك</div>
            `}
        </div>

        <div class="profile-gigs-section">
            <h3 class="profile-section-title">💼 الخدمات المتاحة (${gigs.length})</h3>
            <div class="profile-gigs-grid">
                ${gigsHtml}
            </div>
        </div>
    `;

    // تفعيل رفع الصورة الشخصية
    if (isOwnProfile) {
        const avatarInput = document.getElementById('avatar-upload-input');
        if (avatarInput) {
            avatarInput.addEventListener('change', function() {
                const file = this.files[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = function(e) {
                    const base64 = e.target.result;
                    document.getElementById('profile-display-avatar').src = base64;
                    const userObj = JSON.parse(localStorage.getItem('userSession'));
                    userObj.customPicture = base64;
                    localStorage.setItem('userSession', JSON.stringify(userObj));
                    // تحديث الصورة في الـ navbar
                    const navAvatar = document.querySelector('.user-widget-avatar');
                    if (navAvatar) navAvatar.src = base64;
                    alert('✅ تم تحديث صورتك الشخصية بنجاح!');
                };
                reader.readAsDataURL(file);
            });
        }
    }
}

// فتح خدمة محددة بعد إغلاق البروفايل
window.closeProfileAndOpenGig = function(gigId) {
    document.getElementById('seller-profile-modal').style.display = 'none';
    if (typeof openGigDetails === 'function') {
        openGigDetails(gigId);
    }
};

// بدء محادثة من البروفايل
window.startChatFromProfile = function(email, name) {
    document.getElementById('seller-profile-modal').style.display = 'none';
    if (typeof initiateChatSession === 'function') {
        initiateChatSession(email, name);
    }
};

// حفظ تعديلات البروفايل (الاسم المخصص)
window.saveProfileChanges = function(ownerEmail) {
    const nameInput = document.getElementById('edit-display-name');
    if (!nameInput) return;
    const newName = nameInput.value.trim();
    if (!newName) { alert('⚠️ لا يمكن ترك الاسم فارغاً!'); return; }

    const userObj = JSON.parse(localStorage.getItem('userSession'));
    if (!userObj || userObj.email !== ownerEmail) return;

    userObj.customName = newName;
    localStorage.setItem('userSession', JSON.stringify(userObj));

    // تحديث الاسم في الـ navbar
    const navName = document.querySelector('.user-widget-name');
    if (navName) navName.textContent = newName;

    alert('✅ تم حفظ اسمك الجديد بنجاح!');
};

// تهيئة زر الإغلاق
document.addEventListener('DOMContentLoaded', () => {
    const closeBtn = document.getElementById('close-profile-modal-btn');
    const modal = document.getElementById('seller-profile-modal');
    if (closeBtn) closeBtn.addEventListener('click', () => modal.style.display = 'none');
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.style.display = 'none';
        });
    }
});
