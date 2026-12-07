// 🟢 تهيئة لوحة تحكم وقاعدة بيانات Firebase Firestore بالأكواد الحية
const firebaseConfig = {
    apiKey: "AIzaSyDnEEKRZ3JIesJJqkpn1Kb6rS8QqQLO9uk",
    authDomain: "jordan-creatives.firebaseapp.com",
    projectId: "jordan-creatives",
    storageBucket: "jordan-creatives.appspot.com",
    messagingSenderId: "123456789012",
    appId: "1:123456789012:web:abcdef123456"
};

firebase.initializeApp(firebaseConfig);

// ✅ الحل الجذري: تعريف قاعدة البيانات أولاً لضمان عدم تأثرها بأي أخطاء لاحقة
const db = firebase.firestore();

// ✅ حماية الموقع من الانهيار بتغليف Analytics داخل Try-Catch
let analytics;
try {
    analytics = firebase.analytics();
} catch (error) {
    console.warn("⚠️ تم تجاوز خطأ Analytics، الموقع سيستمر بالعمل بشكل طبيعي:", error);
}

let allGigs = [];
let isAdminMode = false;
let currentPriceFilter = 'all';
let currentCategoryFilter = 'all';
let activeChatListener = null;
let activePublicChatListener = null; // للمتابعة الحية للشات العام
let currentChatId = null;
let wishlist = JSON.parse(localStorage.getItem('wishlist')) || [];

function loadGigs() {
    const container = document.getElementById('gigs-container');
    const searchBar = document.getElementById('search-bar');
    
    db.collection("gigs").orderBy("createdAt", "desc").onSnapshot((snapshot) => {
        allGigs = [];
        snapshot.forEach((doc) => {
            allGigs.push({ id: doc.id, ...doc.data() });
        });
        applyFiltersAndRender();
    }, (error) => {
        console.error("فشل الاتصال بـ Firestore:", error);
        if (container) container.innerHTML = `<p style='text-align:center; color:red;'>خطأ في الاتصال بقاعدة البيانات الحية.</p>`;
    });

    if (searchBar) {
        searchBar.addEventListener('input', () => applyFiltersAndRender());
    }

    setupModalsAndInboxUI();
    setupPublicChatUI(); // تفعيل واجهة الشات العام الجديد
    window.syncUserInbox();
}

function applyFiltersAndRender() {
    const searchBar = document.getElementById('search-bar');
    const searchTerm = searchBar ? searchBar.value.toLowerCase().trim() : '';

    const filtered = allGigs.filter(gig => {
        const matchesSearch = gig.title.toLowerCase().includes(searchTerm) || 
                              gig.owner.toLowerCase().includes(searchTerm) || 
                              gig.category.toLowerCase().includes(searchTerm);
        
        let matchesPrice = true;
        if (currentPriceFilter === 'under-50') matchesPrice = gig.price < 50;
        else if (currentPriceFilter === '50-150') matchesPrice = gig.price >= 50 && gig.price <= 150;
        else if (currentPriceFilter === 'above-150') matchesPrice = gig.price > 150;

        let matchesCategory = true;
        if (currentCategoryFilter !== 'all') matchesCategory = gig.category === currentCategoryFilter;

        return matchesSearch && matchesPrice && matchesCategory;
    });

    displayGigs(filtered);
    displayTopGigs();
}

window.filterByPrice = function(range, buttonElement) {
    currentPriceFilter = range;
    document.querySelectorAll('.btn-price-filter').forEach(btn => btn.classList.remove('active'));
    buttonElement.classList.add('active');
    applyFiltersAndRender();
}

window.filterByCategory = function(category) {
    currentCategoryFilter = category;
    applyFiltersAndRender();
}

window.toggleWishlist = function(id, event) {
    event.stopPropagation();
    const index = wishlist.indexOf(id);
    if (index > -1) wishlist.splice(index, 1);
    else wishlist.push(id);
    localStorage.setItem('wishlist', JSON.stringify(wishlist));
    applyFiltersAndRender();
}

// 🟢 فتح تفاصيل الخدمة (المحدثة لتدعم المعرض المتعدد وروابط الأعمال)
window.openGigDetails = function(id) {
    const gig = allGigs.find(g => g.id === id);
    if (!gig) return;

    const modal = document.getElementById('gig-detail-modal');
    const body = document.getElementById('gig-detail-body');
    const ownerAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(gig.owner)}`;

    let galleryHtml = "";
    if (gig.images && gig.images.length > 0) {
        galleryHtml = `<div class="gig-detail-gallery" style="display: grid; grid-template-columns: ${gig.images.length > 1 ? '1fr 1fr' : '1fr'}; gap: 10px; margin-bottom: 20px;">`;
        gig.images.forEach((img, index) => {
            galleryHtml += `<img src="${img}" style="width:100%; height:220px; object-fit:cover; border-radius:12px; border: 1px solid var(--border-color); cursor:pointer;" alt="لقطة شاشة ${index+1}" onclick="window.open('${img}', '_blank')">`;
        });
        galleryHtml += `</div>`;
    } else {
        const fallbackImg = gig.image || "https://images.unsplash.com/photo-1499951360447-b19be8fe80f5?auto=format&fit=crop&w=600&q=80";
        galleryHtml = `<img src="${fallbackImg}" class="detail-main-image" style="width:100%; height:280px; border-radius:12px; margin-bottom:20px; object-fit:cover;">`;
    }

    let linksHtml = "";
    if (gig.links && gig.links.length > 0) {
        linksHtml = `<div class="project-live-links" style="background: rgba(29, 191, 115, 0.06); border: 1px dashed #1dbf73; padding: 15px; border-radius: 10px; margin: 15px 0;">
            <h4 style="margin-top:0; color:#1dbf73; font-family:'Cairo',sans-serif; display:flex; align-items:center; gap:6px;">🎮 روابط تشغيل ومعاينة حية للعمل:</h4>
            <div style="display: flex; flex-wrap: wrap; gap: 10px;">`;
        gig.links.forEach(lnk => {
            linksHtml += `<a href="${lnk.url}" target="_blank" style="background: #1dbf73; color: white; padding: 8px 16px; border-radius: 6px; text-decoration: none; font-size: 0.9rem; font-weight: bold; font-family: 'Cairo', sans-serif; display: inline-flex; align-items: center; gap: 6px; transition: 0.2s;">
                🚀 ${escapeHtml(lnk.title)} ↗
            </a>`;
        });
        linksHtml += `</div></div>`;
    }

    body.innerHTML = `
        <div class="detail-header">
            <span class="detail-category">📂 ${gig.category}</span>
            <h2>${gig.title}</h2>
            <div class="detail-owner-strip" style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
                <img src="${ownerAvatar}" class="gig-owner-avatar">
                <strong class="seller-link" onclick="document.getElementById('gig-detail-modal').style.display='none'; openSellerProfile('${gig.ownerEmail}', '${gig.owner}')" style="cursor:pointer;">${gig.owner} <small style="color:var(--primary-color);font-size:0.75rem;">● عرض الملف الشخصي</small></strong>
                
                ${renderDeveloperBadges(gig)}
                
                <span class="detail-rating">⭐ ${gig.rating || "5.0"} (${gig.reviews || 0} تقييم)</span>
            </div>
        </div>
        <div class="detail-grid">
            <div class="detail-main-content">
                ${galleryHtml}
                <h4>📄 تفاصيل وبنود العمل المتاحة:</h4>
                <p class="detail-description" style="white-space: pre-line;">${gig.desc || "تفاصيل الخدمة غير محددة بدقة، يرجى بدء محادثة للاتفاق على التسليم وبنود المشروع الفنية."}</p>
                ${linksHtml}
            </div>
            <div class="detail-sidebar">
                <div class="price-card">
                    <span class="price-card-label">تكلفة الخدمة البدئية</span>
                    <h3 class="price-card-amount">$${gig.price}</h3>
                    <p class="price-card-note">🔐 ضمان وحماية دفع عبر وسيط المنصة</p>
                    <hr>
                    <h4>💬 مناقشة فكرة المشروع والميزانية:</h4>
                    <button class="btn-submit" style="width:100%; margin-top:10px; background-color:#1dbf73;" onclick="initiateChatSession('${gig.ownerEmail}', '${gig.owner}')">
                        💬 مراسلة فورية والاتفاق
                    </button>
                    <button class="btn-share-gig" onclick="shareGig('${gig.id}', event)" style="width:100%; margin-top:10px; padding:10px; border:2px solid var(--primary-color, #1dbf73); background:transparent; color:var(--primary-color, #1dbf73); border-radius:8px; font-family:'Cairo',sans-serif; font-size:0.95rem; cursor:pointer; display:flex; align-items:center; justify-content:center; gap:6px;">
                        🔗 مشاركة الخدمة
                    </button>
                    <hr style="margin:14px 0;">
                    ${typeof window.renderRatingWidget === 'function' ? window.renderRatingWidget(gig.id, gig.rating, gig.reviews) : ''}
                </div>
            </div>
        </div>
    `;
    modal.style.display = 'flex';
}

function displayTopGigs() {
    const topContainer = document.getElementById('top-gigs-container');
    if (!topContainer) return;
    topContainer.innerHTML = '';
    const topGigs = [...allGigs].sort((a, b) => b.rating - a.rating).slice(0, 3);
    renderCardsIntoContainer(topGigs, topContainer, true);
}

function displayGigs(gigsArray) {
    const container = document.getElementById('gigs-container');
    if (!container) return;
    container.innerHTML = ''; 
    if (gigsArray.length === 0) {
        container.innerHTML = `<p style="text-align:center; grid-column:1/-1; padding:2rem; color:gray;">لا توجد خدمات تطابق تصفيتك الحالية...</p>`;
        return;
    }
    renderCardsIntoContainer(gigsArray, container, false);
}

function renderCardsIntoContainer(gigsArray, container, isTopSection) {
    gigsArray.forEach(gig => {
        const card = document.createElement('div');
        card.className = 'gig-card';
        card.setAttribute('onclick', `openGigDetails('${gig.id}')`);
        
        const ownerAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(gig.owner)}`;
        const gigImage = gig.image || "https://images.unsplash.com/photo-1499951360447-b19be8fe80f5?auto=format&fit=crop&w=600&q=80";
        const isWishlisted = wishlist.includes(gig.id);

        card.innerHTML = `
            <div class="gig-image-wrapper">
                <img src="${gigImage}" class="gig-image">
                <button class="${isWishlisted ? 'wishlist-icon active' : 'wishlist-icon'}" onclick="toggleWishlist('${gig.id}', event)">${isWishlisted ? '❤️' : '🤍'}</button>
                ${isTopSection ? '<span class="top-badge">🔥 متميز</span>' : ''}
            </div>
            <div class="gig-content">
                <div class="gig-owner-info">
                    <img src="${ownerAvatar}" class="gig-owner-avatar">
                    <span class="gig-owner-name seller-link" onclick="event.stopPropagation(); openSellerProfile('${gig.ownerEmail}', '${gig.owner}')" title="عرض ملف البائع">${gig.owner} <small style="color:var(--primary-color);font-size:0.7rem;">↗</small></span>
                    
                    ${renderDeveloperBadges(gig)} 
                    
                </div>
                <h3 class="gig-title">${gig.title}</h3>
                <div class="gig-footer">
                    <div class="gig-rating">⭐ ${gig.rating || "5.0"} <span>(${gig.reviews || 0})</span></div>
                    <div style="display:flex; align-items:center; gap:6px;">
                        <button class="btn-share-card" onclick="shareGig('${gig.id}', event)" title="مشاركة الخدمة">🔗</button>
                        <div class="gig-price-box"><span class="gig-price-label">تبدأ من</span><span class="gig-price">$${gig.price}</span></div>
                    </div>
                </div>
                <!-- ── زر الطلب مع Escrow ── -->
                <button class="btn-order-gig" onclick="event.stopPropagation(); window.openPaymentModal('${gig.id}', \`${gig.title.replace(/`/g,"'")}\`, ${gig.price}, '${gig.ownerEmail || ''}', \`${(gig.owner||'').replace(/`/g,"'")}\`)" style="
                    width:100%; margin-top:10px; padding:10px 0;
                    background:linear-gradient(135deg, #4f46e5, #ec4899);
                    color:white; border:none; border-radius:10px;
                    font-family:'Tajawal','Cairo',sans-serif; font-size:0.92rem;
                    font-weight:700; cursor:pointer; letter-spacing:0.3px;
                    transition: opacity 0.2s;
                " onmouseover="this.style.opacity='0.88'" onmouseout="this.style.opacity='1'">
                    🛒 اطلب الخدمة — $${gig.price}
                </button>
            </div>
            <button class="btn-delete" onclick="deleteGig('${gig.id}', event)">🗑️ حذف نهائي للخدمة</button>
        `;
        container.appendChild(card);
    });
}

window.deleteGig = function(id, event) {
    if(event) event.stopPropagation();
    if (confirm("هل تريد إزالة الخدمة من قاعدة البيانات السحابية؟")) {
        db.collection("gigs").doc(id).delete().then(() => alert("تم الحذف بنجاح! 🗑️"));
    }
}

// =========================================================================
// 🚀 محرك الشات وبناء الـ Inbox المتكامل
// =========================================================================

window.initiateChatSession = function(receiverEmail, receiverName) {
    const currentUser = JSON.parse(localStorage.getItem('userSession'));
    if (!currentUser || currentUser.email === "guest@jordan.com") {
        alert("🚫 يرجى تسجيل الدخول بحساب Google كامل لفتح محادثة آمنة وموثقة!");
        return;
    }
    if (currentUser.email === receiverEmail) {
        alert("😄 لا يمكنك التحدث مع نفسك!");
        return;
    }

    const chatId = currentUser.email < receiverEmail ? 
                   `${currentUser.email.replace(/\./g, '_')}_${receiverEmail.replace(/\./g, '_')}` : 
                   `${receiverEmail.replace(/\./g, '_')}_${currentUser.email.replace(/\./g, '_')}`;

    currentChatId = chatId;

    document.getElementById('gig-detail-modal').style.display = 'none';
    document.getElementById('inbox-modal').style.display = 'none';
    document.getElementById('chat-widget').style.display = 'flex';

    document.getElementById('chat-target-name').textContent = receiverName;
    document.getElementById('chat-target-avatar').src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(receiverName)}`;

    db.collection("chats").doc(chatId).set({
        participants: [currentUser.email, receiverEmail],
        participantsNames: {
            [currentUser.email.replace(/\./g, '_')]: currentUser.name,
            [receiverEmail.replace(/\./g, '_')]: receiverName
        },
        lastUpdate: firebase.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    listenToMessages(chatId);
}

function listenToMessages(chatId) {
    if (activeChatListener) activeChatListener();
    const messagesContainer = document.getElementById('chat-messages-container');
    const currentUser = JSON.parse(localStorage.getItem('userSession'));

    activeChatListener = db.collection("chats").doc(chatId).collection("messages")
        .orderBy("timestamp", "asc")
        .onSnapshot((snapshot) => {
            messagesContainer.innerHTML = '';
            if (snapshot.empty) {
                messagesContainer.innerHTML = `<p class="chat-empty-status">أهلاً بك! اكتب تفاصيل العمل، السعر، والمدة المتوقعة لبدء الاتفاق الموثق 👋</p>`;
                return;
            }
            snapshot.forEach((doc) => {
                const msgData = doc.data();
                const isMe = msgData.senderEmail === currentUser.email;
                const bubble = document.createElement('div');
                bubble.className = isMe ? 'msg-bubble msg-sent' : 'msg-bubble msg-received';
                bubble.innerHTML = `<p class="msg-text">${escapeHtml(msgData.text)}</p><span class="msg-time">${formatChatTime(msgData.timestamp)}</span>`;
                messagesContainer.appendChild(bubble);
            });
            messagesContainer.scrollTop = messagesContainer.scrollHeight;
        });
}

window.syncUserInbox = function() {
    const currentUser = JSON.parse(localStorage.getItem('userSession'));
    if (!currentUser || currentUser.email === "guest@jordan.com") return;

    const inboxRoomsList = document.getElementById('inbox-rooms-list');
    const inboxCount = document.getElementById('inbox-count');

    const notifKey = currentUser.email.replace(/\./g, '_');
    db.collection("notifications").doc(notifKey)
      .onSnapshot((notifDoc) => {
          if (notifDoc.exists && notifDoc.data().unreadCount > 0) {
              if (inboxCount) {
                  inboxCount.style.display = 'inline';
                  inboxCount.textContent = notifDoc.data().unreadCount;
              }
          } else {
              if (inboxCount) {
                  inboxCount.style.display = 'none';
                  inboxCount.textContent = '';
              }
          }
      });

    db.collection("chats")
      .where("participants", "array-contains", currentUser.email)
      .orderBy("lastUpdate", "desc")
      .onSnapshot((snapshot) => {
          if (!inboxRoomsList) return;
          inboxRoomsList.innerHTML = '';
          
          if (snapshot.empty) {
              inboxRoomsList.innerHTML = `<p style="text-align:center; padding:2rem; color:gray;">صندوق الوارد فارغ. لا توجد مراسلات حالية.</p>`;
              return;
          }

          snapshot.forEach((doc) => {
              const chatData = doc.data();
              const targetEmail = chatData.participants ? chatData.participants.find(e => e !== currentUser.email) : 'unknown';
              const targetKey = targetEmail !== 'unknown' ? targetEmail.replace(/\./g, '_') : '';
              const targetName = (chatData.participantsNames && targetKey) ? (chatData.participantsNames[targetKey] || 'مستخدم') : 'مستخدم';
              const lastMsg = chatData.lastMessage || 'اضغط لمتابعة المحادثة';
              const lastSender = chatData.lastSenderEmail === currentUser.email ? 'أنت: ' : '';

              const roomRow = document.createElement('div');
              roomRow.className = 'inbox-room-row';
              roomRow.setAttribute('onclick', `openChatAndMarkRead('${targetEmail}', '${targetName}')`);
              
              const targetAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(targetName)}`;
              
              roomRow.innerHTML = `
                  <img src="${targetAvatar}" class="gig-owner-avatar">
                  <div class="room-row-info">
                      <strong>${targetName}</strong>
                      <span class="room-subtitle">${lastSender}${escapeHtml(lastMsg)}</span>
                  </div>
              `;
              inboxRoomsList.appendChild(roomRow);
          });
      }, (err) => {
          console.warn("ترتيب الفهرسة الخاص بـ Inbox قيد التجهيز على السيرفر.", err);
      });
}

window.openChatAndMarkRead = function(targetEmail, targetName) {
    const currentUser = JSON.parse(localStorage.getItem('userSession'));
    if (!currentUser) return;

    const notifKey = currentUser.email.replace(/\./g, '_');
    db.collection("notifications").doc(notifKey).set({
        unreadCount: 0
    }, { merge: true });

    initiateChatSession(targetEmail, targetName);
}

document.getElementById('chat-send-form').addEventListener('submit', async function(e) {
    e.preventDefault();
    const input = document.getElementById('chat-input');
    const text = input.value.trim();
    const currentUser = JSON.parse(localStorage.getItem('userSession'));

    if (!text || !currentChatId || !currentUser) return;

    const payload = {
        senderEmail: currentUser.email,
        senderName: currentUser.name,
        text: text,
        timestamp: firebase.firestore.FieldValue.serverTimestamp()
    };

    await db.collection("chats").doc(currentChatId).collection("messages").add(payload);

    const chatDoc = await db.collection("chats").doc(currentChatId).get();
    const chatData = chatDoc.data();
    const receiverEmail = chatData.participants.find(e => e !== currentUser.email);

    await db.collection("chats").doc(currentChatId).update({
        lastUpdate: firebase.firestore.FieldValue.serverTimestamp(),
        lastMessage: text,
        lastSenderName: currentUser.name,
        lastSenderEmail: currentUser.email
    });

    if (receiverEmail) {
        const notifRef = db.collection("notifications").doc(receiverEmail.replace(/\./g, '_'));
        const notifSnap = await notifRef.get();
        const currentCount = notifSnap.exists ? (notifSnap.data().unreadCount || 0) : 0;

        await notifRef.set({
            receiverEmail: receiverEmail,
            unreadCount: currentCount + 1,
            lastSenderName: currentUser.name,
            lastSenderEmail: currentUser.email,
            lastMessage: text,
            chatId: currentChatId,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
    }

    input.value = '';
});

// =========================================================================
// 🌍 محرك منظومة الشات العام (Global Public Chat) الجديد
// =========================================================================

function setupPublicChatUI() {
    const publicChatModal = document.getElementById('public-chat-modal');
    const publicChatBtn = document.getElementById('public-chat-btn');
    const closePublicChatBtn = document.getElementById('close-public-chat-btn');
    const publicChatForm = document.getElementById('public-chat-form');

    if (publicChatBtn) {
        publicChatBtn.addEventListener('click', () => {
            publicChatModal.style.display = 'flex';
            listenToPublicMessages(); // بدء الاستماع للرسائل عند فتح الموديل
        });
    }

    if (closePublicChatBtn) {
        closePublicChatBtn.addEventListener('click', () => {
            publicChatModal.style.display = 'none';
            if (activePublicChatListener) activePublicChatListener(); // إلغاء الاستماع لتوفير الكوتا
        });
    }

    window.addEventListener('click', (e) => {
        if (e.target === publicChatModal) {
            publicChatModal.style.display = 'none';
            if (activePublicChatListener) activePublicChatListener();
        }
    });

    if (publicChatForm) {
        publicChatForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const input = document.getElementById('public-chat-input');
            const text = input.value.trim();
            const currentUser = JSON.parse(localStorage.getItem('userSession'));

            if (!text) return;
            if (!currentUser || currentUser.email === "guest@jordan.com") {
                alert("🚫 يرجى تسجيل الدخول بحساب لتتمكن من إرسال رسائل في الساحة العامة!");
                return;
            }

            const payload = {
                senderEmail: currentUser.email,
                senderName: currentUser.name,
                text: text,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            };

            // الرفع إلى كوليكشن عام منفصل باسم public_messages
            await db.collection("public_messages").add(payload);
            input.value = '';
        });
    }
}

function listenToPublicMessages() {
    if (activePublicChatListener) activePublicChatListener();
    const container = document.getElementById('public-chat-messages');
    const currentUser = JSON.parse(localStorage.getItem('userSession')) || { email: "" };

    // جلب آخر 50 رسالة مرتبة زمنياً
    activePublicChatListener = db.collection("public_messages")
        .orderBy("timestamp", "asc")
        .limitToLast(50)
        .onSnapshot((snapshot) => {
            container.innerHTML = '';
            if (snapshot.empty) {
                container.innerHTML = `<p style="text-align:center; color:gray; padding:2rem;">الساحة فارغة.. اكتب رسالة ترحيبية الآن وافتح نقاشاً! 👋</p>`;
                return;
            }

            snapshot.forEach((doc) => {
                const msg = doc.data();
                const isMe = msg.senderEmail === currentUser.email;
                const bubble = document.createElement('div');
                
                // تنسيق الفقاعة بناءً على مرسل الرسالة
                bubble.style.cssText = `
                    display: flex;
                    flex-direction: column;
                    align-self: ${isMe ? 'flex-start' : 'flex-end'};
                    background: ${isMe ? 'linear-gradient(135deg, #4f46e5, #ec4899)' : 'var(--card-bg)'};
                    color: ${isMe ? 'white' : 'var(--text-color)'};
                    padding: 10px 14px;
                    border-radius: 12px;
                    max-width: 80%;
                    box-shadow: var(--shadow-sm);
                    border: 1px solid var(--border-color);
                `;

                bubble.innerHTML = `
                    <small style="font-weight:bold; color: ${isMe ? '#ffe4e6' : 'var(--primary-color)'}; font-size:0.75rem; margin-bottom:3px;">
                        ${escapeHtml(msg.senderName)}
                    </small>
                    <p style="margin:0; font-size:0.9rem; white-space:pre-line;">${escapeHtml(msg.text)}</p>
                    <span style="font-size:0.65rem; align-self:flex-end; opacity:0.7; margin-top:4px;">
                        ${formatChatTime(msg.timestamp)}
                    </span>
                `;
                container.appendChild(bubble);
            });
            container.scrollTop = container.scrollHeight;
        });
}

// =========================================================================
// ⚙️ معالجات باكيج الـ UI المتبقية والـ Modals الأساسية
// =========================================================================

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = (err) => reject(err);
        reader.readAsDataURL(file);
    });
}

function setupModalsAndInboxUI() {
    const gigModal = document.getElementById('creator-modal');
    const openGigBtn = document.getElementById('open-form-btn');
    const closeGigBtn = document.getElementById('close-modal-btn');
    const gigForm = document.getElementById('add-gig-form');

    const inboxModal = document.getElementById('inbox-modal');
    const inboxBtn = document.getElementById('inbox-btn');
    const closeInboxBtn = document.getElementById('close-inbox-modal-btn');

    const adminToggle = document.getElementById('admin-toggle');
    const adminModal = document.getElementById('admin-login-modal');
    const closeAdminBtn = document.getElementById('close-admin-modal-btn');
    const adminForm = document.getElementById('admin-login-form');
    const container = document.getElementById('gigs-container');
    
    const addMoreGigLinksBtn = document.getElementById('add-more-gig-links-btn');
    if (addMoreGigLinksBtn) {
        addMoreGigLinksBtn.addEventListener('click', () => {
            const wrapper = document.getElementById('gig-links-wrapper');
            const div = document.createElement('div');
            div.className = 'gig-link-group';
            div.style.cssText = 'display: flex; gap: 8px; margin-bottom: 8px;';
            div.innerHTML = `
                <input type="text" class="gig-link-title" placeholder="عنوان الرابط الجديد" style="flex: 1; padding: 10px; border: 1px solid var(--border-color); border-radius: 8px; font-family: 'Cairo', sans-serif;">
                <input type="url" class="gig-link-url" placeholder="https://..." style="flex: 1; padding: 10px; border: 1px solid var(--border-color); border-radius: 8px; font-family: 'Cairo', sans-serif;">
            `;
            wrapper.appendChild(div);
        });
    }

    if (openGigBtn) openGigBtn.addEventListener('click', () => gigModal.style.display = 'flex');
    if (closeGigBtn) closeGigBtn.addEventListener('click', () => gigModal.style.display = 'none');
    if (closeAdminBtn) closeAdminBtn.addEventListener('click', () => adminModal.style.display = 'none');
    if (document.getElementById('close-detail-modal-btn')) {
        document.getElementById('close-detail-modal-btn').addEventListener('click', () => {
            document.getElementById('gig-detail-modal').style.display = 'none';
        });
    }

    if (inboxBtn) inboxBtn.addEventListener('click', () => { inboxModal.style.display = 'flex'; window.syncUserInbox(); });
    if (closeInboxBtn) closeInboxBtn.addEventListener('click', () => inboxModal.style.display = 'none');
    if (document.getElementById('close-chat-btn')) {
        document.getElementById('close-chat-btn').addEventListener('click', () => {
            document.getElementById('chat-widget').style.display = 'none';
            if (activeChatListener) activeChatListener();
        });
    }

    window.addEventListener('click', (e) => {
        if (e.target === gigModal) gigModal.style.display = 'none';
        if (e.target === adminModal) adminModal.style.display = 'none';
        if (e.target === inboxModal) inboxModal.style.display = 'none';
        if (e.target === document.getElementById('gig-detail-modal')) document.getElementById('gig-detail-modal').style.display = 'none';
    });

    // ── نظام الأدمن المحسّن: الزر مخفي للمستخدمين العاديين ──
    const ADMIN_EMAIL = 'admin@jordan.com';
    const ADMIN_PASS  = '123456';

    // إظهار زر الأدمن فقط للمستخدم الإداري
    function syncAdminButtonVisibility() {
        const currentUser = JSON.parse(localStorage.getItem('userSession') || 'null');
        if (adminToggle) {
            const isAdmin = currentUser && currentUser.email === ADMIN_EMAIL;
            adminToggle.style.display = isAdmin ? 'inline-flex' : 'none';
        }
    }
    syncAdminButtonVisibility();
    window.addEventListener('storage', syncAdminButtonVisibility);

    if (adminToggle) {
        adminToggle.addEventListener('click', () => {
            if (isAdminMode) {
                isAdminMode = false;
                adminToggle.classList.remove('admin-active');
                adminToggle.textContent = '🛡️ المسؤول';
                if (container) container.classList.remove('admin-mode-on');
                alert("تم الخروج من وضع الإدارة.");
            } else {
                if (adminModal) adminModal.style.display = 'flex';
            }
        });
    }

    if (adminForm) {
        adminForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const emailVal = document.getElementById('admin-email').value.trim();
            const passVal  = document.getElementById('admin-password').value;
            if (emailVal === ADMIN_EMAIL && passVal === ADMIN_PASS) {
                isAdminMode = true;
                if (adminToggle) {
                    adminToggle.classList.add('admin-active');
                    adminToggle.textContent = '🛡️ أدمن (مفعّل)';
                }
                if (container) container.classList.add('admin-mode-on');
                adminForm.reset();
                if (adminModal) adminModal.style.display = 'none';
                alert("🔓 تم تفعيل صلاحيات الإدارة! يمكنك الآن حذف أي منشور أو خدمة.");
            } else {
                alert("❌ بيانات الدخول خاطئة!");
            }
        });
    }

    if (gigForm) {
        gigForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const currentUser = JSON.parse(localStorage.getItem('userSession'));
            
            if (!currentUser || currentUser.role !== 'seller') {
                alert("🚫 حسابك الحالي ليس بائعاً! يرجى تبديل الحساب لبائع لتتمكن من رفع وعرض الخدمات في السوق.");
                return;
            }

            const title = document.getElementById('gig-title').value.trim();
            const category = document.getElementById('gig-category').value.trim();
            const price = document.getElementById('gig-price').value;
            const desc = document.getElementById('gig-desc').value.trim();
            const imageInput = document.getElementById('gig-image-input');
            
            const base64Images = [];
            if (imageInput.files) {
                const filesCount = Math.min(imageInput.files.length, 4);
                for (let i = 0; i < filesCount; i++) {
                    const b64 = await fileToBase64(imageInput.files[i]);
                    base64Images.push(b64);
                }
            }

            const gigLinkGroups = document.querySelectorAll('.gig-link-group');
            const gigLinks = [];
            gigLinkGroups.forEach(group => {
                const titleVal = group.querySelector('.gig-link-title').value.trim();
                const urlVal = group.querySelector('.gig-link-url').value.trim();
                if (titleVal && urlVal) {
                    gigLinks.push({ title: titleVal, url: urlVal });
                }
            });

            const newGig = {
                title: title,
                owner: currentUser.name,
                ownerEmail: currentUser.email,
                price: parseFloat(price),
                rating: 5.0,
                reviews: 0,
                category: category,
                desc: desc,
                image: base64Images[0] || "",
                images: base64Images,
                links: gigLinks,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            };

            db.collection("gigs").add(newGig).then(() => {
                gigForm.reset();
                const linksWrapper = document.getElementById('gig-links-wrapper');
                if (linksWrapper) {
                    linksWrapper.innerHTML = `
                        <div class="gig-link-group" style="display: flex; gap: 8px; margin-bottom: 8px;">
                            <input type="text" class="gig-link-title" placeholder="مثال: رابط تجربة اللعبة على Itch.io" style="flex: 1; padding: 10px; border: 1px solid var(--border-color); border-radius: 8px; font-family: 'Cairo', sans-serif;">
                            <input type="url" class="gig-link-url" placeholder="https://..." style="flex: 1; padding: 10px; border: 1px solid var(--border-color); border-radius: 8px; font-family: 'Cairo', sans-serif;">
                        </div>
                    `;
                }
                gigModal.style.display = 'none';
                alert("تم رفع ونشر خدمتك الاحترافية ومعرض أعمالها في السيرفر السحابي بنجاح! 🚀✅");
            }).catch(err => alert("حدث خطأ أثناء الرفع للسيرفر: " + err.message));
        });
    }
}

function escapeHtml(t) { return t ? t.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;") : ""; }
function formatChatTime(t) { if (!t) return 'الآن'; const d = t.toDate ? t.toDate() : new Date(t); return d.toLocaleTimeString('ar-JO', { hour: '2-digit', minute: '2-digit' }); }

document.addEventListener('DOMContentLoaded', loadGigs);

// =========================================================================
// 🖼️ منظومة إدارة معرض الأعمال والمنشورات
// =========================================================================

document.addEventListener('DOMContentLoaded', () => {
    initPostSystem();
});

function initPostSystem() {
    const gigsTab = document.getElementById('view-gigs-tab');
    const postsTab = document.getElementById('view-posts-tab');
    const gigsView = document.getElementById('gigs-section-view');
    const postsView = document.getElementById('posts-section-view');

    const openPostModalBtn = document.getElementById('open-post-modal-btn');
    const closePostModalBtn = document.getElementById('close-post-modal-btn');
    const postModal = document.getElementById('add-post-modal');
    const addPostForm = document.getElementById('add-post-form');
    const addMoreLinksBtn = document.getElementById('add-more-links-btn');

    // ✅ إصلاح: التبديل بين الخدمات والمنشورات يُعالج هنا فقط
    // تبويب المشاريع يُعالج في projects-bidding.js
    if (gigsTab && postsTab) {
        gigsTab.addEventListener('click', () => {
            if (gigsView) gigsView.style.display = 'block';
            if (postsView) postsView.style.display = 'none';
            const projectsSection = document.getElementById('projects-section-view');
            if (projectsSection) projectsSection.style.display = 'none';

            gigsTab.classList.replace('btn-nav-secondary', 'btn-nav-primary');
            gigsTab.style.background = 'var(--primary-gradient)';
            postsTab.classList.replace('btn-nav-primary', 'btn-nav-secondary');
            postsTab.style.background = 'none';
            const projectsBtn = document.getElementById('view-projects-tab');
            if (projectsBtn) { projectsBtn.classList.replace('btn-nav-primary', 'btn-nav-secondary'); projectsBtn.style.background = 'none'; }
        });

        postsTab.addEventListener('click', () => {
            if (gigsView) gigsView.style.display = 'none';
            if (postsView) postsView.style.display = 'block';
            const projectsSection = document.getElementById('projects-section-view');
            if (projectsSection) projectsSection.style.display = 'none';

            postsTab.classList.replace('btn-nav-secondary', 'btn-nav-primary');
            postsTab.style.background = 'var(--primary-gradient)';
            gigsTab.classList.replace('btn-nav-primary', 'btn-nav-secondary');
            gigsTab.style.background = 'none';
            const projectsBtn = document.getElementById('view-projects-tab');
            if (projectsBtn) { projectsBtn.classList.replace('btn-nav-primary', 'btn-nav-secondary'); projectsBtn.style.background = 'none'; }
            loadPosts();
        });
    }

    const savedUser = localStorage.getItem('userSession');
    if (savedUser && openPostModalBtn) {
        const user = JSON.parse(savedUser);
        if (user.role === 'seller') {
            openPostModalBtn.style.display = 'inline-block';
        }
    }

    if (openPostModalBtn) openPostModalBtn.addEventListener('click', () => postModal.style.display = 'flex');
    if (closePostModalBtn) closePostModalBtn.addEventListener('click', () => postModal.style.display = 'none');

    if (addMoreLinksBtn) {
        addMoreLinksBtn.addEventListener('click', () => {
            const wrapper = document.getElementById('post-links-wrapper');
            const div = document.createElement('div');
            div.className = 'link-input-group';
            div.style.cssText = 'display: flex; gap: 5px; margin-bottom: 5px;';
            div.innerHTML = `
                <input type="text" class="post-link-title" placeholder="عنوان الرابط">
                <input type="url" class="post-link-url" placeholder="https://...">
            `;
            wrapper.appendChild(div);
        });
    }

    if (addPostForm) {
        addPostForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const currentUser = JSON.parse(localStorage.getItem('userSession'));
            if (!currentUser) return alert("يرجى تسجيل الدخول أولاً!");

            const desc = document.getElementById('post-desc').value.trim();
            const imagesInput = document.getElementById('post-images-input');
            const base64Images = [];

            if (imagesInput.files) {
                const filesCount = Math.min(imagesInput.files.length, 4);
                for (let i = 0; i < filesCount; i++) {
                    if (typeof fileToBase64 === 'function') {
                        const b64 = await fileToBase64(imagesInput.files[i]);
                        base64Images.push(b64);
                    }
                }
            }

            const linkGroups = document.querySelectorAll('.link-input-group');
            const links = [];
            linkGroups.forEach(group => {
                const title = group.querySelector('.post-link-title').value.trim();
                const url = group.querySelector('.post-link-url').value.trim();
                if (title && url) links.push({ title, url });
            });

            const newPost = {
                desc: desc,
                owner: currentUser.name,
                ownerEmail: currentUser.email,
                ownerPicture: currentUser.picture || "https://via.placeholder.com/50",
                images: base64Images,
                links: links,
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            };

            db.collection("posts").add(newPost).then(() => {
                addPostForm.reset();
                document.getElementById('post-images-preview').innerHTML = "";
                postModal.style.display = 'none';
                alert("تم نشر عملك الإبداعي في معرض المنشورات بنجاح! 🎉");
            }).catch(err => alert("خطأ أثناء النشر: " + err.message));
        });
    }
}

function renderDeveloperBadges(gig) {
    let html = `<div class="badges-wrapper">`;
    if (gig.rating && parseFloat(gig.rating) >= 4.8 && gig.reviews > 0) {
        html += `<span class="achievement-badge badge-top-rated" title="حاصل على تقييمات أعلى من 4.8">⭐ متميز</span>`;
    }
    if (gig.isVerified === true) {
        html += `<span class="achievement-badge badge-verified" title="حساب موثق ومؤكد من إدارة المنصة">🛡️ موثق</span>`;
    }
    if (gig.isFastResponder === true) {
        html += `<span class="achievement-badge badge-fast" title="هذا المستقل يستجيب بسرعة فائقة للرسائل">⚡ سريع الرد</span>`;
    }
    html += `</div>`;
    return html;
}

function loadPosts() {
    const container = document.getElementById('posts-container');
    if (!container) return;

    db.collection("posts").orderBy("createdAt", "desc").onSnapshot((snapshot) => {
        container.innerHTML = "";
        if (snapshot.empty) {
            container.innerHTML = `<p style="text-align:center; color:var(--text-muted); padding: 2rem;">لا توجد منشورات حالياً.</p>`;
            return;
        }

        let html = `<div class="posts-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(350px, 1fr)); gap: 20px;">`;
        
        snapshot.forEach((doc) => {
            const post = doc.data();
            const postId = doc.id;
            const currentUser = JSON.parse(localStorage.getItem('userSession') || 'null');
            const isOwner = currentUser && currentUser.email === post.ownerEmail;
            const canDelete = isAdminMode || isOwner;
            
            // ✅ إصلاح: بناء كود الصور الفعلي بدل التعليق الفارغ
            let imagesHtml = "";
            if (post.images && post.images.length > 0) {
                const cols = post.images.length === 1 ? "1fr" : "1fr 1fr";
                imagesHtml = `<div style="display:grid; grid-template-columns:${cols}; gap:6px; margin:10px 0; border-radius:8px; overflow:hidden;">`;
                post.images.forEach((img, idx) => {
                    imagesHtml += `<img src="${img}" alt="صورة ${idx+1}" style="width:100%; height:${post.images.length===1?'200px':'140px'}; object-fit:cover; cursor:pointer; border-radius:6px;" onclick="window.open('${img}','_blank')">`;
                });
                imagesHtml += `</div>`;
            }

            // ✅ إصلاح: بناء كود الروابط الفعلي بدل التعليق الفارغ
            let linksHtml = "";
            if (post.links && post.links.length > 0) {
                linksHtml = `<div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:10px;">`;
                post.links.forEach(lnk => {
                    linksHtml += `<a href="${lnk.url}" target="_blank" style="background:#1dbf73; color:white; padding:6px 12px; border-radius:6px; text-decoration:none; font-size:0.82rem; font-family:'Cairo',sans-serif; display:inline-flex; align-items:center; gap:4px;">🔗 ${escapeHtml(lnk.title)} ↗</a>`;
                });
                linksHtml += `</div>`;
            }

            html += `
                <div class="post-card" style="position: relative; background: var(--card-bg); border: 1px solid var(--border-color); padding: 15px; border-radius: 12px;">
                    
                    ${canDelete ? `
                        <button onclick="deletePost('${postId}', event, ${isOwner && !isAdminMode})" style="position: absolute; top: 10px; left: 10px; background: ${isAdminMode ? '#ff4d4d' : '#ff7675'}; color: white; border: none; padding: 5px 10px; border-radius: 5px; cursor: pointer; z-index: 10; font-size: 0.8rem; font-family: 'Cairo', sans-serif;">
                            🗑️ ${isAdminMode ? 'حذف (أدمن)' : 'حذف منشوري'}
                        </button>
                    ` : ''}

                    <div class="post-card-header" style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px;">
                        <img src="${post.ownerPicture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(post.owner)}`}" style="width: 40px; height: 40px; border-radius: 50%; object-fit:cover;">
                        <div>
                            <h4 style="margin: 0;">${escapeHtml(post.owner)}</h4>
                            <small style="color: gray;">${formatChatTime(post.createdAt)}</small>
                        </div>
                    </div>
                    <p style="white-space:pre-line; margin:0 0 8px;">${escapeHtml(post.desc)}</p>
                    ${imagesHtml}
                    ${linksHtml}
                </div>
            `;
        });

        html += `</div>`;
        container.innerHTML = html;
    });
}
// دالة حذف المنشور من Firestore (يمكن للمالك الحذف أو الأدمن)
window.deletePost = function(postId, event, isOwnerDelete) {
    if(event) event.stopPropagation();
    
    // التحقق: إما وضع الأدمن أو صاحب المنشور
    if (!isAdminMode && !isOwnerDelete) {
        alert("🚫 ليس لديك صلاحية حذف هذا المنشور!");
        return;
    }

    const confirmMsg = isAdminMode 
        ? "⚠️ [وضع الأدمن] هل أنت متأكد من حذف هذا المنشور نهائياً؟"
        : "🗑️ هل تريد حذف منشورك نهائياً؟ لا يمكن التراجع عن هذا الإجراء.";

    if (confirm(confirmMsg)) {
        db.collection("posts").doc(postId).delete()
            .then(() => alert("تم حذف المنشور بنجاح! 🗑️"))
            .catch((err) => alert("خطأ أثناء الحذف: " + err.message));
    }
}