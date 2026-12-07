// =========================================================================
// ⭐ نظام التقييم الحقيقي + 🔗 مشاركة الخدمة
// =========================================================================

// ─── 1. مشاركة الخدمة — رابط مباشر ───────────────────────────────────────

window.shareGig = function(gigId, event) {
    if (event) event.stopPropagation();

    const url = new URL(window.location.href);
    url.searchParams.set('gig', gigId);
    const shareUrl = url.toString();

    if (navigator.share) {
        navigator.share({
            title: 'خدمة على Jordan Creatives',
            url: shareUrl
        }).catch(() => copyShareUrl(shareUrl));
    } else {
        copyShareUrl(shareUrl);
    }
};

function copyShareUrl(url) {
    navigator.clipboard.writeText(url).then(() => {
        showToast('📋 تم نسخ رابط الخدمة!');
    }).catch(() => {
        prompt('انسخ الرابط التالي:', url);
    });
}

function showToast(msg) {
    let toast = document.getElementById('share-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'share-toast';
        toast.style.cssText = `
            position: fixed;
            bottom: 30px;
            left: 50%;
            transform: translateX(-50%) translateY(100px);
            background: #1dbf73;
            color: #fff;
            padding: 12px 28px;
            border-radius: 30px;
            font-size: 0.95rem;
            font-family: 'Cairo', sans-serif;
            z-index: 9999;
            box-shadow: 0 4px 20px rgba(0,0,0,0.2);
            transition: transform 0.3s ease, opacity 0.3s ease;
            opacity: 0;
        `;
        document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.style.transform = 'translateX(-50%) translateY(0)';
    toast.style.opacity = '1';
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
        toast.style.transform = 'translateX(-50%) translateY(100px)';
        toast.style.opacity = '0';
    }, 2800);
}

// فتح الخدمة مباشرةً إذا كان الرابط يحتوي ?gig=...
document.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(window.location.search);
    const gigIdFromUrl = params.get('gig');
    if (gigIdFromUrl) {
        // ننتظر تحميل البيانات من Firestore ثم نفتح الكرت
        let attempts = 0;
        const tryOpen = setInterval(() => {
            attempts++;
            if (typeof allGigs !== 'undefined' && allGigs.length > 0) {
                clearInterval(tryOpen);
                if (typeof openGigDetails === 'function') {
                    openGigDetails(gigIdFromUrl);
                }
            }
            if (attempts > 30) clearInterval(tryOpen); // توقف بعد 6 ثوانٍ
        }, 200);
    }
});


// ─── 2. نظام التقييم الحقيقي ──────────────────────────────────────────────

/**
 * يُعرض عند فتح تفاصيل الخدمة — يضيف واجهة النجوم التفاعلية
 * يُستدعى من openGigDetails في fetch-creatives.js
 */
window.renderRatingWidget = function(gigId, currentRating, totalReviews) {
    const currentUser = JSON.parse(localStorage.getItem('userSession') || 'null');
    if (!currentUser || currentUser.email === 'guest@jordan.com') return '';

    const userRatingKey = `rated_${gigId}_${currentUser.email.replace(/\./g, '_')}`;
    const alreadyRated  = localStorage.getItem(userRatingKey);

    if (alreadyRated) {
        return `
            <div class="rating-widget rated">
                <p style="color:var(--primary-color); font-size:0.9rem;">✅ قيّمت هذه الخدمة بـ ${alreadyRated} نجوم</p>
            </div>`;
    }

    return `
        <div class="rating-widget" id="rating-widget-${gigId}">
            <p style="font-size:0.88rem; color:gray; margin-bottom:6px;">قيّم هذه الخدمة:</p>
            <div class="stars-row" id="stars-${gigId}">
                ${[1,2,3,4,5].map(i => `
                    <span class="star-btn" 
                          data-value="${i}"
                          onmouseenter="highlightStars('${gigId}', ${i})"
                          onmouseleave="resetStars('${gigId}')"
                          onclick="submitRating('${gigId}', ${i})">☆</span>
                `).join('')}
            </div>
        </div>`;
};

window.highlightStars = function(gigId, value) {
    document.querySelectorAll(`#stars-${gigId} .star-btn`).forEach(s => {
        s.textContent = parseInt(s.dataset.value) <= value ? '★' : '☆';
        s.style.color   = parseInt(s.dataset.value) <= value ? '#f5a623' : '#ccc';
    });
};

window.resetStars = function(gigId) {
    document.querySelectorAll(`#stars-${gigId} .star-btn`).forEach(s => {
        s.textContent = '☆';
        s.style.color = '#ccc';
    });
};

window.submitRating = function(gigId, value) {
    const currentUser = JSON.parse(localStorage.getItem('userSession') || 'null');
    if (!currentUser || currentUser.email === 'guest@jordan.com') {
        alert('🚫 يرجى تسجيل الدخول بحساب Google للتقييم!');
        return;
    }

    const userRatingKey = `rated_${gigId}_${currentUser.email.replace(/\./g, '_')}`;

    // حفظ تقييم المستخدم في Firestore تحت subcollection ratings
    db.collection('gigs').doc(gigId).collection('ratings').doc(currentUser.email.replace(/\./g, '_')).set({
        rating: value,
        userEmail: currentUser.email,
        userName: currentUser.name,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
    }).then(() => {
        // احسب المتوسط الجديد من كل التقييمات
        return db.collection('gigs').doc(gigId).collection('ratings').get();
    }).then(snapshot => {
        const ratings = [];
        snapshot.forEach(doc => ratings.push(doc.data().rating));
        const avg = (ratings.reduce((a,b) => a+b, 0) / ratings.length).toFixed(1);
        const count = ratings.length;

        // حدّث حقلَي rating و reviews في مستند الخدمة
        return db.collection('gigs').doc(gigId).update({
            rating: parseFloat(avg),
            reviews: count
        }).then(() => ({ avg, count }));
    }).then(({ avg, count }) => {
        // حفظ محلي لمنع التقييم مرتين
        localStorage.setItem(userRatingKey, value);

        // تحديث واجهة بطاقة الخدمة مباشرةً
        const widget = document.getElementById(`rating-widget-${gigId}`);
        if (widget) {
            widget.outerHTML = `
                <div class="rating-widget rated">
                    <p style="color:var(--primary-color); font-size:0.9rem;">✅ شكراً! قيّمت هذه الخدمة بـ ${value} نجوم</p>
                </div>`;
        }

        // تحديث عرض التقييم في الـ modal
        const ratingDisplay = document.querySelector('.detail-rating');
        if (ratingDisplay) ratingDisplay.textContent = `⭐ ${avg} (${count} تقييم)`;

        showToast(`⭐ تم إرسال تقييمك (${value}/5) بنجاح!`);
    }).catch(err => {
        console.error('خطأ في التقييم:', err);
        alert('حدث خطأ أثناء حفظ التقييم، حاول مجدداً.');
    });
};
