// ✨ مميزات غريبة وحلوة - Jordan Creatives Edition

// ═══════════════════════════════════════════
// 1. 🌊 موجة الكرسور المتبعة
// ═══════════════════════════════════════════
(function initCursorWave() {
    const dots = [];
    const numDots = 12;
    const colors = ['#4f46e5','#7c3aed','#ec4899','#f43f5e','#f97316','#eab308','#10b981','#06b6d4'];

    for (let i = 0; i < numDots; i++) {
        const dot = document.createElement('div');
        dot.style.cssText = `
            position: fixed;
            width: ${14 - i * 0.8}px;
            height: ${14 - i * 0.8}px;
            border-radius: 50%;
            pointer-events: none;
            z-index: 99999;
            mix-blend-mode: screen;
            background: ${colors[i % colors.length]};
            opacity: ${1 - i * 0.07};
            transition: transform 0.1s ease;
            transform: translate(-50%, -50%);
        `;
        document.body.appendChild(dot);
        dots.push({ el: dot, x: window.innerWidth/2, y: window.innerHeight/2 });
    }

    let mouseX = window.innerWidth/2, mouseY = window.innerHeight/2;
    document.addEventListener('mousemove', (e) => { mouseX = e.clientX; mouseY = e.clientY; });

    function animateDots() {
        let px = mouseX, py = mouseY;
        dots.forEach((dot, i) => {
            dot.x += (px - dot.x) * (0.35 - i * 0.022);
            dot.y += (py - dot.y) * (0.35 - i * 0.022);
            dot.el.style.left = dot.x + 'px';
            dot.el.style.top = dot.y + 'px';
            px = dot.x; py = dot.y;
        });
        requestAnimationFrame(animateDots);
    }
    animateDots();
})();

// ═══════════════════════════════════════════
// 2. 🎉 انفجار النجوم عند الضغط
// ═══════════════════════════════════════════
(function initClickExplosion() {
    const emojis = ['⭐','🌟','✨','💫','🎯','🚀','🔥','💥','🎊','🎈','💡','🦄'];

    document.addEventListener('click', (e) => {
        if (e.target.closest('.modal') || e.target.closest('form')) return;
        const count = 10 + Math.floor(Math.random() * 8);
        for (let i = 0; i < count; i++) {
            const el = document.createElement('span');
            el.textContent = emojis[Math.floor(Math.random() * emojis.length)];
            const angle = (Math.random() * 360) * (Math.PI / 180);
            const distance = 60 + Math.random() * 100;
            const dx = Math.cos(angle) * distance;
            const dy = Math.sin(angle) * distance;
            const size = 16 + Math.random() * 20;
            el.style.cssText = `
                position: fixed;
                left: ${e.clientX}px;
                top: ${e.clientY}px;
                font-size: ${size}px;
                pointer-events: none;
                z-index: 99998;
                transform: translate(-50%, -50%);
                animation: explode-particle 0.8s ease-out forwards;
                --dx: ${dx}px;
                --dy: ${dy}px;
            `;
            document.body.appendChild(el);
            setTimeout(() => el.remove(), 900);
        }
    });

    const style = document.createElement('style');
    style.textContent = `
        @keyframes explode-particle {
            0% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
            100% { opacity: 0; transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(0); }
        }
    `;
    document.head.appendChild(style);
})();

// ═══════════════════════════════════════════
// 3. 🌈 شريط مؤشر التقدم المتدفق (Rainbow Scroll)
// ═══════════════════════════════════════════
(function initRainbowScrollBar() {
    const bar = document.createElement('div');
    bar.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        height: 4px;
        width: 0%;
        z-index: 100000;
        background: linear-gradient(90deg, #4f46e5, #ec4899, #f97316, #eab308, #10b981, #06b6d4, #4f46e5);
        background-size: 200% 100%;
        animation: rainbow-scroll 2s linear infinite;
        transition: width 0.1s ease;
        border-radius: 0 4px 4px 0;
        box-shadow: 0 0 10px rgba(79, 70, 229, 0.6);
    `;
    document.body.appendChild(bar);

    const style = document.createElement('style');
    style.textContent = `
        @keyframes rainbow-scroll {
            0% { background-position: 0% 50%; }
            100% { background-position: 200% 50%; }
        }
    `;
    document.head.appendChild(style);

    window.addEventListener('scroll', () => {
        const scrollTop = window.scrollY;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const progress = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
        bar.style.width = progress + '%';
    });
})();

// ═══════════════════════════════════════════
// 4. 💬 عداد الزوار الحي (Fake Realtime Visitors)
// ═══════════════════════════════════════════
(function initLiveVisitorCounter() {
    const counter = document.createElement('div');
    counter.id = 'live-visitors';
    let count = 12 + Math.floor(Math.random() * 30);
    
    counter.style.cssText = `
        position: fixed;
        bottom: 30px;
        right: 30px;
        background: linear-gradient(135deg, #10b981, #06b6d4);
        color: white;
        padding: 12px 18px;
        border-radius: 50px;
        font-family: 'Cairo', sans-serif;
        font-size: 0.85rem;
        font-weight: 700;
        z-index: 9000;
        box-shadow: 0 8px 25px rgba(16, 185, 129, 0.4);
        display: flex;
        align-items: center;
        gap: 8px;
        cursor: default;
        animation: counter-pulse 2s ease-in-out infinite;
        transition: transform 0.3s ease;
    `;

    const dot = document.createElement('span');
    dot.style.cssText = `
        width: 8px; height: 8px;
        background: #fff;
        border-radius: 50%;
        display: inline-block;
        animation: blink-dot 1s ease-in-out infinite;
    `;
    
    const text = document.createElement('span');
    text.textContent = `🟢 ${count} مبدع أردني أونلاين الآن`;
    
    counter.appendChild(dot);
    counter.appendChild(text);
    document.body.appendChild(counter);

    // تغيير العداد بشكل عشوائي كل 5-12 ثانية
    function fluctuate() {
        const change = Math.random() > 0.5 ? 1 : -1;
        count = Math.max(5, Math.min(80, count + change));
        text.textContent = `🟢 ${count} مبدع أردني أونلاين الآن`;
        // إضافة تأثير ضربان عند التغيير
        counter.style.transform = 'scale(1.08)';
        setTimeout(() => counter.style.transform = 'scale(1)', 300);
        setTimeout(fluctuate, 5000 + Math.random() * 7000);
    }
    setTimeout(fluctuate, 4000);

    const style = document.createElement('style');
    style.textContent = `
        @keyframes counter-pulse {
            0%, 100% { box-shadow: 0 8px 25px rgba(16, 185, 129, 0.4); }
            50% { box-shadow: 0 8px 35px rgba(16, 185, 129, 0.7); }
        }
        @keyframes blink-dot {
            0%, 100% { opacity: 1; transform: scale(1); }
            50% { opacity: 0.3; transform: scale(0.7); }
        }
    `;
    document.head.appendChild(style);
})();

// ═══════════════════════════════════════════
// 5. 🎵 مشغل موسيقى عربية وهمية (Ambient Player)
// ═══════════════════════════════════════════
(function initAmbientMoodButton() {
    const moods = [
        { emoji: '🎵', label: 'وضع التركيز', color: '#4f46e5', gradient: 'linear-gradient(135deg, #4f46e5, #7c3aed)' },
        { emoji: '🎶', label: 'وضع الإبداع', color: '#ec4899', gradient: 'linear-gradient(135deg, #ec4899, #f97316)' },
        { emoji: '🌙', label: 'وضع الليل', color: '#1e293b', gradient: 'linear-gradient(135deg, #0f172a, #4f46e5)' },
        { emoji: '⚡', label: 'وضع الطاقة', color: '#f97316', gradient: 'linear-gradient(135deg, #f97316, #eab308)' },
    ];
    let currentMood = 0;

    const btn = document.createElement('div');
    btn.style.cssText = `
        position: fixed;
        bottom: 90px;
        right: 30px;
        background: ${moods[0].gradient};
        color: white;
        padding: 10px 16px;
        border-radius: 50px;
        font-family: 'Cairo', sans-serif;
        font-size: 0.8rem;
        font-weight: 700;
        z-index: 9000;
        cursor: pointer;
        box-shadow: 0 6px 20px rgba(79, 70, 229, 0.35);
        display: flex;
        align-items: center;
        gap: 6px;
        transition: all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
        user-select: none;
    `;
    btn.innerHTML = `${moods[0].emoji} <span>${moods[0].label}</span>`;

    btn.addEventListener('click', () => {
        currentMood = (currentMood + 1) % moods.length;
        const mood = moods[currentMood];
        btn.style.background = mood.gradient;
        btn.innerHTML = `${mood.emoji} <span>${mood.label}</span>`;
        btn.style.transform = 'scale(1.15) rotate(-3deg)';
        setTimeout(() => btn.style.transform = 'scale(1) rotate(0)', 400);

        // تغيير خلفية الصفحة بلطف
        document.body.style.transition = 'background-color 1.5s ease';
        document.documentElement.style.setProperty('--mood-overlay', mood.color + '11');
        
        // رسالة تشجيعية
        showToast(`تم التبديل إلى ${mood.label} 🎯`, mood.color);
    });

    document.body.appendChild(btn);
})();

// ═══════════════════════════════════════════
// 6. 🍞 Toast نظام الإشعارات الحلو
// ═══════════════════════════════════════════
window.showToast = function(message, color = '#4f46e5', duration = 3000) {
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed;
        top: 90px;
        left: 50%;
        transform: translateX(-50%) translateY(-20px);
        background: ${color};
        color: white;
        padding: 14px 24px;
        border-radius: 50px;
        font-family: 'Cairo', sans-serif;
        font-size: 0.9rem;
        font-weight: 700;
        z-index: 100001;
        box-shadow: 0 10px 30px rgba(0,0,0,0.2);
        opacity: 0;
        transition: all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
        white-space: nowrap;
        pointer-events: none;
        max-width: 90vw;
    `;
    toast.textContent = message;
    document.body.appendChild(toast);

    requestAnimationFrame(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateX(-50%) translateY(0)';
    });

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(-50%) translateY(-20px)';
        setTimeout(() => toast.remove(), 400);
    }, duration);
};

// ═══════════════════════════════════════════
// 7. 🌟 تأثير النجوم العائمة في الخلفية
// ═══════════════════════════════════════════
(function initFloatingStars() {
    const canvas = document.createElement('canvas');
    canvas.style.cssText = `
        position: fixed;
        top: 0; left: 0;
        width: 100vw; height: 100vh;
        pointer-events: none;
        z-index: -1;
        opacity: 0.35;
    `;
    document.body.insertBefore(canvas, document.body.firstChild);

    const ctx = canvas.getContext('2d');
    let stars = [];

    function resize() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    function createStar() {
        return {
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            r: Math.random() * 1.5 + 0.3,
            speed: Math.random() * 0.3 + 0.05,
            opacity: Math.random() * 0.8 + 0.2,
            twinkle: Math.random() * Math.PI * 2,
            twinkleSpeed: Math.random() * 0.03 + 0.01,
        };
    }

    for (let i = 0; i < 120; i++) stars.push(createStar());

    function drawStars() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        stars.forEach(star => {
            star.twinkle += star.twinkleSpeed;
            const opacity = star.opacity * (0.5 + 0.5 * Math.sin(star.twinkle));
            
            ctx.beginPath();
            ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(99, 102, 241, ${opacity})`;
            ctx.fill();

            star.y -= star.speed;
            if (star.y < -5) {
                star.y = canvas.height + 5;
                star.x = Math.random() * canvas.width;
            }
        });

        requestAnimationFrame(drawStars);
    }
    drawStars();
})();

// ═══════════════════════════════════════════
// 8. 🎯 نظام الإنجازات والـ Badges المخفية
// ═══════════════════════════════════════════
(function initAchievements() {
    const achievements = JSON.parse(localStorage.getItem('jc_achievements') || '{}');
    let clickCount = parseInt(localStorage.getItem('jc_clicks') || '0');

    const badges = [
        { id: 'explorer', clicks: 5,   emoji: '🧭', title: 'المستكشف', desc: 'تصفحت الموقع بنشاط!' },
        { id: 'curious',  clicks: 20,  emoji: '🔍', title: 'المتفحص', desc: 'لقد نقرت 20 مرة في الموقع!' },
        { id: 'addicted', clicks: 50,  emoji: '🏆', title: 'المدمن', desc: 'شخص يحب Jordan Creatives!' },
        { id: 'legend',   clicks: 100, emoji: '👑', title: 'الأسطورة', desc: '100 نقرة! أنت من المخلصين!' },
    ];

    document.addEventListener('click', () => {
        clickCount++;
        localStorage.setItem('jc_clicks', clickCount);

        badges.forEach(badge => {
            if (!achievements[badge.id] && clickCount >= badge.clicks) {
                achievements[badge.id] = true;
                localStorage.setItem('jc_achievements', JSON.stringify(achievements));
                showBadgeUnlocked(badge);
            }
        });
    });

    function showBadgeUnlocked(badge) {
        const el = document.createElement('div');
        el.style.cssText = `
            position: fixed;
            bottom: 160px;
            right: 30px;
            background: linear-gradient(135deg, #1e293b, #4f46e5);
            color: white;
            padding: 16px 20px;
            border-radius: 16px;
            font-family: 'Cairo', sans-serif;
            z-index: 99999;
            box-shadow: 0 10px 40px rgba(79,70,229,0.5);
            border: 1px solid rgba(255,255,255,0.1);
            max-width: 240px;
            animation: badge-pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
            transform: translateY(30px);
            opacity: 0;
        `;
        el.innerHTML = `
            <div style="font-size:2rem; margin-bottom:6px;">${badge.emoji}</div>
            <div style="font-size:0.75rem; color:#a5b4fc; font-weight:600;">🏅 إنجاز جديد!</div>
            <div style="font-size:1rem; font-weight:800; margin: 3px 0;">${badge.title}</div>
            <div style="font-size:0.78rem; color:#cbd5e1;">${badge.desc}</div>
        `;
        document.body.appendChild(el);

        const style = document.createElement('style');
        style.textContent = `
            @keyframes badge-pop {
                to { transform: translateY(0); opacity: 1; }
            }
        `;
        document.head.appendChild(style);

        setTimeout(() => {
            el.style.transition = 'all 0.4s ease';
            el.style.opacity = '0';
            el.style.transform = 'translateY(30px)';
            setTimeout(() => el.remove(), 400);
        }, 4000);

        showToast(`🏅 فتحت إنجاز "${badge.title}"!`, '#4f46e5');
    }
})();

// ═══════════════════════════════════════════
// 9. 🎪 شاشة التحميل السحرية (Splash Screen)
// ═══════════════════════════════════════════
(function initSplashScreen() {
    // فقط عند أول زيارة
    if (sessionStorage.getItem('jc_splashed')) return;
    sessionStorage.setItem('jc_splashed', '1');

    const splash = document.createElement('div');
    splash.style.cssText = `
        position: fixed;
        inset: 0;
        background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #0f172a 100%);
        z-index: 999999;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 20px;
        transition: opacity 0.8s ease;
    `;

    const logo = document.createElement('div');
    logo.style.cssText = `
        font-family: 'Cairo', sans-serif;
        font-size: 3rem;
        font-weight: 900;
        background: linear-gradient(135deg, #4f46e5, #ec4899, #f97316);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        animation: logo-glow 1s ease-in-out infinite alternate;
        text-align: center;
        line-height: 1.2;
    `;
    logo.textContent = '🇯🇴 Jordan Creatives';

    const sub = document.createElement('div');
    sub.style.cssText = `color: #94a3b8; font-family: 'Cairo', sans-serif; font-size: 1rem;`;
    sub.textContent = 'منصة المبدعين الأردنيين';

    // loading bar
    const barWrap = document.createElement('div');
    barWrap.style.cssText = `width: 200px; height: 3px; background: #1e293b; border-radius: 3px; overflow: hidden;`;
    const barInner = document.createElement('div');
    barInner.style.cssText = `height: 100%; width: 0; background: linear-gradient(90deg, #4f46e5, #ec4899); border-radius: 3px; transition: width 1.5s ease;`;
    barWrap.appendChild(barInner);

    splash.appendChild(logo);
    splash.appendChild(sub);
    splash.appendChild(barWrap);
    document.body.appendChild(splash);

    const styleEl = document.createElement('style');
    styleEl.textContent = `
        @keyframes logo-glow {
            from { filter: drop-shadow(0 0 10px #4f46e5); }
            to { filter: drop-shadow(0 0 25px #ec4899); }
        }
    `;
    document.head.appendChild(styleEl);

    setTimeout(() => { barInner.style.width = '100%'; }, 100);
    setTimeout(() => {
        splash.style.opacity = '0';
        setTimeout(() => splash.remove(), 800);
    }, 2000);
})();

// ═══════════════════════════════════════════
// 10. 🤫 Konami Code Easter Egg
// ═══════════════════════════════════════════
(function initKonamiCode() {
    const code = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight','b','a'];
    let idx = 0;

    document.addEventListener('keydown', (e) => {
        if (e.key === code[idx]) {
            idx++;
            if (idx === code.length) {
                idx = 0;
                launchPartyMode();
            }
        } else {
            idx = e.key === code[0] ? 1 : 0;
        }
    });

    function launchPartyMode() {
        showToast('🎉 وجدت الكود السري! Party Mode مفعّل!', '#ec4899', 5000);
        
        let count = 0;
        const interval = setInterval(() => {
            const confetti = document.createElement('div');
            const colors = ['#4f46e5','#ec4899','#f97316','#10b981','#eab308','#06b6d4'];
            confetti.style.cssText = `
                position: fixed;
                top: -10px;
                left: ${Math.random() * 100}vw;
                width: ${6 + Math.random() * 10}px;
                height: ${6 + Math.random() * 10}px;
                background: ${colors[Math.floor(Math.random() * colors.length)]};
                border-radius: ${Math.random() > 0.5 ? '50%' : '2px'};
                pointer-events: none;
                z-index: 99997;
                animation: fall-confetti ${1.5 + Math.random()}s ease-in forwards;
                --r: ${Math.random() * 720 - 360}deg;
                --dx: ${Math.random() * 60 - 30}px;
            `;
            document.body.appendChild(confetti);
            setTimeout(() => confetti.remove(), 2500);
            count++;
            if (count > 150) clearInterval(interval);
        }, 20);

        const styleEl = document.createElement('style');
        styleEl.textContent = `
            @keyframes fall-confetti {
                0% { transform: translateY(0) rotate(0deg) translateX(0); opacity: 1; }
                100% { transform: translateY(100vh) rotate(var(--r)) translateX(var(--dx)); opacity: 0; }
            }
        `;
        document.head.appendChild(styleEl);
    }
})();

// ═══════════════════════════════════════════
// 11. 🌦️ تحية مخصصة بالوقت
// ═══════════════════════════════════════════
(function showTimeGreeting() {
    const hour = new Date().getHours();
    let greeting, emoji;
    if (hour >= 5 && hour < 12)       { greeting = 'صباح الإبداع يا مبدع! 🌅'; emoji = '☀️'; }
    else if (hour >= 12 && hour < 17) { greeting = 'نهارك مليان مشاريع حلوة! 💼'; emoji = '🌤️'; }
    else if (hour >= 17 && hour < 20) { greeting = 'مساء الخير، وقت الإبداع! 🎨'; emoji = '🌇'; }
    else                               { greeting = 'الليل للمبدعين اليقظين! 🌙'; emoji = '⭐'; }

    setTimeout(() => {
        showToast(`${emoji} ${greeting}`, '#4f46e5', 4000);
    }, 2500);
})();

// إخطار الميزات الجديدة
setTimeout(() => {
    showToast('✨ مميزات جديدة وحلوة مضافة! استكشفها!', '#10b981', 4000);
}, 5500);
