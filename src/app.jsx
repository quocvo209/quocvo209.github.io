        const { useState, useEffect, useRef } = React;

        const ICONS = {
            play: <polygon points="6 3 20 12 6 21 6 3" />,
            x: <><path d="M18 6 6 18" /><path d="m6 6 12 12" /></>,
            menu: <><line x1="4" x2="20" y1="7" y2="7" /><line x1="4" x2="20" y1="12" y2="12" /><line x1="4" x2="20" y1="17" y2="17" /></>,
            arrow: <><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></>,
            phone: <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />,
            mail: <><rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></>
        };
        const Icon = ({ name, className = "w-5 h-5" }) => (
            <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>
        );

        // Hiệu ứng hiện dần khi cuộn tới
        function Reveal({ children, className = '', delay = 0 }) {
            const ref = useRef(null);
            const [on, setOn] = useState(EDIT_MODE);
            useEffect(() => {
                if (on) return;
                const el = ref.current;
                if (!el || !('IntersectionObserver' in window)) { setOn(true); return; }
                const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.1 });
                io.observe(el);
                return () => io.disconnect();
            }, []);
            return <div ref={ref} className={`rv ${on ? 'in' : ''} ${className}`} style={{ transitionDelay: delay + 'ms' }}>{children}</div>;
        }

        // Tiêu đề mỗi phần: căn giữa kiểu Apple (nhãn nâu nhỏ + tiêu đề lớn + mô tả)
        const SectionHead = ({ eyebrow, title, sub }) => (
            <div className="text-center max-w-2xl mx-auto">
                {eyebrow && <p className="text-[13px] font-medium text-brown-300 mb-3">{eyebrow}</p>}
                <h2 className="font-heading text-[2rem] md:text-5xl font-semibold tracking-[-0.03em] leading-[1.1] text-beige-50 text-balance">{title}</h2>
                {sub && <p className="mt-4 text-beige-100/55 md:text-lg leading-relaxed">{sub}</p>}
            </div>
        );

        const parseYoutubeUrl = (inputUrl) => {
            if (!inputUrl) return { embedUrl: '' };
            const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
            const match = inputUrl.match(regExp);
            if (match && match[2].length === 11) {
                const videoId = match[2];
                return {
                    embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`
                };
            }
            return { embedUrl: inputUrl };
        };

        const asset = (p) => {
            if (!p) return '';
            let s = String(p).trim();
            if (/^(https?:)?\/\//i.test(s) || s.startsWith('data:')) return s;
            if (s.startsWith('/')) s = s.slice(1);
            try { return encodeURI(decodeURI(s)); } catch (e) { return s; }
        };

        /* ---- Cấu hình hiển thị ---- */
        const PAGE_SIZE = 6;        // số video hiện ban đầu, và mỗi lần bấm "Xem thêm"
        const ALBUM_PAGE_SIZE = 6;  // số album BTS hiện ban đầu, và mỗi lần bấm "Xem thêm"

        // Chấp nhận thêm link YouTube Shorts / Live
        const cleanYoutube = (u) => String(u || '').trim().replace(/youtube\.com\/(?:shorts|live)\//, 'youtube.com/embed/');

        // Thêm hàng loạt: mỗi dòng là  "link"  hoặc  "Tên | link"  hoặc  "Tên | link | Danh mục"
        const parseBulkLinks = (text, defaultCat) => String(text || '')
            .split(/\r?\n/).map(l => l.trim()).filter(Boolean)
            .map(line => {
                const parts = line.split('|').map(x => x.trim()).filter(Boolean);
                const url = parts.find(x => /^(https?:\/\/|www\.|youtu)/i.test(x));
                if (!url) return null;
                const rest = parts.filter(x => x !== url);
                return { url: /^https?:\/\//i.test(url) ? url : 'https://' + url, title: rest[0] || '', category: rest[1] || defaultCat || '' };
            })
            .filter(Boolean);

        const normalizeProject = (p, i) => {
            const url = cleanYoutube(p.url);
            const m = url.match(/(?:youtu\.be\/|embed\/|watch\?v=|&v=|v\/)([\w-]{11})/);
            return {
                id: i,
                key: m ? m[1] : 'p' + i,
                vid: m ? m[1] : '',
                short: /youtube\.com\/(?:embed|shorts)\//.test(String(p.url || '')) && /shorts\//.test(String(p.url || '')),
                title: p.title || '',
                category: p.category || 'Khác',
                desc: p.desc || '',
                url: parseYoutubeUrl(url).embedUrl,
                thumbnail: p.thumbnail ? asset(p.thumbnail) : (m ? `https://img.youtube.com/vi/${m[1]}/hqdefault.jpg` : '')
            };
        };

        // Một album BTS = 1 ảnh đại diện + nhiều ảnh bên trong
        const normalizeAlbum = (a, i) => {
            const images = toList(a.images).filter(Boolean).map(asset);
            const cover = a.cover ? asset(a.cover) : (images[0] || '');
            return {
                id: i,
                title: a.title || '',
                category: a.category || '',
                desc: a.desc || '',
                cover,
                images: images.length ? images : (cover ? [cover] : [])
            };
        };

        const loadData = (file, key) =>
            fetch(file, { cache: 'no-cache' })
                .then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)))
                .then(d => Array.isArray(d[key]) ? d[key] : [])
                .catch(err => { console.warn('Không tải được ' + file, err); return []; });

        const defaultSite = {
            hero: { badge: "Videographer & Editor · TP. Hồ Chí Minh", title: "Quay, dựng và chỉnh màu cho TVC, MV và video mạng xã hội.", description: "Mình là Quốc Võ. Mình nhận trọn gói từ quay đến hậu kỳ, hoặc từng phần tuỳ dự án của bạn.", image: "", showreel: "" },
            about: { badge: "Giới thiệu", heading: "Chào bạn, mình là Quốc Võ", paragraph: "Mình là videographer và editor tại TP.HCM.", stat1_number: "4+", stat1_label: "năm kinh nghiệm", stat2_number: "100+", stat2_label: "dự án đã làm", image: "", image_name: "Quốc Võ", image_role: "Videographer & Colorist", image_location: "TP. Hồ Chí Minh", skills: ["Quay phim", "Dựng phim", "Chỉnh màu", "Motion graphic"], software: "Premiere Pro · After Effects · DaVinci Resolve · Photoshop · Lightroom · CapCut" },
            contact: { description: "Bạn có dự án cần quay, dựng hoặc chỉnh màu? Nhắn mình qua Zalo hoặc Facebook, mình thường trả lời trong ngày.", zalo_label: "Nhắn Zalo", zalo_url: "https://zalo.me/84707068508", facebook_label: "Facebook", facebook_url: "https://www.facebook.com/quocvo20.09/", phone: "0707 068 508", email: "" }
        };

        const renderBold = (t) => String(t || '').split(/\*\*(.+?)\*\*/g).map((x, i) => i % 2 ? <strong key={i}>{x}</strong> : x);

        const toList = (v) => Array.isArray(v) ? v : (v ? [v] : []);

        const loadObject = (file) =>
            fetch(file, { cache: 'no-cache' })
                .then(r => r.ok ? r.text() : Promise.reject(new Error(r.status)))
                .then(t => t.trim() ? JSON.parse(t) : {})
                .catch(err => { console.warn('Không tải được ' + file, err); return {}; });

        /* =====================================================================
           LOGO THƯƠNG HIỆU (SVG chuẩn, không dùng icon thay thế)
           ===================================================================== */
        const ZaloLogo = ({ className = "w-7 h-7" }) => (
            <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
                <rect width="48" height="48" rx="11" fill="#0068FF" />
                <text x="24" y="30.5" textAnchor="middle" fontFamily="'Be Vietnam Pro', Arial, sans-serif" fontWeight="800" fontSize="16.5" fill="#fff" letterSpacing="-0.3">Zalo</text>
            </svg>
        );

        const FacebookLogo = ({ className = "w-7 h-7", onBlue = false }) => (
            <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="12" fill={onBlue ? '#fff' : '#1877F2'} />
                <path fill={onBlue ? '#1877F2' : '#fff'} d="M16.67 15.47l.53-3.47h-3.33V9.75c0-.95.47-1.88 1.96-1.88h1.51V4.92s-1.37-.23-2.68-.23c-2.74 0-4.53 1.66-4.53 4.67V12H7.08v3.47h3.05V24h3.74v-8.53z" />
            </svg>
        );

        /* =====================================================================
           CHẾ ĐỘ CHỈNH SỬA HÌNH ẢNH
           Mở web với đuôi ?edit  (vd: https://quocvo209.github.io/?edit)
           - Kéo ảnh để di chuyển, thanh trượt để phóng to/thu nhỏ
           - Kéo thanh vàng ở cạnh khung để đổi chiều cao / chiều rộng khung ảnh
           - Tab "Ảnh nền": kéo, đổi cỡ, xoay, chỉnh độ mờ từng ảnh nền
           - Bấm "Lưu lên web" để mọi người nhìn thấy bố cục mới
           ===================================================================== */
        const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
        const round = (v, n = 4) => Math.round(v * Math.pow(10, n)) / Math.pow(10, n);
        const LS = {
            get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
            set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
            del(k) { try { localStorage.removeItem(k); } catch (e) {} }
        };
        const EDIT_MODE = /[?&]edit(=|&|$)/.test(location.search) || location.hash === '#edit';
        const DRAFT_KEY = 'qv_layout_draft_v1';
        const TOKEN_KEY = 'qv_gh_token';
        const normLayout = (d) => ({
            images: (d && d.images && typeof d.images === 'object') ? d.images : {},
            backgrounds: (d && d.backgrounds && typeof d.backgrounds === 'object') ? d.backgrounds : {}
        });

        const EditCtx = React.createContext({
            editing: false, mode: 'image', layout: { images: {}, backgrounds: {} },
            setImageCfg: () => {}, setBgCfg: () => {}, selected: null, setSelected: () => {}
        });

        const bgDefaults = (i, n) => ({
            x: i % 2 === 0 ? 14 : 86,
            y: clamp(8 + ((i + 0.5) / Math.max(n, 1)) * 84, 5, 95),
            w: 26, opacity: 0.18, blur: 0, feather: 18, rotate: 0, z: i
        });
        const bgCfgOf = (item, i, n, layout) => ({ ...bgDefaults(i, n), ...(layout.backgrounds[item.key] || {}) });

        /* ---------- Khung ảnh có thể kéo / thu phóng / đổi kích thước ---------- */
        function EditableImage({ id, src, alt = '', eager = false, wrapClass = '', frameClass = 'aspect-[16/9]', imgClass = '', canResizeWidth = false, children }) {
            const { editing, mode, layout, setImageCfg, selected, setSelected } = React.useContext(EditCtx);
            const saved = layout.images[id];
            const [live, setLive] = useState(null);
            const liveRef = useRef(null);
            const drag = useRef(null);
            const wrapRef = useRef(null);
            const frameRef = useRef(null);
            const imgRef = useRef(null);
            const [size, setSize] = useState({ w: 0, h: 0 });
            const [nat, setNat] = useState({ w: 0, h: 0 });

            const cfg = live || saved || null;
            const active = editing && mode === 'image';
            const isSel = active && selected === id;
            const c = { zoom: 1, ox: 0.5, oy: 0.5, ...(cfg || {}) };
            const align = c.align || 'center';

            useEffect(() => {
                const el = frameRef.current;
                if (!el) return;
                const update = () => setSize({ w: el.clientWidth, h: el.clientHeight });
                update();
                if (!window.ResizeObserver) {
                    window.addEventListener('resize', update);
                    return () => window.removeEventListener('resize', update);
                }
                const ro = new ResizeObserver(update);
                ro.observe(el);
                return () => ro.disconnect();
            }, []);

            useEffect(() => {
                const im = imgRef.current;
                if (im && im.complete && im.naturalWidth) setNat({ w: im.naturalWidth, h: im.naturalHeight });
            }, [src]);

            // Hình học của ảnh trong khung: phóng to theo "cover" x zoom, ox/oy = vị trí (0..1) trong phần ảnh dư ra
            let geom = null;
            if ((cfg || active) && size.w && size.h && nat.w) {
                const base = Math.max(size.w / nat.w, size.h / nat.h);
                geom = { W: nat.w * base * c.zoom, H: nat.h * base * c.zoom };
            }
            const imgStyle = geom
                ? { position: 'absolute', maxWidth: 'none', width: geom.W, height: geom.H, left: -(geom.W - size.w) * c.ox, top: -(geom.H - size.h) * c.oy }
                : { width: '100%', height: '100%', objectFit: 'cover' };

            const wrapStyle = {};
            if (cfg && cfg.w) { wrapStyle.width = cfg.w + '%'; wrapStyle.maxWidth = 'none'; }
            const alignClass = align === 'left' ? 'mr-auto' : align === 'right' ? 'ml-auto' : 'mx-auto';
            const frameStyle = {};
            if (cfg && cfg.ar) frameStyle.aspectRatio = String(cfg.ar);
            if (isSel) frameStyle.touchAction = 'none';

            const setLiveBoth = (v) => { liveRef.current = v; setLive(v); };

            const onFrameDown = (e) => {
                if (!active) return;
                if (e.button !== undefined && e.button !== 0) return;
                e.stopPropagation();
                setSelected(id);
                if (!geom) return;
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
                drag.current = { type: 'pan', x: e.clientX, y: e.clientY, base: c, ovX: geom.W - size.w, ovY: geom.H - size.h };
            };

            const onHandleDown = (e, type) => {
                e.stopPropagation();
                if (e.button !== undefined && e.button !== 0) return;
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
                const wrapEl = wrapRef.current;
                const pe = wrapEl.parentElement;
                const cs = getComputedStyle(pe);
                const pw = pe.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
                drag.current = { type, x: e.clientX, y: e.clientY, base: c, h0: size.h, fw: size.w, w0: wrapEl.getBoundingClientRect().width, pw };
            };

            const onMove = (e) => {
                const d = drag.current;
                if (!d) return;
                const dx = e.clientX - d.x, dy = e.clientY - d.y;
                if (d.type === 'pan') {
                    setLiveBoth({
                        ...d.base,
                        ox: d.ovX > 1 ? round(clamp(d.base.ox - dx / d.ovX, 0, 1)) : d.base.ox,
                        oy: d.ovY > 1 ? round(clamp(d.base.oy - dy / d.ovY, 0, 1)) : d.base.oy
                    });
                } else if (d.type === 'h') {
                    const nh = clamp(d.h0 + dy, 80, 1600);
                    setLiveBoth({ ...d.base, ar: round(d.fw / nh) });
                } else if (d.type === 'w') {
                    const sign = align === 'right' ? -1 : 1;
                    const grow = (align === 'center' ? 2 : 1) * sign * dx;
                    setLiveBoth({ ...d.base, w: round(clamp(((d.w0 + grow) / d.pw) * 100, 20, 100), 1) });
                }
            };

            const onUp = () => {
                if (!drag.current) return;
                drag.current = null;
                if (liveRef.current) setImageCfg(id, liveRef.current);
                setLiveBoth(null);
            };

            const setZoom = (z) => setImageCfg(id, { ...c, zoom: round(clamp(z, 1, 4), 3) });
            const setAlign = (a) => setImageCfg(id, { ...c, align: a });
            const sideLeft = align === 'right';

            const outline = !active ? '' : isSel
                ? 'outline outline-2 outline-gold outline-offset-2'
                : 'outline outline-2 outline-dashed outline-gold/60 outline-offset-2 hover:outline-gold';

            return (
                <div ref={wrapRef} className={`${wrapClass} ${alignClass}`} style={wrapStyle}>
                    <div
                        ref={frameRef}
                        className={`relative overflow-hidden ${frameClass} ${outline} ${active ? 'select-none' : ''}`}
                        style={{ ...frameStyle, cursor: active ? (isSel ? 'grab' : 'pointer') : undefined }}
                        onPointerDown={onFrameDown}
                        onPointerMove={onMove}
                        onPointerUp={onUp}
                        onPointerCancel={onUp}
                    >
                        <img
                            ref={imgRef}
                            loading={eager ? 'eager' : 'lazy'}
                            decoding="async"
                            onError={(e) => { e.target.style.visibility = 'hidden'; }}
                            src={src || undefined}
                            alt={alt}
                            draggable={false}
                            onLoad={(e) => setNat({ w: e.target.naturalWidth, h: e.target.naturalHeight })}
                            className={`${active ? 'pointer-events-none' : imgClass}`}
                            style={imgStyle}
                        />
                        {children}

                        {isSel && (
                            <>
                                <div
                                    onPointerDown={(e) => e.stopPropagation()}
                                    className="absolute top-2 left-2 z-30 flex items-center gap-1.5 bg-espresso-900/90 text-white text-[11px] rounded-xl px-2.5 py-1.5 shadow-lg backdrop-blur"
                                    style={{ cursor: 'default' }}
                                >
                                    <button type="button" onClick={() => setZoom(c.zoom - 0.1)} className="w-6 h-6 rounded-md bg-white/15 hover:bg-white/30 text-base leading-none">−</button>
                                    <input type="range" min="1" max="4" step="0.02" value={c.zoom} onChange={(e) => setZoom(parseFloat(e.target.value))} className="w-20 sm:w-28" style={{ accentColor: '#C49747' }} />
                                    <button type="button" onClick={() => setZoom(c.zoom + 0.1)} className="w-6 h-6 rounded-md bg-white/15 hover:bg-white/30 text-base leading-none">+</button>
                                    <span className="tabular-nums w-8 text-center">{c.zoom.toFixed(1)}×</span>
                                    {canResizeWidth && ['left', 'center', 'right'].map((a) => (
                                        <button key={a} type="button" onClick={() => setAlign(a)} className={`px-1.5 h-6 rounded-md ${align === a ? 'bg-gold' : 'bg-white/15 hover:bg-white/30'}`}>
                                            {a === 'left' ? 'Trái' : a === 'right' ? 'Phải' : 'Giữa'}
                                        </button>
                                    ))}
                                    <button type="button" onClick={() => setImageCfg(id, null)} className="px-2 h-6 rounded-md bg-white/15 hover:bg-red-500/80">Đặt lại</button>
                                </div>
                                <div
                                    onPointerDown={(e) => onHandleDown(e, 'h')}
                                    title="Kéo lên/xuống để đổi chiều cao khung"
                                    className="absolute bottom-0 left-1/2 -translate-x-1/2 w-20 h-4 rounded-t-xl bg-gold shadow z-30 flex items-center justify-center"
                                    style={{ cursor: 'ns-resize', touchAction: 'none' }}
                                ><span className="w-8 h-0.5 bg-white/80 rounded"></span></div>
                                {canResizeWidth && (
                                    <div
                                        onPointerDown={(e) => onHandleDown(e, 'w')}
                                        title="Kéo sang trái/phải để đổi chiều rộng khung"
                                        className={`absolute top-1/2 -translate-y-1/2 h-20 w-4 bg-gold shadow z-30 flex items-center justify-center ${sideLeft ? 'left-0 rounded-r-xl' : 'right-0 rounded-l-xl'}`}
                                        style={{ cursor: 'ew-resize', touchAction: 'none' }}
                                    ><span className="h-8 w-0.5 bg-white/80 rounded"></span></div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            );
        }

        /* ---------- Ảnh nền trang trí (mờ nhẹ, tự do vị trí / kích thước) ---------- */
        function BgItem({ item, index, count }) {
            const { editing, mode, layout, setBgCfg, selected, setSelected } = React.useContext(EditCtx);
            const [live, setLive] = useState(null);
            const liveRef = useRef(null);
            const drag = useRef(null);
            const boxRef = useRef(null);
            const cfg = live || bgCfgOf(item, index, count, layout);
            const active = editing && mode === 'bg';
            const sid = 'bg:' + item.key;
            const isSel = active && selected === sid;

            const f = cfg.feather;
            const maskImg = f > 0
                ? `linear-gradient(to right, transparent 0, #000 ${f}%, #000 ${100 - f}%, transparent 100%), linear-gradient(to bottom, transparent 0, #000 ${f}%, #000 ${100 - f}%, transparent 100%)`
                : 'none';

            const setLiveBoth = (v) => { liveRef.current = v; setLive(v); };

            const onDown = (e) => {
                if (!active) return;
                if (e.button !== undefined && e.button !== 0) return;
                e.stopPropagation();
                setSelected(sid);
                const layer = e.currentTarget.parentElement.getBoundingClientRect();
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
                drag.current = { type: 'move', x: e.clientX, y: e.clientY, base: cfg, lw: layer.width, lh: layer.height };
            };

            const onHandleDown = (e) => {
                e.stopPropagation();
                if (e.button !== undefined && e.button !== 0) return;
                setSelected(sid);
                const layer = boxRef.current.parentElement.getBoundingClientRect();
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
                const W0 = boxRef.current.offsetWidth, H0 = boxRef.current.offsetHeight || 1;
                drag.current = { type: 'size', x: e.clientX, y: e.clientY, base: cfg, lw: layer.width, W0, ratio: W0 / H0 };
            };

            const onMove = (e) => {
                const d = drag.current;
                if (!d) return;
                const dx = e.clientX - d.x, dy = e.clientY - d.y;
                if (d.type === 'move') {
                    setLiveBoth({ ...d.base, x: round(clamp(d.base.x + (dx / d.lw) * 100, -10, 110), 2), y: round(clamp(d.base.y + (dy / d.lh) * 100, -5, 105), 2) });
                } else {
                    const th = (d.base.rotate * Math.PI) / 180;
                    const lx = dx * Math.cos(th) + dy * Math.sin(th);
                    const ly = -dx * Math.sin(th) + dy * Math.cos(th);
                    const newW = Math.max(40, d.W0 + lx + ly * d.ratio);
                    setLiveBoth({ ...d.base, w: round(clamp((newW / d.lw) * 100, 3, 150), 2) });
                }
            };

            const onUp = () => {
                if (!drag.current) return;
                drag.current = null;
                if (liveRef.current) setBgCfg(item.key, liveRef.current);
                setLiveBoth(null);
            };

            return (
                <div
                    ref={boxRef}
                    onPointerDown={onDown}
                    onPointerMove={onMove}
                    onPointerUp={onUp}
                    onPointerCancel={onUp}
                    className={active ? (isSel ? 'outline outline-2 outline-gold' : 'outline outline-2 outline-dashed outline-gold/60') : ''}
                    style={{
                        position: 'absolute', left: cfg.x + '%', top: cfg.y + '%', width: cfg.w + '%',
                        transform: `translate(-50%, -50%) rotate(${cfg.rotate}deg)`,
                        zIndex: cfg.z, pointerEvents: active ? 'auto' : 'none',
                        touchAction: isSel ? 'none' : 'auto', cursor: active ? (isSel ? 'move' : 'pointer') : 'default'
                    }}
                >
                    <img
                        src={item.src}
                        alt=""
                        draggable={false}
                        style={{
                            display: 'block', width: '100%', height: 'auto', pointerEvents: 'none', userSelect: 'none',
                            opacity: cfg.opacity, filter: cfg.blur ? `blur(${cfg.blur}px)` : undefined,
                            WebkitMaskImage: maskImg, maskImage: maskImg, WebkitMaskComposite: 'source-in', maskComposite: 'intersect'
                        }}
                    />
                    {isSel && (
                        <div
                            onPointerDown={onHandleDown}
                            title="Kéo để đổi kích thước"
                            className="absolute -bottom-3 -right-3 w-6 h-6 rounded-full bg-gold border-2 border-white shadow-lg"
                            style={{ cursor: 'nwse-resize', touchAction: 'none' }}
                        ></div>
                    )}
                </div>
            );
        }

        function BgLayer({ items }) {
            const { editing, mode } = React.useContext(EditCtx);
            if (!items.length) return null;
            const front = editing && mode === 'bg';
            return (
                <div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: front ? 30 : 0 }} aria-hidden={!front}>
                    {items.map((it, i) => <BgItem key={it.key} item={it} index={i} count={items.length} />)}
                </div>
            );
        }

        /* ---------- Lưu layout lên GitHub (data/layout.json) ---------- */
        async function saveLayoutToGithub(token, json) {
            const host = location.hostname;
            const isGh = /\.github\.io$/.test(host);
            const owner = isGh ? host.split('.')[0] : 'quocvo209';
            const repo = isGh ? host : 'quocvo209.github.io';
            const url = `https://api.github.com/repos/${owner}/${repo}/contents/data/layout.json`;
            const headers = { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' };
            let sha;
            const cur = await fetch(url, { headers });
            if (cur.ok) sha = (await cur.json()).sha;
            else if (cur.status === 401 || cur.status === 403) throw new Error('Token không đúng hoặc không có quyền ghi (cần quyền "Contents: Read and write").');
            else if (cur.status !== 404) throw new Error('GitHub báo lỗi ' + cur.status);
            const body = { message: 'Cập nhật bố cục hình ảnh (chỉnh trực tiếp trên web)', content: btoa(unescape(encodeURIComponent(json))) };
            if (sha) body.sha = sha;
            const put = await fetch(url, { method: 'PUT', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
            if (put.status === 401 || put.status === 403) throw new Error('Token không có quyền ghi vào repo này.');
            if (put.status === 404) throw new Error('Không tìm thấy repo ' + owner + '/' + repo + ' hoặc token chưa được cấp quyền cho repo này.');
            if (!put.ok) throw new Error('Lưu thất bại (mã ' + put.status + ').');
        }

        function PublishModal({ json, onClose, onSaved }) {
            const [token, setToken] = useState(LS.get(TOKEN_KEY) || '');
            const [st, setSt] = useState({ s: 'idle', msg: '' });
            const publish = async () => {
                const t = token.trim();
                if (!t) { setSt({ s: 'error', msg: 'Bạn chưa nhập token GitHub.' }); return; }
                setSt({ s: 'saving', msg: 'Đang lưu lên GitHub…' });
                try {
                    await saveLayoutToGithub(t, json);
                    LS.set(TOKEN_KEY, t);
                    if (onSaved) onSaved();
                    setSt({ s: 'ok', msg: 'Đã lưu! Web sẽ cập nhật cho mọi người sau khoảng 1–2 phút (GitHub Pages cần build lại).' });
                } catch (err) {
                    setSt({ s: 'error', msg: String(err.message || err) });
                }
            };
            const copy = async () => {
                try { await navigator.clipboard.writeText(json); setSt({ s: 'ok', msg: 'Đã sao chép JSON. Dán vào file data/layout.json trên GitHub rồi Commit.' }); }
                catch (e) { setSt({ s: 'error', msg: 'Không sao chép được. Hãy bấm vào ô JSON, Ctrl+A rồi Ctrl+C.' }); }
            };
            const download = () => {
                const a = document.createElement('a');
                a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
                a.download = 'layout.json';
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 1000);
            };
            return (
                <div className="fixed inset-0 z-[80] bg-espresso-900/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
                    <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-2xl max-h-[90vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-start justify-between mb-3">
                            <h3 className="font-bold text-lg">Lưu bố cục lên web</h3>
                            <button type="button" onClick={onClose} className="w-8 h-8 rounded-full bg-beige-100 hover:bg-red-100 text-lg leading-none">×</button>
                        </div>
                        <p className="text-sm text-espresso-800/80 mb-3">
                            Dán <b>GitHub token</b> một lần duy nhất (lưu trong trình duyệt của bạn). Lần sau chỉ cần bấm nút Lưu.
                        </p>
                        <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_xxxxxxxx…" className="w-full border border-beige-300 rounded-xl px-3 py-2 text-sm mb-2" />
                        <p className="text-[11px] text-espresso-800/60 mb-4 leading-relaxed">
                            Tạo token: GitHub → Settings → Developer settings → Personal access tokens → <i>Fine-grained tokens</i> → chọn đúng repo <b>quocvo209.github.io</b> → Permissions → <b>Contents: Read and write</b>.
                        </p>
                        <button type="button" onClick={publish} disabled={st.s === 'saving'} className="w-full py-2.5 rounded-xl bg-gold text-white font-semibold hover:bg-gold-light disabled:opacity-60">
                            {st.s === 'saving' ? 'Đang lưu…' : 'Lưu lên web'}
                        </button>
                        {st.msg && <p className={`text-sm mt-3 ${st.s === 'error' ? 'text-red-600' : 'text-green-700'}`}>{st.msg}</p>}
                        <div className="border-t border-beige-200 mt-5 pt-4">
                            <p className="text-xs text-espresso-800/70 mb-2">Hoặc lưu thủ công: tải / sao chép nội dung bên dưới, dán vào file <code>data/layout.json</code> trên GitHub.</p>
                            <textarea readOnly value={json} onFocus={(e) => e.target.select()} className="w-full h-28 border border-beige-300 rounded-xl p-2 text-[11px] font-mono mb-2"></textarea>
                            <div className="flex gap-2">
                                <button type="button" onClick={copy} className="flex-1 py-2 rounded-xl bg-beige-100 hover:bg-beige-200 text-sm font-medium">Sao chép JSON</button>
                                <button type="button" onClick={download} className="flex-1 py-2 rounded-xl bg-beige-100 hover:bg-beige-200 text-sm font-medium">Tải layout.json</button>
                            </div>
                        </div>
                    </div>
                </div>
            );
        }

        const SliderRow = ({ label, value, min, max, step, unit = '', onChange }) => (
            <label className="flex items-center gap-2 text-xs">
                <span className="w-20 shrink-0 text-white/80">{label}</span>
                <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="flex-1 min-w-0" style={{ accentColor: '#C49747' }} />
                <span className="w-12 text-right tabular-nums">{Math.round(value * 100) / 100}{unit}</span>
            </label>
        );

        function EditorBar({ mode, setMode, dirty, bgItems, layout, selected, setBgCfg, onPublish, onDiscard }) {
            const selIdx = (mode === 'bg' && selected) ? bgItems.findIndex((b) => 'bg:' + b.key === selected) : -1;
            const sel = selIdx >= 0 ? bgItems[selIdx] : null;
            const cfg = sel ? bgCfgOf(sel, selIdx, bgItems.length, layout) : null;
            const upd = (patch) => setBgCfg(sel.key, { ...cfg, ...patch });
            const zs = bgItems.map((b, i) => bgCfgOf(b, i, bgItems.length, layout).z);
            // Bảng chỉnh nằm ở phía đối diện với ảnh đang chọn để không che ảnh
            const panelSide = cfg && cfg.x > 50 ? 'left-3' : 'right-3';
            return (
                <>
                    {sel && (
                        <div className={`fixed top-24 ${panelSide} z-[70] w-64 max-w-[calc(100vw-1.5rem)] bg-espresso-900/95 text-white rounded-2xl p-3 shadow-2xl space-y-1.5`} onPointerDown={(e) => e.stopPropagation()}>
                            <p className="text-[11px] font-bold text-gold-light pb-1">Chỉnh ảnh nền đang chọn</p>
                            <SliderRow label="Độ đậm" value={Math.round(cfg.opacity * 100)} min={3} max={100} step={1} unit="%" onChange={(v) => upd({ opacity: round(v / 100, 2) })} />
                            <SliderRow label="Làm nhòe" value={cfg.blur} min={0} max={40} step={1} unit="px" onChange={(v) => upd({ blur: v })} />
                            <SliderRow label="Viền mờ" value={cfg.feather} min={0} max={50} step={1} unit="%" onChange={(v) => upd({ feather: v })} />
                            <SliderRow label="Xoay" value={cfg.rotate} min={-180} max={180} step={1} unit="°" onChange={(v) => upd({ rotate: v })} />
                            <SliderRow label="Kích thước" value={cfg.w} min={3} max={150} step={0.5} unit="%" onChange={(v) => upd({ w: v })} />
                            <div className="flex flex-wrap gap-2 pt-1">
                                <button type="button" onClick={() => upd({ z: Math.max(...zs) + 1 })} className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/30 text-[11px]">Đưa lên trên</button>
                                <button type="button" onClick={() => upd({ z: Math.min(...zs) - 1 })} className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/30 text-[11px]">Đưa xuống dưới</button>
                                <button type="button" onClick={() => setBgCfg(sel.key, null)} className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-red-500/80 text-[11px]">Đặt lại ảnh này</button>
                            </div>
                        </div>
                    )}
                    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[70] w-[calc(100%-1.5rem)] max-w-3xl flex flex-col gap-2" onPointerDown={(e) => e.stopPropagation()}>
                        {mode === 'bg' && bgItems.length === 0 && (
                            <div className="bg-espresso-900/95 text-white text-xs rounded-2xl p-3 shadow-2xl">
                                Chưa có ảnh nền nào. Vào CMS → <b>Ảnh nền trang trí</b> để tải ảnh lên (chọn nhiều ảnh cùng lúc được), rồi quay lại đây để sắp xếp.
                            </div>
                        )}
                        {mode === 'bg' && bgItems.length > 0 && !sel && (
                            <div className="bg-espresso-900/95 text-white text-xs rounded-2xl p-3 shadow-2xl">
                                Bấm vào một ảnh nền để chọn, kéo để di chuyển, kéo chấm vàng ở góc để đổi kích thước.
                            </div>
                        )}
                        <div className="bg-espresso-900 text-white rounded-2xl px-3 py-2.5 shadow-2xl flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-bold text-gold-light hidden sm:inline">Chế độ chỉnh sửa</span>
                            <div className="flex bg-white/10 rounded-xl p-0.5">
                                <button type="button" onClick={() => setMode('image')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${mode === 'image' ? 'bg-gold text-white' : 'text-white/80 hover:bg-white/10'}`}>Ảnh trong trang</button>
                                <button type="button" onClick={() => setMode('bg')} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${mode === 'bg' ? 'bg-gold text-white' : 'text-white/80 hover:bg-white/10'}`}>Ảnh nền ({bgItems.length})</button>
                            </div>
                            <div className="flex-1"></div>
                            {dirty && <span className="text-[11px] text-amber-300">● Chưa lưu</span>}
                            <button type="button" onClick={onDiscard} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs">Hoàn tác</button>
                            <button type="button" onClick={onPublish} className="px-4 py-1.5 rounded-lg bg-gold hover:bg-gold-light text-white text-xs font-bold">Lưu lên web</button>
                            <a href={location.pathname} className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs">Thoát</a>
                        </div>
                    </div>
                </>
            );
        }

        function App() {
            const [projectsRaw, setProjectsRaw] = useState([]);
            const [ytTitles, setYtTitles] = useState({});
            const [btsAlbums, setBtsAlbums] = useState([]);
            const [openAlbum, setOpenAlbum] = useState(null);
            const [photoIdx, setPhotoIdx] = useState(null);
            const [projLimit, setProjLimit] = useState(PAGE_SIZE);
            const [albumLimit, setAlbumLimit] = useState(ALBUM_PAGE_SIZE);
            const [bgItems, setBgItems] = useState([]);
            const [activeCategory, setActiveCategory] = useState('All');
            const [selectedProject, setSelectedProject] = useState(null);
            const [site, setSite] = useState(defaultSite);
            const [services, setServices] = useState([]);
            const [testimonials, setTestimonials] = useState([]);
            const [menuOpen, setMenuOpen] = useState(false);
            const [scrolled, setScrolled] = useState(false);
            const [scrolledFar, setScrolledFar] = useState(false);
            useEffect(() => {
                const on = () => { setScrolled(window.scrollY > 24); setScrolledFar(window.scrollY > 700); };
                on(); window.addEventListener('scroll', on, { passive: true });
                return () => window.removeEventListener('scroll', on);
            }, []);

            // --- Chế độ chỉnh sửa hình ảnh (mở web với ?edit) ---
            const editing = EDIT_MODE;
            const [layout, setLayout] = useState({ images: {}, backgrounds: {} });
            const [selected, setSelected] = useState(null);
            const [mode, setModeState] = useState('image');
            const [dirty, setDirty] = useState(false);
            const [publishOpen, setPublishOpen] = useState(false);

            useEffect(() => {
                loadObject('data/projects.json').then(d => {
                    const detailed = toList(d.projects).filter(p => p && (p.url || p.title));
                    const bulk = parseBulkLinks(d.bulk_links, d.bulk_category);
                    let list = [...detailed, ...bulk];
                    if (d.newest_first) list = list.reverse();
                    setProjectsRaw(list.map(normalizeProject));
                });
                loadObject('data/bts.json').then(d => {
                    let albums = toList(d.albums).filter(a => a && (toList(a.images).length || a.cover));
                    // Tương thích dữ liệu cũ (ảnh lẻ): gom hết vào 1 album chung
                    const legacy = [
                        ...toList(d.bts).filter(b => b && b.image).map(b => b.image),
                        ...toList(d.bulk_images).filter(Boolean)
                    ];
                    if (legacy.length) albums = [...albums, { title: 'Ảnh hậu trường khác', images: legacy }];
                    setBtsAlbums(albums.map(normalizeAlbum).filter(a => a.images.length));
                });
                loadObject('data/services.json').then(d => setServices(toList(d.services).filter(s => s && s.name).map(s => ({
                    ...s, features: String(s.features || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean)
                }))));
                loadObject('data/testimonials.json').then(d => setTestimonials(toList(d.testimonials).filter(t => t && t.quote)));
                loadObject('data/backgrounds.json').then(d => {
                    setBgItems(toList(d.images).filter(Boolean).map(src => ({ key: src, src: asset(src) })));
                });
                fetch('data/site.json', { cache: 'no-cache' })
                    .then(r => r.ok ? r.json() : Promise.reject())
                    .then(d => setSite(prev => ({ hero: { ...prev.hero, ...d.hero }, about: { ...prev.about, ...d.about }, contact: { ...prev.contact, ...d.contact } })))
                    .catch(() => {});
                loadObject('data/layout.json').then(d => {
                    if (EDIT_MODE) {
                        const draft = LS.get(DRAFT_KEY);
                        if (draft) {
                            try { setLayout(normLayout(JSON.parse(draft))); setDirty(true); return; } catch (e) {}
                        }
                    }
                    setLayout(normLayout(d));
                });
            }, []);

            useEffect(() => {
                projectsRaw.filter(p => !p.title && p.vid).forEach(p => {
                    fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + p.vid))
                        .then(r => r.ok ? r.json() : Promise.reject())
                        .then(j => j && j.title && setYtTitles(prev => ({ ...prev, [p.vid]: j.title })))
                        .catch(() => {});
                });
            }, [projectsRaw]);

            // Khoá cuộn trang khi đang mở album / video
            useEffect(() => {
                document.body.style.overflow = (openAlbum || selectedProject) ? 'hidden' : '';
                return () => { document.body.style.overflow = ''; };
            }, [openAlbum, selectedProject]);

            useEffect(() => {
                if (editing && dirty) LS.set(DRAFT_KEY, JSON.stringify(layout));
            }, [layout, dirty]);


            const setImageCfg = (id, cfg) => {
                setLayout(prev => {
                    const images = { ...prev.images };
                    if (cfg) images[id] = cfg; else delete images[id];
                    return { ...prev, images };
                });
                setDirty(true);
            };
            const setBgCfg = (key, cfg) => {
                setLayout(prev => {
                    const backgrounds = { ...prev.backgrounds };
                    if (cfg) backgrounds[key] = cfg; else delete backgrounds[key];
                    return { ...prev, backgrounds };
                });
                setDirty(true);
            };
            const setMode = (m) => { setModeState(m); setSelected(null); };
            const discardDraft = () => {
                if (!window.confirm('Bỏ mọi thay đổi chưa lưu và quay về bố cục đang đăng trên web?')) return;
                LS.del(DRAFT_KEY);
                location.reload();
            };
            const ctx = { editing, mode, layout, setImageCfg, setBgCfg, selected, setSelected };

            const closeAlbum = () => { setOpenAlbum(null); setPhotoIdx(null); };
            const stepPhoto = (d) => setPhotoIdx(i => {
                if (i === null || !openAlbum || openAlbum.images.length < 2) return i;
                const n = openAlbum.images.length;
                return (i + d + n) % n;
            });

            useEffect(() => {
                const onKey = (e) => {
                    if (e.key === 'Escape') {
                        if (photoIdx !== null) setPhotoIdx(null);
                        else { setSelectedProject(null); setOpenAlbum(null); }
                    }
                    else if (openAlbum && photoIdx !== null && e.key === 'ArrowRight') stepPhoto(1);
                    else if (openAlbum && photoIdx !== null && e.key === 'ArrowLeft') stepPhoto(-1);
                };
                window.addEventListener('keydown', onKey);
                return () => window.removeEventListener('keydown', onKey);
            }, [openAlbum, photoIdx]);

            const projects = projectsRaw.map(p => p.title ? p : { ...p, title: ytTitles[p.vid] || 'Video' });
            const pickCategory = (cat) => { setActiveCategory(cat); setProjLimit(PAGE_SIZE); };
            const categories = [...new Set(projects.map(p => p.category))];
            const filteredProjects = activeCategory === 'All'
                ? projects
                : projects.filter(p => p.category === activeCategory);
            const shownProjects = editing ? filteredProjects : filteredProjects.slice(0, projLimit);
            const hiddenProjects = filteredProjects.length - shownProjects.length;
            const shownAlbums = editing ? btsAlbums : btsAlbums.slice(0, albumLimit);
            const hiddenAlbums = btsAlbums.length - shownAlbums.length;

            const skills = toList(site.about.skills).filter(Boolean);
            const hasSvc = services.length > 0, hasTes = testimonials.length > 0, hasBts = btsAlbums.length > 0;
            const nav = [['portfolio', 'Dự án'], ['about', 'Giới thiệu'], hasSvc && ['services', 'Dịch vụ'], hasBts && ['behind-the-scenes', 'Hậu trường'], ['contact', 'Liên hệ']].filter(Boolean);
            const tel = (site.contact.phone || '').replace(/[^\d+]/g, '');
            const showreelId = (String(site.hero.showreel || '').match(/(?:youtu\.be\/|embed\/|watch\?v=|shorts\/|v\/)([\w-]{11})/) || [])[1];
            const heroSrc = site.hero.image ? asset(site.hero.image) : (showreelId ? `https://img.youtube.com/vi/${showreelId}/maxresdefault.jpg` : '');
            const playShowreel = () => showreelId && setSelectedProject({ title: 'Showreel', url: parseYoutubeUrl('https://youtu.be/' + showreelId).embedUrl, short: false, desc: '' });
            const embed = (u) => u + (u.includes('?') ? '&' : '?') + 'autoplay=1';
            const photo = openAlbum && photoIdx !== null ? openAlbum.images[photoIdx] : null;
            const modalOpen = !!(openAlbum || selectedProject);

            return (
                <EditCtx.Provider value={ctx}>
                <div className={`relative isolate min-h-screen bg-ink-950 text-beige-100 overflow-x-clip ${editing ? 'pb-44' : ''}`}>
                    <BgLayer items={bgItems} />
                    <div className="relative z-10" onPointerDown={editing ? () => setSelected(null) : undefined}>

                    {/* ===== NỀN ÁNH SÁNG ẤM (để lớp kính có thứ phía sau mà khúc xạ) ===== */}
                    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
                        <div className="absolute -top-40 -left-40 w-[42rem] h-[42rem] rounded-full blur-[120px] opacity-[.22]" style={{ background: '#86654A' }}></div>
                        <div className="absolute top-1/3 -right-48 w-[38rem] h-[38rem] rounded-full blur-[130px] opacity-[.14]" style={{ background: '#DCCFBA' }}></div>
                        <div className="absolute -bottom-48 left-1/4 w-[40rem] h-[40rem] rounded-full blur-[130px] opacity-[.18]" style={{ background: '#644A35' }}></div>
                    </div>

                    {/* ===== HEADER: thanh kính nổi dạng viên thuốc ===== */}
                    <header className="fixed top-3 md:top-4 inset-x-0 z-40 px-3 md:px-6">
                        <div className={`glass mx-auto max-w-5xl rounded-full h-14 pl-5 pr-2 flex items-center justify-between gap-4 transition-[background-color] duration-300 ${scrolled || menuOpen ? 'bg-ink-900/40' : ''}`}>
                            <a href="#top" className="font-heading font-semibold tracking-tight text-[15px] whitespace-nowrap">Quốc Võ<span className="text-beige-100/45 font-normal"> Production</span></a>
                            <nav className="hidden lg:flex items-center gap-1 text-[13px] text-beige-100/70 whitespace-nowrap">
                                {nav.map(([id, label]) => <a key={id} href={'#' + id} className="px-3.5 py-2 rounded-full hover:text-beige-50 hover:bg-white/[.06] transition-colors">{label}</a>)}
                            </nav>
                            <div className="flex items-center gap-1.5">
                                <a href={site.contact.zalo_url} target="_blank" rel="noopener" className="hidden sm:inline-flex items-center gap-2 whitespace-nowrap text-[13px] font-medium pl-3 pr-4 h-10 rounded-full bg-beige-100 text-ink-950 hover:bg-beige-50 transition-colors"><ZaloLogo className="w-5 h-5" /> Nhắn Zalo</a>
                                <button type="button" aria-label="Menu" onClick={() => setMenuOpen(o => !o)} className="lg:hidden w-10 h-10 rounded-full hover:bg-white/10 flex items-center justify-center"><Icon name={menuOpen ? 'x' : 'menu'} /></button>
                            </div>
                        </div>
                        {menuOpen && (
                            <nav className="glass lg:hidden mx-auto max-w-5xl mt-2 rounded-[28px] p-2 flex flex-col text-[15px]">
                                {nav.map(([id, label]) => <a key={id} href={'#' + id} onClick={() => setMenuOpen(false)} className="px-4 py-3 rounded-2xl text-beige-100/85 hover:bg-white/[.06]">{label}</a>)}
                                <a href={site.contact.zalo_url} target="_blank" rel="noopener" className="sm:hidden m-1 mt-2 inline-flex items-center justify-center gap-2 h-12 rounded-2xl bg-beige-100 text-ink-950 font-medium"><ZaloLogo className="w-5 h-5" /> Nhắn Zalo</a>
                            </nav>
                        )}
                    </header>

                    {/* ===== HERO ===== */}
                    <section id="top" className="relative pt-36 md:pt-44 pb-16 md:pb-24 px-5 md:px-8 max-w-6xl mx-auto text-center">
                        <Reveal><p className="inline-flex items-center gap-2 text-[13px] text-beige-100/55">{site.hero.badge}</p></Reveal>
                        <Reveal delay={60}><h1 className="mt-5 mx-auto max-w-4xl font-heading font-semibold tracking-[-0.03em] leading-[1.06] text-[2.5rem] sm:text-6xl md:text-7xl text-balance" style={{ background: 'linear-gradient(180deg, #F7F2EA 30%, #C7B497 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>{site.hero.title}</h1></Reveal>
                        <Reveal delay={120}><p className="mt-6 mx-auto max-w-xl text-base md:text-xl text-beige-100/60 leading-relaxed">{site.hero.description}</p></Reveal>
                        <Reveal delay={180}>
                            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
                                <a href="#portfolio" className="glass-btn inline-flex items-center gap-2 h-12 px-6 rounded-full bg-beige-100 text-ink-950 font-medium hover:!bg-beige-50">Xem dự án <Icon name="arrow" className="w-4 h-4" /></a>
                                <a href="#contact" className="glass glass-btn inline-flex items-center gap-2 h-12 px-6 rounded-full font-medium">Liên hệ</a>
                            </div>
                        </Reveal>
                        {heroSrc && (
                            <Reveal delay={240} className="relative mt-14 md:mt-20 text-left">
                                <div className={showreelId && !editing ? 'cursor-pointer' : ''} onClick={() => { if (!editing) playShowreel(); }}>
                                    <EditableImage id="hero" eager src={heroSrc} alt="Quốc Võ đang quay phim"
                                        frameClass="aspect-[4/3] sm:aspect-[16/10] md:aspect-[21/9] rounded-[28px] md:rounded-[36px] bg-ink-800 group shadow-[0_40px_120px_-40px_rgba(0,0,0,.9)]">
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent pointer-events-none"></div>
                                        {showreelId && !editing && (
                                            <span className="glass absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 md:w-20 md:h-20 rounded-full flex items-center justify-center pointer-events-none group-hover:scale-105 transition-transform"><Icon name="play" className="w-6 h-6 md:w-7 md:h-7 fill-current ml-1" /></span>
                                        )}
                                        <div className="glass absolute left-3 bottom-3 md:left-6 md:bottom-6 rounded-2xl md:rounded-3xl px-4 py-3 md:px-5 md:py-4 pointer-events-none">
                                            <p className="font-heading font-semibold text-sm md:text-base">{site.about.image_name || 'Quốc Võ'}</p>
                                            <p className="text-xs md:text-[13px] text-beige-100/70">{showreelId ? 'Bấm để xem showreel' : (site.about.image_role || 'Videographer & Editor')}</p>
                                        </div>
                                    </EditableImage>
                                </div>
                            </Reveal>
                        )}
                    </section>

                    {/* ===== DỰ ÁN ===== */}
                    <section id="portfolio" className="py-20 md:py-28 px-5 md:px-8 max-w-6xl mx-auto scroll-mt-20">
                        <Reveal><SectionHead eyebrow="Dự án" title="Một số dự án đã làm." sub="TVC, MV và video ngắn cho mạng xã hội. Bấm vào để xem video." /></Reveal>
                        {categories.length > 1 && (
                            <Reveal>
                                <div className="mt-8 flex justify-center">
                                    <div className="glass inline-flex flex-wrap justify-center gap-1 p-1 rounded-full">
                                        {['All', ...categories].map(cat => (
                                            <button key={cat} type="button" onClick={() => pickCategory(cat)} className={`px-4 md:px-5 h-9 rounded-full text-[13px] font-medium transition-colors ${activeCategory === cat ? 'bg-beige-100 text-ink-950' : 'text-beige-100/70 hover:text-beige-50'}`}>
                                                {cat === 'All' ? 'Tất cả' : cat}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </Reveal>
                        )}
                        {projects.length === 0 ? (
                            <p className="mt-10 text-center text-beige-100/40 py-16 rounded-3xl border border-dashed border-white/15">Chưa có video nào. Hãy thêm trong CMS → Video dự án.</p>
                        ) : (
                            <>
                                <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-9">
                                    {shownProjects.map(p => (
                                        <Reveal key={p.key + p.id}>
                                            <article className={`group ${editing ? '' : 'cursor-pointer'}`} onClick={() => { if (!editing) setSelectedProject(p); }}>
                                                <EditableImage id={'project:' + p.key} src={p.thumbnail} alt={p.title} frameClass="aspect-[16/10] rounded-[22px] bg-ink-800" imgClass="group-hover:scale-[1.04] transition-transform duration-700 ease-out">
                                                    {!editing && (
                                                        <span className="glass absolute right-3 bottom-3 w-11 h-11 rounded-full flex items-center justify-center pointer-events-none opacity-90 md:opacity-0 md:translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300"><Icon name="play" className="w-4 h-4 fill-current ml-0.5" /></span>
                                                    )}
                                                    {p.short && <span className="glass absolute left-3 top-3 px-2.5 py-1 rounded-full text-[11px] pointer-events-none">Video dọc</span>}
                                                </EditableImage>
                                                <div className="mt-4 px-1">
                                                    <h3 className="font-medium leading-snug line-clamp-2 text-beige-50">{p.title}</h3>
                                                    <p className="mt-1 text-[13px] text-beige-100/45">{p.category}</p>
                                                    {p.desc && <p className="mt-2 text-sm text-beige-100/55 line-clamp-2">{p.desc}</p>}
                                                </div>
                                            </article>
                                        </Reveal>
                                    ))}
                                </div>
                                {hiddenProjects > 0 && (
                                    <div className="mt-14 text-center"><button type="button" onClick={() => setProjLimit(n => n + PAGE_SIZE)} className="glass glass-btn h-11 px-6 rounded-full text-sm font-medium">Xem thêm video <span className="text-beige-100/45">({hiddenProjects})</span></button></div>
                                )}
                            </>
                        )}
                    </section>

                    {/* ===== GIỚI THIỆU (bố cục bento) ===== */}
                    <section id="about" className="py-20 md:py-28 px-5 md:px-8 max-w-6xl mx-auto scroll-mt-20">
                        <Reveal><SectionHead eyebrow={site.about.badge} title={site.about.heading} /></Reveal>
                        <div className="mt-12 grid md:grid-cols-6 gap-4">
                            <Reveal className="md:col-span-2 md:row-span-2">
                                <EditableImage id="about" src={asset(site.about.image)} alt={site.about.image_name}
                                    wrapClass="h-full" frameClass="aspect-[4/5] md:aspect-auto md:h-full md:min-h-[30rem] rounded-[28px] bg-ink-800">
                                    <div className="glass absolute left-3 right-3 bottom-3 rounded-2xl px-4 py-3 pointer-events-none">
                                        <p className="font-heading font-semibold">{site.about.image_name}</p>
                                        <p className="text-[13px] text-beige-100/70">{[site.about.image_role, site.about.image_location].filter(Boolean).join(' · ')}</p>
                                    </div>
                                </EditableImage>
                            </Reveal>
                            <Reveal delay={60} className="md:col-span-4">
                                <div className="glass h-full rounded-[28px] p-7 md:p-10 space-y-4 text-beige-100/70 leading-[1.8] md:text-[1.0625rem] [&_strong]:text-beige-50 [&_strong]:font-medium">
                                    {String(site.about.paragraph || '').split(/\n\s*\n/).map((para, i) => <p key={i}>{renderBold(para)}</p>)}
                                </div>
                            </Reveal>
                            {(site.about.stat1_number || site.about.stat2_number) && (
                                <Reveal delay={100} className="md:col-span-2">
                                    <div className="glass h-full rounded-[28px] p-6 md:p-7 grid grid-cols-2 gap-4">
                                        {[[site.about.stat1_number, site.about.stat1_label], [site.about.stat2_number, site.about.stat2_label]].filter(([n]) => n).map(([n, l], i) => (
                                            <div key={i} className={`flex flex-col justify-between gap-6 ${i ? 'pl-4 border-l border-white/[.08]' : ''}`}>
                                                <span className="font-heading text-4xl lg:text-5xl font-semibold tracking-tight text-beige-50">{n}</span>
                                                <span className="text-[13px] text-beige-100/55 leading-snug">{l}</span>
                                            </div>
                                        ))}
                                    </div>
                                </Reveal>
                            )}
                            <Reveal delay={180} className="md:col-span-2">
                                <div className="glass h-full rounded-[28px] p-6 space-y-5 text-sm">
                                    {skills.length > 0 && <div><p className="text-[13px] text-beige-100/45 mb-2">Công việc</p><div className="flex flex-wrap gap-1.5">{skills.map(s => <span key={s} className="px-3 py-1 rounded-full bg-white/[.06] text-beige-100/85 text-[13px]">{s}</span>)}</div></div>}
                                    {site.about.software && <div><p className="text-[13px] text-beige-100/45 mb-1.5">Phần mềm</p><p className="text-beige-100/80 leading-relaxed">{site.about.software}</p></div>}
                                </div>
                            </Reveal>
                        </div>
                    </section>

                    {/* ===== DỊCH VỤ (ẩn nếu CMS để trống) ===== */}
                    {hasSvc && (
                        <section id="services" className="py-20 md:py-28 px-5 md:px-8 max-w-6xl mx-auto scroll-mt-20">
                            <Reveal><SectionHead eyebrow="Dịch vụ" title="Mình có thể giúp gì." sub="Chi phí tuỳ độ dài video, số buổi quay và yêu cầu hậu kỳ." /></Reveal>
                            <div className="mt-12 grid md:grid-cols-3 gap-4">
                                {services.map((s, i) => (
                                    <Reveal key={i} delay={i * 60}>
                                        <div className="glass h-full rounded-[28px] p-7 md:p-8 flex flex-col">
                                            <span className="w-10 h-10 rounded-full bg-brown-500/30 text-beige-200 flex items-center justify-center text-sm font-medium tabular-nums">{i + 1}</span>
                                            <h3 className="mt-6 font-heading text-xl font-semibold tracking-tight text-beige-50">{s.name}</h3>
                                            {s.desc && <p className="mt-2 text-sm text-beige-100/60 leading-relaxed">{s.desc}</p>}
                                            {s.features.length > 0 && (
                                                <ul className="mt-6 pt-6 border-t border-white/[.08] space-y-2.5 text-sm text-beige-100/75 flex-1">
                                                    {s.features.map((f, j) => <li key={j} className="flex gap-3"><span className="mt-[.55rem] w-1 h-1 rounded-full bg-brown-300 shrink-0"></span>{f}</li>)}
                                                </ul>
                                            )}
                                            {s.price && !/liên hệ/i.test(s.price) && <p className="mt-6 text-sm text-beige-50">{s.price}</p>}
                                        </div>
                                    </Reveal>
                                ))}
                            </div>
                            <Reveal><p className="mt-8 text-center text-sm text-beige-100/55">Cần báo giá? <a href="#contact" className="text-brown-300 hover:text-beige-100 transition-colors">Nhắn mình kèm mô tả ngắn về dự án ›</a></p></Reveal>
                        </section>
                    )}

                    {/* ===== NHẬN XÉT (ẩn nếu CMS để trống) ===== */}
                    {hasTes && (
                        <section className="py-20 md:py-28 px-5 md:px-8 max-w-6xl mx-auto">
                            <Reveal><SectionHead eyebrow="Khách hàng" title="Phản hồi từ khách hàng." /></Reveal>
                            <div className="mt-12 grid md:grid-cols-3 gap-4">
                                {testimonials.map((t, i) => (
                                    <Reveal key={i} delay={i * 60}>
                                        <figure className="glass h-full p-7 rounded-[28px] flex flex-col">
                                            <blockquote className="text-beige-100/80 leading-relaxed flex-1">“{t.quote}”</blockquote>
                                            <figcaption className="mt-6 flex items-center gap-3">
                                                {t.avatar ? <img src={asset(t.avatar)} alt={t.name} loading="lazy" className="w-10 h-10 rounded-full object-cover" /> : <span className="w-10 h-10 rounded-full bg-brown-500/30 flex items-center justify-center text-sm font-medium">{(t.name || '?').charAt(0)}</span>}
                                                <span><span className="block font-medium text-sm">{t.name}</span><span className="block text-xs text-beige-100/50">{t.role}</span></span>
                                            </figcaption>
                                        </figure>
                                    </Reveal>
                                ))}
                            </div>
                        </section>
                    )}

                    {/* ===== HẬU TRƯỜNG (ALBUM) ===== */}
                    {(hasBts || editing) && (
                        <section id="behind-the-scenes" className="py-20 md:py-28 px-5 md:px-8 max-w-6xl mx-auto scroll-mt-20">
                            <Reveal><SectionHead eyebrow="Hậu trường" title="Ảnh từ các buổi quay." sub="Bấm vào từng album để xem đầy đủ." /></Reveal>
                            <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-9">
                                {shownAlbums.map(a => (
                                    <Reveal key={a.id}>
                                        <article className={`group ${editing ? '' : 'cursor-pointer'}`} onClick={() => { if (!editing) setOpenAlbum(a); }}>
                                            <EditableImage id={'bts:' + a.cover} src={a.cover} alt={a.title} frameClass="aspect-[4/3] rounded-[22px] bg-ink-800" imgClass="group-hover:scale-[1.04] transition-transform duration-700 ease-out">
                                                <span className="glass absolute right-3 bottom-3 px-3 py-1.5 rounded-full text-xs pointer-events-none">{a.images.length} ảnh</span>
                                            </EditableImage>
                                            <div className="mt-4 px-1">
                                                <h3 className="font-medium leading-snug text-beige-50">{a.title}</h3>
                                                <p className="mt-1 text-[13px] text-beige-100/45">{[a.category, a.desc].filter(Boolean).join(' — ')}</p>
                                            </div>
                                        </article>
                                    </Reveal>
                                ))}
                            </div>
                            {hiddenAlbums > 0 && (
                                <div className="mt-14 text-center"><button type="button" onClick={() => setAlbumLimit(n => n + ALBUM_PAGE_SIZE)} className="glass glass-btn h-11 px-6 rounded-full text-sm font-medium">Xem thêm album <span className="text-beige-100/45">({hiddenAlbums})</span></button></div>
                            )}
                        </section>
                    )}

                    {/* ===== LIÊN HỆ ===== */}
                    <section id="contact" className="py-20 md:py-28 px-5 md:px-8 max-w-4xl mx-auto scroll-mt-20">
                        <Reveal>
                            <div className="glass rounded-[36px] px-6 py-12 md:p-16 text-center">
                                <p className="text-[13px] font-medium text-brown-300">Liên hệ</p>
                                <h2 className="mt-3 font-heading text-[2rem] md:text-5xl font-semibold tracking-[-0.03em] leading-tight text-beige-50 text-balance">Cùng làm video thật <span className="whitespace-nowrap">“đã mắt”?</span></h2>
                                <p className="mt-4 mx-auto max-w-lg text-beige-100/60 leading-relaxed">{site.contact.description}</p>
                                <div className="mt-9 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-3">
                                    <a href={site.contact.zalo_url} target="_blank" rel="noopener" className="glass-btn inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-full bg-beige-100 text-ink-950 font-medium hover:!bg-beige-50"><ZaloLogo className="w-5 h-5 shrink-0" />{site.contact.zalo_label}</a>
                                    <a href={site.contact.facebook_url} target="_blank" rel="noopener" className="glass glass-btn inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-full font-medium"><FacebookLogo className="w-5 h-5 shrink-0" />{site.contact.facebook_label}</a>
                                    {tel && <a href={'tel:' + tel} className="glass glass-btn inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-full font-medium"><Icon name="phone" className="w-4 h-4 text-beige-100/70" />{site.contact.phone}</a>}
                                    {site.contact.email && <a href={'mailto:' + site.contact.email} className="glass glass-btn inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-full font-medium"><Icon name="mail" className="w-4 h-4 text-beige-100/70" />{site.contact.email}</a>}
                                </div>
                            </div>
                        </Reveal>
                    </section>

                    <footer className="max-w-6xl mx-auto px-5 md:px-8 pt-6 pb-24 sm:pb-10 sm:pr-24 border-t border-white/[.07] flex flex-wrap justify-between gap-2 text-xs text-beige-100/35">
                        <span>© {new Date().getFullYear()} Quốc Võ Production</span>
                        <span>Videographer & Editor · TP. Hồ Chí Minh</span>
                    </footer>

                    {/* ===== NÚT ZALO NỔI (chỉ hiện khi đã cuộn qua phần đầu trang) ===== */}
                    {!editing && !modalOpen && (
                        <a href={site.contact.zalo_url} target="_blank" rel="noopener" aria-label="Nhắn Zalo" className={`glass fixed bottom-5 right-5 z-40 w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 ${scrolledFar ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 pointer-events-none'}`}>
                            <ZaloLogo className="w-7 h-7" />
                        </a>
                    )}

                    {/* ===== MODAL VIDEO ===== */}
                    {selectedProject && (
                        <div className="fixed inset-0 z-[60] bg-ink-950/80 backdrop-blur-2xl flex items-center justify-center p-4" onClick={() => setSelectedProject(null)}>
                            <div className="relative w-full flex flex-col items-center" style={{ maxWidth: selectedProject.short ? 'min(420px, 47vh)' : '64rem' }} onClick={e => e.stopPropagation()}>
                                <button type="button" onClick={() => setSelectedProject(null)} aria-label="Đóng" className="glass absolute -top-14 right-0 w-11 h-11 rounded-full flex items-center justify-center"><Icon name="x" /></button>
                                <div className="w-full rounded-[24px] overflow-hidden bg-black shadow-2xl" style={{ aspectRatio: selectedProject.short ? '9/16' : '16/9' }}>
                                    <iframe src={embed(selectedProject.url)} title={selectedProject.title} className="w-full h-full" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen></iframe>
                                </div>
                                <p className="mt-4 font-semibold text-center">{selectedProject.title}</p>
                                {selectedProject.desc && <p className="mt-1 text-sm text-white/55 text-center max-w-xl">{selectedProject.desc}</p>}
                            </div>
                        </div>
                    )}

                    {/* ===== MODAL ALBUM + LIGHTBOX ===== */}
                    {openAlbum && (
                        <div className="fixed inset-0 z-[60] bg-ink-950/85 backdrop-blur-2xl overflow-y-auto" onClick={closeAlbum}>
                            <div className="max-w-6xl mx-auto px-5 py-8" onClick={e => e.stopPropagation()}>
                                <div className="flex items-start justify-between gap-4 mb-6">
                                    <div>
                                        <h3 className="font-heading text-2xl font-semibold">{openAlbum.title}</h3>
                                        {openAlbum.category && <p className="mt-1 text-sm text-white/45">{openAlbum.category}</p>}
                                        {openAlbum.desc && <p className="mt-1 text-sm text-white/55 max-w-2xl">{openAlbum.desc}</p>}
                                    </div>
                                    <button type="button" onClick={closeAlbum} aria-label="Đóng" className="glass shrink-0 w-11 h-11 rounded-full flex items-center justify-center"><Icon name="x" /></button>
                                </div>
                                <div className="columns-2 md:columns-3 gap-3 [&>*]:mb-3">
                                    {openAlbum.images.map((src, i) => (
                                        <button type="button" key={src + i} onClick={() => setPhotoIdx(i)} className="block w-full overflow-hidden rounded-2xl bg-ink-800 group">
                                            <img src={src} alt={(openAlbum.title || 'BTS') + ' ' + (i + 1)} loading="lazy" className="w-full h-auto group-hover:scale-105 transition-transform duration-500" />
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                    {photo && (
                        <div className="fixed inset-0 z-[70] bg-black/95 flex items-center justify-center p-4" onClick={() => setPhotoIdx(null)}>
                            <img src={photo} alt={openAlbum.title} className="max-h-[88vh] max-w-full object-contain rounded-lg" onClick={e => e.stopPropagation()} />
                            <button type="button" onClick={() => setPhotoIdx(null)} aria-label="Đóng" className="glass absolute top-4 right-4 w-11 h-11 rounded-full flex items-center justify-center"><Icon name="x" /></button>
                            {openAlbum.images.length > 1 && (
                                <>
                                    <button type="button" onClick={(e) => { e.stopPropagation(); stepPhoto(-1); }} aria-label="Ảnh trước" className="glass absolute left-3 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full text-3xl leading-none">‹</button>
                                    <button type="button" onClick={(e) => { e.stopPropagation(); stepPhoto(1); }} aria-label="Ảnh sau" className="glass absolute right-3 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full text-3xl leading-none">›</button>
                                    <span className="glass absolute bottom-4 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full text-xs">{photoIdx + 1} / {openAlbum.images.length}</span>
                                </>
                            )}
                        </div>
                    )}

                    </div>

                    {editing && (
                        <EditorBar mode={mode} setMode={setMode} dirty={dirty} bgItems={bgItems} layout={layout} selected={selected}
                            setBgCfg={setBgCfg} onPublish={() => setPublishOpen(true)} onDiscard={discardDraft} />
                    )}
                    {editing && publishOpen && (
                        <PublishModal json={JSON.stringify(layout, null, 2)} onClose={() => setPublishOpen(false)}
                            onSaved={() => { LS.del(DRAFT_KEY); setDirty(false); }} />
                    )}
                </div>
                </EditCtx.Provider>
            );
        }

        ReactDOM.createRoot(document.getElementById('root')).render(<App />);
