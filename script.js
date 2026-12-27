/**
 * Romel Arango - CV & Portfolio Script
 * Features:
 * - Theme override via <meta name="color-scheme"> + cross-tab storage sync
 * - Accessible ARIA tablist for Experience section (click + keyboard arrows/Home/End)
 * - IntersectionObserver scrollspy for sticky anchor navigation
 * - Clipboard email copy with live toast + Print handler
 */

document.addEventListener('DOMContentLoaded', () => {
    const STORAGE_KEY = 'color-scheme';
    const LANG_KEY = 'romel_portfolio_lang';
    const metaScheme = document.querySelector('meta[name="color-scheme"]');
    const toggleButton = document.getElementById('toggle-mode');
    const langButton = document.getElementById('toggle-lang');
    const printButton = document.getElementById('print-btn');
    const copyButton = document.getElementById('copy-email-btn');
    const toast = document.getElementById('toast');

    /* ----------------------------------------------------------------------
       0. Bilingual Support (ES / EN)
       ---------------------------------------------------------------------- */
    const TRANSLATIONS = {
        es: {
            docTitle: 'Romel Arango — Full-Stack Web Developer & Server Administrator',
            skipLink: 'Saltar al contenido principal',
            navServices: 'Servicios',
            navExperience: 'Experiencia',
            navStack: 'Stack',
            navEducation: 'Formación',
            navProjects: 'Proyectos',
            navContact: 'Contacto',
            printBtn: 'Imprimir CV',
            toDark: 'Cambiar a tema oscuro',
            toLight: 'Cambiar a tema claro',
            heroLocation: 'Bogotá D.C., Colombia',
            heroExp: '+6 años de experiencia',
            heroClaim: 'Full-Stack Web Developer & Server Administrator — construyo plataformas web estables y sistemas de datos automatizados.',
            heroLead: 'Combino desarrollo web a medida (WordPress, WooCommerce, PHP, JavaScript) y administración de servidores VPS con procesamiento de datos en Python, analítica (GA4, Looker Studio) y automatización de flujos con n8n, Zapier e IA aplicada a CRMs.',
            heroCta: 'Hablemos de tu proyecto',
            servicesTitle: 'Cómo aporto valor',
            servicesSubtitle: 'Desarrollo web, infraestructura VPS, datos y automatización orientados a negocio',
            pillar1Title: 'Web, E-commerce & VPS',
            pillar1Desc: 'Desarrollo custom en WordPress, WooCommerce, PHP y JavaScript, respaldado por administración de servidores VPS, Git/GitHub y optimización WPO.',
            pillar2Title: 'Automatización & IA en CRMs',
            pillar2Desc: 'Orquestación de flujos e integraciones avanzadas con n8n (self-hosted), Antigravity, APIs REST, Zapier y modelos OpenAI / GPT conectados a CRM.',
            pillar3Title: 'Datos & Analítica Técnica',
            pillar3Desc: 'Procesamiento automatizado de datos en Python (Excel/Data), dashboards interactivos en Looker Studio y medición con GA4, Search Console y Google Ads.',
            expTitle: 'Experiencia Laboral',
            expSubtitle: 'Selecciona una etapa para ver responsabilidades e impacto',
            tab1Period: 'Jun 2023 – Presente',
            tab2Period: 'Feb – Ago 2022',
            tab3Period: 'Feb 2020 – Feb 2022',
            job1Title: 'Desarrollador Web',
            job1Date: 'Jun 2023 – Presente (3 años 7 meses)',
            job1Task1: 'Desarrollo y mantenimiento de sitios web y plataformas digitales con WordPress, WooCommerce y tecnologías web a medida.',
            job1Task2: 'Automatización de procesos de marketing y ventas, e integración y gestión de CRM para optimizar el seguimiento de clientes.',
            job1Task3: 'Gestión y optimización de campañas en Google Ads junto con implementación de analítica y medición de resultados digitales.',
            job1Tag2: 'CRM & Automatización',
            job1Tag3: 'Google Ads & Analítica',
            job2Date: 'Feb 2022 – Ago 2022 (7 meses)',
            job2Task1: 'Administración y optimización de sitio web y plataforma e-commerce.',
            job2Task2: 'Desarrollo de automatizaciones mediante APIs y herramientas como Zapier para optimizar procesos comerciales.',
            job2Task3: 'Implementación de estrategias digitales enfocadas en generación de leads, ventas y analítica de comportamiento.',
            job2Tag3: 'Analítica & Leads',
            job3Title: 'Desarrollador Web',
            job3Date: 'Feb 2020 – Feb 2022 (2 años 1 mes)',
            job3Task1: 'Desarrollo y administración de sitios web en WordPress e implementación de tiendas e-commerce con WooCommerce.',
            job3Task2: 'Optimización de SEO técnico, estructura web, velocidad de carga (WPO) y experiencia de usuario.',
            job3Task3: 'Integración de herramientas de analítica digital y soporte técnico continuo.',
            job3Tag2: 'SEO Técnico & WPO',
            job3Tag3: 'Soporte Continuo',
            stackTitle: 'Stack Técnico & Áreas de Dominio',
            stackSubtitle: 'Tecnologías aplicadas en desarrollo web, servidores, datos e IA',
            stackCat1: 'Web & E-commerce',
            stackCat2: 'Servidores & DevOps',
            stackCat3: 'Datos & Analítica',
            stackCat4: 'Automatización & IA',
            skillVps: 'Servidores VPS',
            eduTitle: 'Formación & Certificaciones',
            eduSubtitle: 'Respaldo académico, infraestructura Linux y seguridad informática',
            edu1Title: 'Tecnólogo en Gestión de Sistemas',
            edu1Date: 'Jun. 2027',
            edu2Title: 'Técnico en Mantenimiento y Ensamble de Computadoras',
            edu2Date: 'Dic. 2022',
            edu3Title: 'Diplomado en Marketing y Análisis Político',
            edu4Title: 'Diplomado en Diseño Digital',
            certHeading: 'Certificaciones',
            cert1Title: 'Administración de Servidores Linux',
            cert1Desc: 'Infraestructura y gestión de entornos productivos',
            cert2Desc: 'Asistencia al evento de seguridad informática',
            projTitle: 'Proyectos Destacados',
            projSubtitle: 'Sistemas en producción y lógica de software',
            projBadge: 'Simulación Geoespacial 3D en Vivo',
            projName: 'Simulador Global de Catástrofes & Física 3D',
            projDesc: 'Plataforma interactiva de simulación geoespacial en tiempo real sobre mapas 3D del mundo. Modela terremotos, tsunamis, huracanes, erupciones volcánicas e inundaciones sobre terreno real usando cálculo físico de impacto, geocodificación global, registros históricos y renderizado 3D WebGL directamente en el navegador (ES/EN).',
            projCta: 'Abrir Simulador en Vivo',
            ctaTitle: '¿Necesitas un Full-Stack Developer o especialista en Automatización & VPS?',
            ctaDesc: 'Disponible para integrarme a tu equipo o construir plataformas web rápidas, integraciones con n8n/IA y sistemas de analítica listos para escalar.',
            ctaPrimary: 'Enviar mensaje',
            ctaSecondary: 'Conectar en LinkedIn',
            toastCopied: 'Correo copiado al portapapeles'
        },
        en: {
            docTitle: 'Romel Arango — Full-Stack Web Developer & Server Administrator',
            skipLink: 'Skip to main content',
            navServices: 'Services',
            navExperience: 'Experience',
            navStack: 'Stack',
            navEducation: 'Education',
            navProjects: 'Projects',
            navContact: 'Contact',
            printBtn: 'Print CV',
            toDark: 'Switch to dark theme',
            toLight: 'Switch to light theme',
            heroLocation: 'Bogotá D.C., Colombia',
            heroExp: '+6 years of experience',
            heroClaim: 'Full-Stack Web Developer & Server Administrator — building reliable web platforms and automated data systems.',
            heroLead: 'I combine custom web development (WordPress, WooCommerce, PHP, JavaScript) and VPS server administration with Python data processing, analytics (GA4, Looker Studio), and workflow automation using n8n, Zapier, and AI integrated into CRMs.',
            heroCta: "Let's discuss your project",
            servicesTitle: 'How I Add Value',
            servicesSubtitle: 'Web engineering, VPS infrastructure, data processing, and business-driven automation',
            pillar1Title: 'Web, E-commerce & VPS',
            pillar1Desc: 'Custom development in WordPress, WooCommerce, PHP, and JavaScript, backed by VPS server administration, Git/GitHub workflows, and web performance optimization (WPO).',
            pillar2Title: 'Automation & AI in CRMs',
            pillar2Desc: 'Advanced workflow orchestration and integrations with self-hosted n8n, Antigravity, REST APIs, Zapier, and OpenAI / GPT models connected to CRM pipelines.',
            pillar3Title: 'Data & Technical Analytics',
            pillar3Desc: 'Automated data processing in Python (Excel/Data), interactive Looker Studio dashboards, and technical measurement with GA4, Search Console, and Google Ads.',
            expTitle: 'Work Experience',
            expSubtitle: 'Select a role to view responsibilities and impact',
            tab1Period: 'Jun 2023 – Present',
            tab2Period: 'Feb – Aug 2022',
            tab3Period: 'Feb 2020 – Feb 2022',
            job1Title: 'Web Developer',
            job1Date: 'Jun 2023 – Present (3 yrs 7 mos)',
            job1Task1: 'Development and maintenance of websites and digital platforms using WordPress, WooCommerce, and custom web technologies.',
            job1Task2: 'Marketing and sales process automation, plus CRM integration and management to streamline client tracking.',
            job1Task3: 'Google Ads campaign management and optimization alongside digital analytics and conversion measurement.',
            job1Tag2: 'CRM & Automation',
            job1Tag3: 'Google Ads & Analytics',
            job2Date: 'Feb 2022 – Aug 2022 (7 mos)',
            job2Task1: 'Administration and optimization of the main website and e-commerce platform.',
            job2Task2: 'Built API-driven automations and Zapier workflows to streamline commercial operations.',
            job2Task3: 'Implemented digital strategies focused on lead generation, sales, and user behavior analytics.',
            job2Tag3: 'Analytics & Leads',
            job3Title: 'Web Developer',
            job3Date: 'Feb 2020 – Feb 2022 (2 yrs 1 mo)',
            job3Task1: 'Development and administration of WordPress websites and WooCommerce e-commerce stores.',
            job3Task2: 'Technical SEO optimization, site architecture, loading speed (WPO), and user experience.',
            job3Task3: 'Digital analytics integration and ongoing technical support.',
            job3Tag2: 'Technical SEO & WPO',
            job3Tag3: 'Ongoing Support',
            stackTitle: 'Tech Stack & Core Areas',
            stackSubtitle: 'Technologies applied across web development, servers, data, and AI',
            stackCat1: 'Web & E-commerce',
            stackCat2: 'Servers & DevOps',
            stackCat3: 'Data & Analytics',
            stackCat4: 'Automation & AI',
            skillVps: 'VPS Servers',
            eduTitle: 'Education & Certifications',
            eduSubtitle: 'Academic background, Linux infrastructure, and cybersecurity',
            edu1Title: 'Technologist in Systems Management',
            edu1Date: 'Jun 2027',
            edu2Title: 'Technician in Computer Maintenance & Assembly',
            edu2Date: 'Dec 2022',
            edu3Title: 'Diploma in Marketing & Political Analysis',
            edu4Title: 'Diploma in Digital Design',
            certHeading: 'Certifications',
            cert1Title: 'Linux Server Administration',
            cert1Desc: 'Infrastructure and production environment management',
            cert2Desc: 'Cybersecurity conference attendance',
            projTitle: 'Featured Projects',
            projSubtitle: 'Production systems and interactive software engineering',
            projBadge: 'Live 3D Geospatial Simulation',
            projName: 'Global Disaster & 3D Physics Simulator',
            projDesc: 'Interactive real-time geospatial simulation platform over 3D world maps. Models earthquakes, tsunamis, hurricanes, volcanic eruptions, and terrain flooding using impact physics calculations, global geocoding, historical disaster records, and WebGL 3D rendering right in the browser (ES/EN).',
            projCta: 'Launch Live Simulator',
            ctaTitle: 'Looking for a Full-Stack Developer or Automation & VPS Specialist?',
            ctaDesc: 'Available to join your team or build fast web platforms, n8n/AI integrations, and analytics systems ready to scale.',
            ctaPrimary: 'Send message',
            ctaSecondary: 'Connect on LinkedIn',
            toastCopied: 'Email copied to clipboard'
        }
    };

    const getStoredLang = () => {
        try {
            const val = localStorage.getItem(LANG_KEY);
            return val === 'en' || val === 'es' ? val : 'es';
        } catch (_) {
            return 'es';
        }
    };

    const applyLanguage = (lang) => {
        const dict = TRANSLATIONS[lang] || TRANSLATIONS.es;
        document.documentElement.lang = lang;
        document.title = dict.docTitle;

        document.querySelectorAll('[data-i18n]').forEach((el) => {
            const key = el.getAttribute('data-i18n');
            if (dict[key]) {
                el.textContent = dict[key];
            }
        });

        if (langButton) {
            const nextLang = lang === 'es' ? 'EN' : 'ES';
            langButton.querySelector('span').textContent = nextLang;
            langButton.setAttribute(
                'aria-label',
                lang === 'es' ? 'Switch language to English' : 'Cambiar idioma a español'
            );
        }
    };

    let currentLang = getStoredLang();
    applyLanguage(currentLang);

    if (langButton) {
        langButton.addEventListener('click', () => {
            currentLang = currentLang === 'es' ? 'en' : 'es';
            try {
                localStorage.setItem(LANG_KEY, currentLang);
            } catch (_) {}
            applyLanguage(currentLang);
        });
    }

    /* ----------------------------------------------------------------------
       1. Color Scheme Toggle (System Default + Manual Override)
       ---------------------------------------------------------------------- */
    const darkMedia = window.matchMedia('(prefers-color-scheme: dark)');
    const getSystemScheme = () => (darkMedia.matches ? 'dark' : 'light');

    const getStoredScheme = () => {
        try {
            const val = localStorage.getItem(STORAGE_KEY);
            return val === 'light' || val === 'dark' ? val : null;
        } catch (_) {
            return null;
        }
    };

    const applyMetaScheme = (scheme) => {
        if (metaScheme) {
            metaScheme.content = scheme ?? 'light dark';
        }
    };

    if (toggleButton) {
        toggleButton.addEventListener('click', () => {
            const currentRendered = getStoredScheme() ?? getSystemScheme();
            const targetScheme = currentRendered === 'dark' ? 'light' : 'dark';
            const systemScheme = getSystemScheme();

            try {
                if (targetScheme === systemScheme) {
                    localStorage.removeItem(STORAGE_KEY);
                    applyMetaScheme('light dark');
                } else {
                    localStorage.setItem(STORAGE_KEY, targetScheme);
                    applyMetaScheme(targetScheme);
                }
            } catch (_) {
                applyMetaScheme(targetScheme);
            }
        });
    }

    window.addEventListener('storage', (event) => {
        if (event.key === STORAGE_KEY) {
            applyMetaScheme(getStoredScheme() ?? 'light dark');
        }
    });

    /* ----------------------------------------------------------------------
       2. Print CV Handler
       ---------------------------------------------------------------------- */
    if (printButton) {
        printButton.addEventListener('click', () => {
            window.print();
        });
    }

    /* ----------------------------------------------------------------------
       3. Copy Email to Clipboard + Toast
       ---------------------------------------------------------------------- */
    let toastTimeout;
    if (copyButton && toast) {
        copyButton.addEventListener('click', async () => {
            const email = copyButton.getAttribute('data-email') || 'romelyalexa@gmail.com';

            try {
                if (navigator.clipboard && window.isSecureContext) {
                    await navigator.clipboard.writeText(email);
                } else {
                    const textArea = document.createElement('textarea');
                    textArea.value = email;
                    textArea.style.position = 'fixed';
                    textArea.style.left = '-999999px';
                    document.body.appendChild(textArea);
                    textArea.select();
                    document.execCommand('copy');
                    textArea.remove();
                }

                toast.hidden = false;
                requestAnimationFrame(() => {
                    toast.classList.add('show');
                });

                clearTimeout(toastTimeout);
                toastTimeout = setTimeout(() => {
                    toast.classList.remove('show');
                    setTimeout(() => {
                        if (!toast.classList.contains('show')) {
                            toast.hidden = true;
                        }
                    }, 220);
                }, 3000);
            } catch (err) {
                console.error('Error al copiar correo:', err);
            }
        });
    }

    /* ----------------------------------------------------------------------
       4. Accessible Experience Tabs
       ---------------------------------------------------------------------- */
    const tabs = Array.from(document.querySelectorAll('.exp-tab[role="tab"]'));
    const panels = Array.from(document.querySelectorAll('.exp-panel[role="tabpanel"]'));

    const activateTab = (targetTab, moveFocus = false) => {
        const targetPanelId = targetTab.getAttribute('aria-controls');

        tabs.forEach((tab) => {
            const isSelected = tab === targetTab;
            tab.setAttribute('aria-selected', String(isSelected));
            tab.setAttribute('tabindex', isSelected ? '0' : '-1');
        });

        panels.forEach((panel) => {
            panel.hidden = panel.id !== targetPanelId;
        });

        if (moveFocus) {
            targetTab.focus();
        }
    };

    tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => activateTab(tab));

        tab.addEventListener('keydown', (event) => {
            let nextIndex = null;

            if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
                nextIndex = (index + 1) % tabs.length;
            } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
                nextIndex = (index - 1 + tabs.length) % tabs.length;
            } else if (event.key === 'Home') {
                nextIndex = 0;
            } else if (event.key === 'End') {
                nextIndex = tabs.length - 1;
            }

            if (nextIndex !== null) {
                event.preventDefault();
                activateTab(tabs[nextIndex], true);
            }
        });
    });

    /* ----------------------------------------------------------------------
       5. Sticky Nav Scrollspy
       ---------------------------------------------------------------------- */
    const navLinks = Array.from(document.querySelectorAll('.nav-link[href^="#"]'));
    const observedSections = navLinks
        .map((link) => document.querySelector(link.getAttribute('href')))
        .filter(Boolean);

    if ('IntersectionObserver' in window && observedSections.length > 0) {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    const id = `#${entry.target.id}`;
                    navLinks.forEach((link) => {
                        link.classList.toggle('is-active', link.getAttribute('href') === id);
                    });
                });
            },
            {
                rootMargin: '-25% 0px -60% 0px',
                threshold: 0
            }
        );

        observedSections.forEach((section) => observer.observe(section));
    }

    /* ----------------------------------------------------------------------
       6. Interactive Data Flow / Terminal HUD Background
       ---------------------------------------------------------------------- */
    const canvas = document.getElementById('tech-bg');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
        const GRID = 56;
        const TOKENS = [
            'WP → WOO',
            'PHP :: VPS',
            'PYTHON → DATA',
            'n8n ↔ CRM',
            'GA4 → LOOKER',
            'LINUX :: SSH',
            'OPENAI → API'
        ];
        const hudPulses = document.getElementById('hud-pulses');
        const hudCoords = document.getElementById('hud-coords');

        let width = 0;
        let height = 0;
        let dpr = 1;
        let pulses = [];
        let glyphs = [];
        let rafId = null;

        const pointer = { x: -9999, y: -9999, active: false };

        const getEffectiveTheme = () => getStoredScheme() ?? getSystemScheme();

        const getPalette = () => {
            const isDark = getEffectiveTheme() === 'dark';
            return {
                rail: isDark ? 'rgba(56, 189, 248, 0.055)' : 'rgba(15, 23, 42, 0.045)',
                railHot: isDark ? 'rgba(255, 107, 53, 0.22)' : 'rgba(217, 72, 20, 0.16)',
                pulseHead: isDark ? 'rgba(255, 107, 53, 0.95)' : 'rgba(217, 72, 20, 0.85)',
                pulseTail: isDark ? 'rgba(255, 107, 53, 0)' : 'rgba(217, 72, 20, 0)',
                pulseAltHead: isDark ? 'rgba(56, 189, 248, 0.90)' : 'rgba(37, 99, 235, 0.78)',
                pulseAltTail: isDark ? 'rgba(56, 189, 248, 0)' : 'rgba(37, 99, 235, 0)',
                glyph: isDark ? 'rgba(148, 163, 184, 0.20)' : 'rgba(15, 23, 42, 0.16)',
                glyphHot: isDark ? 'rgba(255, 107, 53, 0.78)' : 'rgba(217, 72, 20, 0.62)',
                spotlightInner: isDark ? 'rgba(255, 107, 53, 0.12)' : 'rgba(217, 72, 20, 0.08)',
                spotlightMid: isDark ? 'rgba(56, 189, 248, 0.05)' : 'rgba(37, 99, 235, 0.04)',
                hud: isDark ? 'rgba(255, 107, 53, 0.55)' : 'rgba(217, 72, 20, 0.45)'
            };
        };

        const createPulse = (forceAxis = null, fixedLane = null) => {
            const horizontal = forceAxis ? forceAxis === 'h' : Math.random() > 0.45;
            const maxLane = horizontal ? Math.floor(height / GRID) : Math.floor(width / GRID);
            const lane = fixedLane !== null ? fixedLane : Math.floor(Math.random() * Math.max(1, maxLane + 1));
            const dir = Math.random() > 0.5 ? 1 : -1;
            const length = Math.random() * 90 + 60;
            const speed = Math.random() * 2.1 + 1.4;
            const alt = Math.random() > 0.68;

            return {
                horizontal,
                lane,
                pos: dir === 1 ? -length : (horizontal ? width : height) + length,
                dir,
                length,
                speed,
                alt
            };
        };

        const initScene = () => {
            const pulseCount = Math.min(24, Math.max(10, Math.floor((width + height) / 110)));
            pulses = Array.from({ length: pulseCount }, () => {
                const p = createPulse();
                p.pos = Math.random() * (p.horizontal ? width : height);
                return p;
            });

            const cols = Math.floor(width / GRID);
            const rows = Math.floor(height / GRID);
            const glyphCount = Math.min(28, Math.max(10, Math.floor((cols * rows) / 18)));
            glyphs = Array.from({ length: glyphCount }, () => ({
                gx: (Math.floor(Math.random() * Math.max(1, cols)) + 0.15) * GRID,
                gy: (Math.floor(Math.random() * Math.max(1, rows)) + 0.65) * GRID,
                text: TOKENS[Math.floor(Math.random() * TOKENS.length)],
                phase: Math.random() * Math.PI * 2
            }));
        };

        const resizeCanvas = () => {
            width = window.innerWidth;
            height = window.innerHeight;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            initScene();
        };

        const drawFrame = (time = 0) => {
            ctx.clearRect(0, 0, width, height);
            const palette = getPalette();
            const animate = !reducedMotionQuery.matches;

            // 1. Pointer Spotlight / Circuit Scanner
            const snapX = pointer.active ? Math.round(pointer.x / GRID) * GRID : -9999;
            const snapY = pointer.active ? Math.round(pointer.y / GRID) * GRID : -9999;

            if (pointer.active) {
                const spot = ctx.createRadialGradient(pointer.x, pointer.y, 0, pointer.x, pointer.y, 240);
                spot.addColorStop(0, palette.spotlightInner);
                spot.addColorStop(0.55, palette.spotlightMid);
                spot.addColorStop(1, 'transparent');
                ctx.fillStyle = spot;
                ctx.fillRect(pointer.x - 240, pointer.y - 240, 480, 480);
            }

            // 2. Orthogonal HUD rails (highlight nearest rails to pointer)

            ctx.lineWidth = 1;
            for (let x = 0; x <= width; x += GRID) {
                const isHot = pointer.active && Math.abs(x - snapX) <= GRID * 0.5;
                ctx.strokeStyle = isHot ? palette.railHot : palette.rail;
                ctx.beginPath();
                ctx.moveTo(x, 0);
                ctx.lineTo(x, height);
                ctx.stroke();
            }

            for (let y = 0; y <= height; y += GRID) {
                const isHot = pointer.active && Math.abs(y - snapY) <= GRID * 0.5;
                ctx.strokeStyle = isHot ? palette.railHot : palette.rail;
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(width, y);
                ctx.stroke();
            }

            // 2. Subtle terminal code tokens on grid intersections
            ctx.font = '500 10px "JetBrains Mono", monospace';
            for (let i = 0; i < glyphs.length; i++) {
                const g = glyphs[i];
                const distP = pointer.active ? Math.hypot(pointer.x - g.gx, pointer.y - g.gy) : 999;
                const isHot = distP < 160;
                const pulseAlpha = animate ? 0.55 + 0.45 * Math.sin(time * 0.0018 + g.phase) : 0.7;

                ctx.globalAlpha = isHot ? 1 : pulseAlpha;
                ctx.fillStyle = isHot ? palette.glyphHot : palette.glyph;
                ctx.fillText(g.text, g.gx, g.gy);
            }
            ctx.globalAlpha = 1;

            // 3. Data packet pulses traveling along rails
            for (let i = 0; i < pulses.length; i++) {
                const p = pulses[i];
                const coord = p.lane * GRID;

                if (animate) {
                    const boost = pointer.active && (
                        (p.horizontal && Math.abs(coord - snapY) <= GRID) ||
                        (!p.horizontal && Math.abs(coord - snapX) <= GRID)
                    ) ? 1.75 : 1;

                    p.pos += p.speed * p.dir * boost;

                    const limit = p.horizontal ? width : height;
                    if ((p.dir === 1 && p.pos - p.length > limit) || (p.dir === -1 && p.pos + p.length < 0)) {
                        pulses[i] = createPulse();
                        continue;
                    }
                }

                const headX = p.horizontal ? p.pos : coord;
                const headY = p.horizontal ? coord : p.pos;
                const tailX = p.horizontal ? p.pos - p.length * p.dir : coord;
                const tailY = p.horizontal ? coord : p.pos - p.length * p.dir;

                const grad = ctx.createLinearGradient(tailX, tailY, headX, headY);
                grad.addColorStop(0, p.alt ? palette.pulseAltTail : palette.pulseTail);
                grad.addColorStop(1, p.alt ? palette.pulseAltHead : palette.pulseHead);

                ctx.strokeStyle = grad;
                ctx.lineWidth = 1.8;
                ctx.beginPath();
                ctx.moveTo(tailX, tailY);
                ctx.lineTo(headX, headY);
                ctx.stroke();

                // Bright packet head
                ctx.fillStyle = p.alt ? palette.pulseAltHead : palette.pulseHead;
                ctx.beginPath();
                ctx.arc(headX, headY, 2.2, 0, Math.PI * 2);
                ctx.fill();
            }

            // 4. Terminal HUD reticle & telemetry update
            if (pointer.active) {
                ctx.strokeStyle = palette.hud;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.arc(snapX, snapY, 6, 0, Math.PI * 2);
                ctx.stroke();

                ctx.fillStyle = palette.hud;
                ctx.font = '600 10px "JetBrains Mono", monospace';
                const label = `NODE [${String(Math.round(pointer.x)).padStart(4, '0')}:${String(Math.round(pointer.y)).padStart(4, '0')}]`;
                ctx.fillText(label, snapX + 12, snapY - 10);
            }

            if (hudPulses) {
                hudPulses.textContent = `PKT: ${String(pulses.length).padStart(2, '0')}`;
            }

            if (animate && !document.hidden) {
                rafId = requestAnimationFrame(drawFrame);
            }
        };

        const startLoop = () => {
            if (rafId) cancelAnimationFrame(rafId);
            rafId = requestAnimationFrame(drawFrame);
        };

        resizeCanvas();
        if (reducedMotionQuery.matches) {
            drawFrame(0);
        } else {
            startLoop();
        }

        window.addEventListener('resize', () => {
            resizeCanvas();
            if (reducedMotionQuery.matches) drawFrame(0);
        });

        window.addEventListener('pointermove', (event) => {
            pointer.x = event.clientX;
            pointer.y = event.clientY;
            pointer.active = true;
            if (hudCoords) {
                hudCoords.textContent = `XY: ${String(Math.round(pointer.x)).padStart(4, '0')}:${String(Math.round(pointer.y)).padStart(4, '0')}`;
            }
            if (reducedMotionQuery.matches) drawFrame(0);
        });

        window.addEventListener('pointerdown', (event) => {
            if (reducedMotionQuery.matches) return;
            const laneH = Math.round(event.clientY / GRID);
            const laneV = Math.round(event.clientX / GRID);
            const pH = createPulse('h', laneH);
            pH.pos = event.clientX;
            const pV = createPulse('v', laneV);
            pV.pos = event.clientY;
            pulses.push(pH, pV);
            if (pulses.length > 32) pulses.splice(0, 2);
        });

        window.addEventListener('pointerleave', () => {
            pointer.active = false;
            if (hudCoords) {
                hudCoords.textContent = 'XY: ----:----';
            }
            if (reducedMotionQuery.matches) drawFrame(0);
        });

        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && !reducedMotionQuery.matches) {
                startLoop();
            } else if (rafId) {
                cancelAnimationFrame(rafId);
                rafId = null;
            }
        });

        reducedMotionQuery.addEventListener('change', () => {
            if (reducedMotionQuery.matches) {
                if (rafId) cancelAnimationFrame(rafId);
                drawFrame(0);
            } else {
                startLoop();
            }
        });
    }
});
