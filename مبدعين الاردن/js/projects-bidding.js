/**
 * Jordan Creatives - Project Bidding System (Upwork/Freelancer Style)
 * نظام إدارة طلبات وعروض المشاريع السحابي
 * 
 * ✅ إصلاح: استخدام userSession بدل userRole لأن نظام المنصة يعتمد على userSession
 * ✅ إصلاح: استبدال firebase.auth().currentUser بـ localStorage الخاص بالمنصة
 * ✅ إصلاح: checkUserRoleForProjectPosting تقرأ من userSession الصحيح
 */

document.addEventListener("DOMContentLoaded", () => {
    // ─── دالة مساعدة: جلب المستخدم الحالي من نظام الـ Session ───────────────
    function getCurrentUser() {
        try {
            return JSON.parse(localStorage.getItem("userSession")) || null;
        } catch (e) {
            return null;
        }
    }

    // 1. إعداد التبديل بين التبويبات (Tabs)
    const tabs = {
        gigsBtn: document.getElementById("view-gigs-tab"),
        gigsSection: document.getElementById("gigs-section-view"),
        postsBtn: document.getElementById("view-posts-tab"),
        postsSection: document.getElementById("posts-section-view"),
        projectsBtn: document.getElementById("view-projects-tab"),
        projectsSection: document.getElementById("projects-section-view")
    };

    if (tabs.projectsBtn) {
        tabs.projectsBtn.addEventListener("click", () => {
            // تحديث تصميم الأزرار النشطة
            if (tabs.gigsBtn) { tabs.gigsBtn.classList.replace("btn-nav-primary", "btn-nav-secondary"); tabs.gigsBtn.style.background = "none"; }
            if (tabs.postsBtn) { tabs.postsBtn.classList.replace("btn-nav-primary", "btn-nav-secondary"); tabs.postsBtn.style.background = "none"; }
            tabs.projectsBtn.classList.replace("btn-nav-secondary", "btn-nav-primary");
            tabs.projectsBtn.style.background = "var(--primary-gradient)";

            // تبديل ظهور الأقسام
            if (tabs.gigsSection) tabs.gigsSection.style.display = "none";
            if (tabs.postsSection) tabs.postsSection.style.display = "none";
            if (tabs.projectsSection) tabs.projectsSection.style.display = "block";

            // تحميل المشاريع الحية
            listenToProjects();
            checkUserRoleForProjectPosting();
        });
    }

    // 2. التحكم في فتح وإغلاق النوافذ المنبثقة (Modals)
    const projModal = document.getElementById("project-modal");
    const openProjBtn = document.getElementById("open-project-modal-btn");
    const closeProjBtn = document.getElementById("close-project-modal-btn");

    if (openProjBtn) openProjBtn.addEventListener("click", () => projModal.style.display = "flex");
    if (closeProjBtn) closeProjBtn.addEventListener("click", () => projModal.style.display = "none");

    const detailModal = document.getElementById("project-detail-modal");
    const closeDetailBtn = document.getElementById("close-project-detail-btn");
    if (closeDetailBtn) closeDetailBtn.addEventListener("click", () => detailModal.style.display = "none");

    window.addEventListener("click", (e) => {
        if (e.target === projModal) projModal.style.display = "none";
        if (e.target === detailModal) detailModal.style.display = "none";
    });

    // 3. التحقق من دور المستخدم: مشتري يرى زر النشر — بائع لا يرى
    // ✅ إصلاح: كانت تقرأ localStorage.getItem("userRole") لكن النظام يحفظ في userSession
    function checkUserRoleForProjectPosting() {
        const currentUser = getCurrentUser();
        const userRole = currentUser ? currentUser.role : "guest";
        if (openProjBtn) {
            openProjBtn.style.display = (userRole === "buyer") ? "block" : "none";
        }
    }

    // 4. معالجة نموذج إضافة مشروع جديد إلى Firestore
    // ✅ إصلاح: كان يستخدم firebase.auth().currentUser الذي لا يعمل — استبدل بـ getCurrentUser()
    const addProjectForm = document.getElementById("add-project-form");
    if (addProjectForm) {
        addProjectForm.addEventListener("submit", async (e) => {
            e.preventDefault();

            const currentUser = getCurrentUser();
            if (!currentUser || currentUser.email === "guest@jordan.com") {
                alert("🚫 يجب تسجيل الدخول بحساب Google لنشر مشروع!");
                return;
            }
            if (currentUser.role !== "buyer") {
                alert("🚫 فقط المشترين يمكنهم نشر المشاريع! بدّل حسابك لمشتري أولاً.");
                return;
            }

            const projectData = {
                title: document.getElementById("project-title").value.trim(),
                category: document.getElementById("project-category").value,
                budget: parseFloat(document.getElementById("project-budget").value),
                description: document.getElementById("project-desc").value.trim(),
                buyerId: currentUser.email.replace(/\./g, '_'),
                buyerName: currentUser.name,
                buyerEmail: currentUser.email,
                buyerAvatar: currentUser.picture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(currentUser.name)}`,
                status: "open",
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                bidsCount: 0
            };

            try {
                await db.collection("projects").add(projectData);
                alert("🎉 تم نشر مشروعك بنجاح وجاري استقبال عروض المستقلين!");
                addProjectForm.reset();
                projModal.style.display = "none";
            } catch (error) {
                console.error("Error adding project: ", error);
                alert("عذراً، حدث خطأ أثناء نشر المشروع: " + error.message);
            }
        });
    }

    // 5. جلب وبث المشاريع المطلوبة في الوقت الفعلي
    function listenToProjects() {
        const container = document.getElementById("projects-container");
        if (!container) return;

        db.collection("projects")
            .orderBy("createdAt", "desc")
            .onSnapshot((snapshot) => {
                if (snapshot.empty) {
                    container.innerHTML = `<p style="text-align:center; grid-column: 1/-1; color: var(--text-muted); padding:40px;">📌 لا توجد مشاريع مفتوحة حالياً. كن أول من ينشر مشروعاً!</p>`;
                    return;
                }

                container.innerHTML = "";
                snapshot.forEach((doc) => {
                    const project = doc.data();
                    const projectId = doc.id;

                    const card = document.createElement("div");
                    card.className = "gig-card";
                    card.style = "padding: 20px; display: flex; flex-direction: column; justify-content: space-between; border: 1px solid var(--border-color); border-radius: 12px; background: var(--card-bg); transition: 0.3s; box-shadow: 0 4px 6px rgba(0,0,0,0.02);";

                    const avatarUrl = project.buyerAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(project.buyerName || 'user')}`;

                    card.innerHTML = `
                        <div>
                            <div style="display:flex; align-items:center; gap:10px; margin-bottom:12px;">
                                <img src="${avatarUrl}" alt="${project.buyerName}" style="width:40px; height:40px; border-radius:50%; object-fit:cover;">
                                <div>
                                    <h5 style="margin:0; font-size:0.9rem; color:var(--text-color);">${project.buyerName || 'مشتري'}</h5>
                                    <small style="color:var(--text-muted); font-size:0.75rem;">طالب الخدمة</small>
                                </div>
                            </div>
                            <h4 style="margin: 10px 0; font-size:1.1rem; line-height:1.4; color:var(--text-color);">${project.title}</h4>
                            <span class="role-badge" style="background:#eef2f7; color:#495057; padding:4px 8px; border-radius:4px; font-size:0.8rem;">${project.category}</span>
                            <p style="font-size:0.9rem; color:var(--text-muted); margin: 12px 0; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;">${project.description}</p>
                        </div>
                        <div style="margin-top:15px; padding-top:15px; border-top:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center;">
                            <div>
                                <small style="color:var(--text-muted); display:block; font-size:0.75rem;">الميزانية</small>
                                <strong style="color:#1dbf73; font-size:1.2rem;">$${project.budget}</strong>
                            </div>
                            <button class="btn-nav-primary view-project-btn" data-id="${projectId}" style="font-size:0.85rem; padding:8px 16px; background:linear-gradient(135deg, #007bff, #0056b3); border:none; color:white; border-radius:6px; cursor:pointer;">التفاصيل والعروض (${project.bidsCount || 0})</button>
                        </div>
                    `;

                    container.appendChild(card);
                });

                document.querySelectorAll(".view-project-btn").forEach(btn => {
                    btn.addEventListener("click", (e) => {
                        const id = e.target.getAttribute("data-id");
                        showProjectDetails(id);
                    });
                });
            }, (error) => {
                console.error("Error listening to projects: ", error);
            });
    }

    // 6. عرض تفاصيل المشروع ولوحة التحكم بالعروض
    // ✅ إصلاح: كان يقرأ localStorage.getItem("userId") و "userRole" — الآن يقرأ من userSession
    async function showProjectDetails(projectId) {
        const detailBody = document.getElementById("project-detail-body");
        detailBody.innerHTML = `<p style="text-align:center;">جاري جلب تفاصيل المشروع وسجلات العروض...</p>`;
        detailModal.style.display = "flex";

        try {
            const doc = await db.collection("projects").doc(projectId).get();
            if (!doc.exists) {
                detailBody.innerHTML = "<p>المشروع غير موجود أو تم حذفه.</p>";
                return;
            }

            const project = doc.data();
            const currentUser = getCurrentUser();
            const currentUserId = currentUser ? currentUser.email.replace(/\./g, '_') : null;
            const userRole = currentUser ? currentUser.role : "guest";

            let html = `
                <div style="border-bottom:2px solid var(--border-color); padding-bottom:15px; margin-bottom:20px;">
                    <span style="background:#ffc107; color:#212529; padding:3px 10px; border-radius:50px; font-size:0.8rem; font-weight:bold;">مشروع مفتوح للمزايدة 📌</span>
                    <h2 style="margin:15px 0 10px 0; font-size:1.4rem;">${project.title}</h2>
                    <p style="color:var(--text-muted); font-size:0.95rem; line-height:1.6; white-space:pre-wrap;">${project.description}</p>
                    <div style="display:flex; gap:20px; margin-top:15px; background:var(--secondary-color); padding:12px; border-radius:8px; flex-wrap:wrap;">
                        <div>صاحب المشروع: <strong>${project.buyerName}</strong></div>
                        <div>التصنيف: <strong>${project.category}</strong></div>
                        <div>الميزانية المتاحة: <strong style="color:#1dbf73;">$${project.budget}</strong></div>
                    </div>
                </div>
            `;

            if (userRole === "seller") {
                html += `
                    <div style="background:#f1fdf7; border:1px solid #c3e6cb; padding:15px; border-radius:8px; margin-bottom:25px;">
                        <h4 style="margin:0 0 12px 0; color:#155724;">💼 تقديم عرضك الاحترافي على هذا المشروع</h4>
                        <form id="submit-bid-form" style="display:flex; flex-direction:column; gap:10px;">
                            <div style="display:flex; gap:10px; flex-wrap:wrap;">
                                <input type="number" id="bid-price" placeholder="عرضك المالي ($)" required min="5" style="flex:1; min-width:140px; padding:10px; border:1px solid var(--border-color); border-radius:6px; font-family:'Cairo'; background:var(--bg-color); color:var(--text-color);">
                                <input type="number" id="bid-time" placeholder="مدة التنفيذ (بالأيام)" required min="1" style="flex:1; min-width:140px; padding:10px; border:1px solid var(--border-color); border-radius:6px; font-family:'Cairo'; background:var(--bg-color); color:var(--text-color);">
                            </div>
                            <textarea id="bid-proposal" placeholder="اكتب رسالتك التنافسية لصاحب المشروع (خبراتك السابقة وماذا ستقدم له بالتفصيل)..." rows="3" required style="padding:10px; border:1px solid var(--border-color); border-radius:6px; font-family:'Cairo'; background:var(--bg-color); color:var(--text-color);"></textarea>
                            <button type="submit" style="background:#1dbf73; color:white; border:none; padding:10px; border-radius:6px; font-weight:bold; cursor:pointer; font-family:'Cairo';">إرسال العرض المالي والفني 🚀</button>
                        </form>
                    </div>
                `;
            }

            html += `
                <div>
                    <h3 style="font-size:1.1rem; margin-bottom:15px; display:flex; align-items:center; gap:8px;">🌟 العروض الحالية المقدمة من مستقلين (${project.bidsCount || 0})</h3>
                    <div id="bids-list-container" style="display:flex; flex-direction:column; gap:12px;">
                        <p style="text-align:center; color:var(--text-muted);">جاري فحص قائمة المزايدات...</p>
                    </div>
                </div>
            `;

            detailBody.innerHTML = html;

            // ✅ إصلاح: استخدام currentUser من userSession بدل firebase.auth()
            if (userRole === "seller") {
                const bidForm = document.getElementById("submit-bid-form");
                bidForm.addEventListener("submit", async (e) => {
                    e.preventDefault();

                    const seller = getCurrentUser();
                    if (!seller || seller.email === "guest@jordan.com") {
                        alert("🚫 يجب تسجيل الدخول لتقديم عرض!");
                        return;
                    }

                    const bidData = {
                        sellerId: seller.email.replace(/\./g, '_'),
                        sellerEmail: seller.email,
                        sellerName: seller.name,
                        sellerAvatar: seller.picture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(seller.name)}`,
                        price: parseFloat(document.getElementById("bid-price").value),
                        deliveryTime: parseInt(document.getElementById("bid-time").value),
                        proposal: document.getElementById("bid-proposal").value.trim(),
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    };

                    try {
                        await db.collection("projects").doc(projectId).collection("bids").add(bidData);
                        await db.collection("projects").doc(projectId).update({
                            bidsCount: firebase.firestore.FieldValue.increment(1)
                        });

                        alert("✅ تم إرسال عرضك بنجاح! سيتم إخطار صاحب المشروع لمراجعته.");
                        showProjectDetails(projectId);
                    } catch (err) {
                        console.error("Error submitting bid: ", err);
                        alert("حدث خطأ أثناء تقديم العرض: " + err.message);
                    }
                });
            }

            loadProjectBids(projectId, project.buyerId, currentUserId);

        } catch (error) {
            console.error("Error loading project details: ", error);
            detailBody.innerHTML = "<p>تعذر جلب تفاصيل المشروع بالكامل.</p>";
        }
    }

    // 7. استدعاء وعرض العروض + ميزة التوظيف والمراسلة للمشتري
    function loadProjectBids(projectId, buyerId, currentUserId) {
        const bidsContainer = document.getElementById("bids-list-container");
        if (!bidsContainer) return;

        db.collection("projects").doc(projectId).collection("bids")
            .orderBy("createdAt", "desc")
            .get()
            .then((snapshot) => {
                if (snapshot.empty) {
                    bidsContainer.innerHTML = `<p style="color:var(--text-muted); text-align:center; padding:15px; border:1px dashed var(--border-color); border-radius:6px;">لم يتم تقديم أي عروض على هذا المشروع حتى الآن. كن المبادر!</p>`;
                    return;
                }

                bidsContainer.innerHTML = "";
                snapshot.forEach((doc) => {
                    const bid = doc.data();
                    const bidElement = document.createElement("div");
                    bidElement.style = "background: var(--card-bg); border: 1px solid var(--border-color); padding: 15px; border-radius: 8px; display: flex; flex-direction: column; gap: 8px;";

                    // ✅ إصلاح: المقارنة صحيحة الآن لأن buyerId و currentUserId كلاهما بنفس الصيغة
                    const isOwner = (currentUserId === buyerId);
                    const actionButtonHtml = isOwner ? `
                        <button class="hire-now-btn" data-seller-email="${bid.sellerEmail || ''}" data-seller-name="${bid.sellerName}" style="background:#007bff; color:white; border:none; padding:6px 12px; border-radius:4px; font-family:'Cairo'; font-size:0.8rem; font-weight:bold; cursor:pointer; align-self: flex-start; margin-top:5px;">
                            💬 قبول العرض وبدء تنفيذ المشروع
                        </button>
                    ` : '';

                    const sellerAvatar = bid.sellerAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(bid.sellerName || 'seller')}`;

                    bidElement.innerHTML = `
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                            <div style="display:flex; align-items:center; gap:8px;">
                                <img src="${sellerAvatar}" alt="${bid.sellerName}" style="width:32px; height:32px; border-radius:50%; object-fit:cover;">
                                <strong style="font-size:0.9rem; color:var(--text-color);">${bid.sellerName}</strong>
                            </div>
                            <div style="font-size:0.85rem; background:#eefaf4; color:#1dbf73; padding:4px 8px; border-radius:4px;">
                                السعر المقترح: <strong>$${bid.price}</strong> | المدة: <strong>${bid.deliveryTime} أيام</strong>
                            </div>
                        </div>
                        <p style="margin:5px 0; font-size:0.88rem; color:var(--text-color); background:rgba(0,0,0,0.01); padding:8px; border-radius:4px; border-left:3px solid #1dbf73;">${bid.proposal}</p>
                        ${actionButtonHtml}
                    `;

                    bidsContainer.appendChild(bidElement);
                });

                // ✅ إصلاح: استخدام data-seller-email بدل data-seller-id للتكامل مع نظام الشات
                document.querySelectorAll(".hire-now-btn").forEach(btn => {
                    btn.addEventListener("click", (e) => {
                        const sellerEmail = e.target.getAttribute("data-seller-email");
                        const sellerName = e.target.getAttribute("data-seller-name");

                        const detailModal = document.getElementById("project-detail-modal");
                        if (detailModal) detailModal.style.display = "none";

                        // فتح الشات المدمج مباشرة
                        if (typeof window.initiateChatSession === "function" && sellerEmail) {
                            window.initiateChatSession(sellerEmail, sellerName);
                        } else {
                            alert(`تم اختيار المستقل ${sellerName}! سيتم فتح صندوق المحادثة الفورية 🚀`);
                        }
                    });
                });
            })
            .catch((err) => {
                console.error("Error fetching bids: ", err);
                bidsContainer.innerHTML = "<p>خطأ أثناء تحميل المزايدات الحية.</p>";
            });
    }
});
