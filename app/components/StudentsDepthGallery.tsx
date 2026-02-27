'use client';

import { useEffect, useRef, useState } from 'react';

const BASE_PHOTOS = [
  { name: 'Арина', description: 'Собрала первый лендинг за 3 дня — от идеи до релиза', photo: '/students/Arina.jpg', active: true },
  { name: 'Матвей', description: 'Углублённый UX, аккуратная логика и сложные анимации', photo: '/students/matvey.jpeg', active: true },
  { name: 'Дарья', description: 'Работает с типографикой, постерами и визуальными ритмами', photo: '/students/Dasha.jpg', active: false },
  { name: 'Диана', description: 'Проектирует UI-киты и интерфейсы цифровых продуктов', photo: '/students/Diana.jpg', active: true },
  { name: 'Екатерина', description: 'Экспериментирует с 3D-формами и кислотной эстетикой', photo: '/students/Eka.jpg', active: false },
  { name: 'Катя', description: 'Создаёт выразительную 3D-графику и нестандартные сцены', photo: '/students/Kati.jpg', active: true },
  { name: 'Елизовета', description: 'Комбинирует 3D, цвет и композицию в визуальных концептах', photo: '/students/Liz.JPG', active: true },
  { name: 'Софа', description: 'Работает с объёмом, светом и цифровыми материалами', photo: '/students/Sofa.jpg', active: true },
  { name: 'Зоя', description: 'Ищет форму между графикой, 3D и цифровым искусством', photo: '/students/Zoi.jpg', active: true },
  { name: 'Амели', description: 'Ищет форму между графикой, 3D и цифровым искусством', photo: '/students/ameli.png', active: true },
  { name: 'Мария', description: 'Ищет форму между графикой, 3D и цифровым искусством', photo: '/students/maria.png', active: true },
  { name: 'Настя', description: 'Ищет форму между графикой, 3D и цифровым искусством', photo: '/students/nastia.png', active: true },
  { name: 'Софья', description: 'Ищет форму между графикой, 3D и цифровым искусством', photo: '/students/sofia.png', active: true },
  { name: 'Валерия', description: 'Ищет форму между графикой, 3D и цифровым искусством', photo: '/students/valeria.png', active: true },
  { name: 'Мартин', description: 'Его жизнь это музыка и моушен. НУ какова красота', photo: '/students/mart.png', active: true, easterEgg: '/cvet.svg' },
  { name: 'Ирина', description: 'Его жизнь это музыка и моушен. НУ какова красота', photo: '/students/ira.png', active: true, easterEgg: '/lamp.png' },
] as const;

type BasePhoto = (typeof BASE_PHOTOS)[number];

type Card = {
  id: number;
  x: number;
  y: number;
  z: number;

  dirX: number;
  dirY: number;

  size: number;
  bornAt: number;

  isActive: boolean;
  data: BasePhoto;
};

const MAX_CARDS = 255;

const MOVE_SPEED = 0.85;
const SPAWN_INTERVAL = 1000;
const FADE_DURATION = 10;

// Разлёт к краям
const EDGE_STRENGTH = 650;
const EDGE_EXTRA = 220;
const KICK = 900;

// Масштаб
const MIN_SCALE = 0.06;
const MAX_SCALE = 1.35;

// Плашка
const SIDE_PANEL_WIDTH = 340;
const SIDE_GAP = 12;

type PanelSide = 'left' | 'right';

// Линза
const FISHEYE_STRENGTH = 0.65;
const FISHEYE_EDGE_START = 0.55;

// ✅ Стартовая “загрузка” (чтобы не было пусто)
const INITIAL_CARDS = 12;
const INITIAL_Z_MIN = -950;
const INITIAL_Z_MAX = 120;

// ✅ Лого на фоне
const LOGO_SIZE = 60; // размер логотипа (px)
const LOGO_COLOR = '#ffffff'; // цвет логотипа
const LOGO_OPACITY = 0.2; // прозрачность логотипа

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const smoothstep = (t: number) => t * t * (3 - 2 * t);

function fishEyeEdgesOnlyXY(
  x: number,
  y: number,
  viewportW: number,
  viewportH: number,
  strength: number,
  edgeStart: number
) {
  const halfW = viewportW / 2 || 1;
  const halfH = viewportH / 2 || 1;

  const nx = Math.abs(x) / halfW;
  const ny = Math.abs(y) / halfH;

  const edgeProximity = Math.max(nx, ny);

  const t = clamp01((edgeProximity - edgeStart) / (1 - edgeStart));
  const s = smoothstep(t);

  const factor = 1 + strength * s * s;

  return { x: x * factor, y: y * factor };
}

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

export default function StudentsDepthGallery() {
  const [cards, setCards] = useState<Card[]>([]);
  const idRef = useRef(0);

  const [hoveredCardId, setHoveredCardId] = useState<number | null>(null);

  const hoveredElRef = useRef<HTMLDivElement | null>(null);
  const [panelSide, setPanelSide] = useState<PanelSide>('right');

  const [vp, setVp] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const update = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  function makeCard(zOverride?: number, bornAtOverride?: number): Card {
    const data = BASE_PHOTOS[Math.floor(Math.random() * BASE_PHOTOS.length)];
    const size = 230 + Math.random() * 90;

    const x = (Math.random() - 0.5) * window.innerWidth * 0.35;
    const y = (Math.random() - 0.5) * window.innerHeight * 0.35;

    const len = Math.hypot(x, y);
    let dirX = 1;
    let dirY = 0;

    if (len > 8) {
      dirX = x / len;
      dirY = y / len;
    } else {
      const a = Math.random() * Math.PI * 2;
      dirX = Math.cos(a);
      dirY = Math.sin(a);
    }

    return {
      id: idRef.current++,
      x,
      y,
      z: zOverride ?? -1600,
      dirX,
      dirY,
      size,
      bornAt: bornAtOverride ?? performance.now(),
      isActive: data.active,
      data,
    };
  }

  // ✅ Старт: сразу пачка карточек “на середине пути” + дальше обычный спавн
  useEffect(() => {
    const now = performance.now();

    const prefilled = Array.from({ length: INITIAL_CARDS }, () => {
      const z = rand(INITIAL_Z_MIN, INITIAL_Z_MAX);
      const bornAt = now - (FADE_DURATION + 50); // сразу видимы
      return makeCard(z, bornAt);
    });

    setCards(prefilled);

    const timer = setInterval(() => {
      setCards((prev) => {
        if (prev.length >= MAX_CARDS) return prev;
        return [...prev, makeCard()];
      });
    }, SPAWN_INTERVAL);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // движение по Z
  useEffect(() => {
    const timer = setInterval(() => {
      setCards((prev) =>
        prev
          .map((c) => ({ ...c, z: c.z + MOVE_SPEED }))
          .filter((c) => c.z < 700)
      );
    }, 16);

    return () => clearInterval(timer);
  }, []);

  const recomputePanelSide = () => {
    const el = hoveredElRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();

    const rightEnd = rect.right + SIDE_GAP + SIDE_PANEL_WIDTH;
    const leftStart = rect.left - SIDE_GAP - SIDE_PANEL_WIDTH;

    if (rightEnd > window.innerWidth - 8 && leftStart >= 8) {
      setPanelSide('left');
      return;
    }

    if (leftStart < 8 && rightEnd <= window.innerWidth - 8) {
      setPanelSide('right');
      return;
    }

    setPanelSide('right');
  };

  useEffect(() => {
    if (hoveredCardId === null) return;

    recomputePanelSide();
    const t = setInterval(recomputePanelSide, 120);

    const onResize = () => recomputePanelSide();
    window.addEventListener('resize', onResize);

    return () => {
      clearInterval(t);
      window.removeEventListener('resize', onResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hoveredCardId]);

  return (
    <section
      className="depth-section"
      style={{
        position: 'relative',
        overflow: 'hidden',
        background: 'linear-gradient(180deg, #A6A6A6 0%, #ffffff 100%)',
      }}
    >
      {/* ✅ ЛОГО НА ФОНЕ */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 0,
          pointerEvents: 'none',
          display: 'grid',
          placeItems: 'center',
          opacity: LOGO_OPACITY,
        }}
      >
        <div
          style={{
            width: LOGO_SIZE,
            height: LOGO_SIZE,
            backgroundColor: LOGO_COLOR,
            WebkitMaskImage: 'url(/esc.svg)',
            maskImage: 'url(/esc.svg)',
            WebkitMaskRepeat: 'no-repeat',
            maskRepeat: 'no-repeat',
            WebkitMaskPosition: 'center',
            maskPosition: 'center',
            WebkitMaskSize: 'contain',
            maskSize: 'contain',
          }}
        />
      </div>

      <style jsx>{`
        @keyframes eggWiggle {
          0% { transform: rotate(-6deg) translateY(0) scale(1); }
          50% { transform: rotate(6deg) translateY(-3px) scale(1.04); }
          100% { transform: rotate(-6deg) translateY(0) scale(1); }
        }
      `}</style>

      <div className="depth-layer" style={{ position: 'relative', zIndex: 1 }}>
        {cards
          .slice()
          .sort((a, b) => a.z - b.z)
          .map((card) => {
            const depthFactor = Math.max(0, (card.z + 1600) / 2400);

            const ease = Math.pow(depthFactor, 0.9);
            const scale = MIN_SCALE + ease * (MAX_SCALE - MIN_SCALE);

            const nearBoost = Math.pow(depthFactor, 3.2);
            const spreadBase = depthFactor * EDGE_STRENGTH + EDGE_EXTRA * nearBoost;
            const spreadFinal = spreadBase + KICK * nearBoost;

            const baseX = card.x + card.dirX * spreadFinal;
            const baseY = card.y + card.dirY * spreadFinal;

            const withLens =
              vp.w && vp.h
                ? fishEyeEdgesOnlyXY(baseX, baseY, vp.w, vp.h, FISHEYE_STRENGTH, FISHEYE_EDGE_START)
                : { x: baseX, y: baseY };

            const renderX = withLens.x;
            const renderY = withLens.y;

            const life = performance.now() - card.bornAt;
            const appearOpacity = Math.min(life / FADE_DURATION, 1);

            const inactiveOpacity = card.isActive ? 1 : 0.55;
            const finalOpacity = appearOpacity * inactiveOpacity;

            const isHovered = hoveredCardId === card.id;
            const eggSrc = card.data.easterEgg;

            const text = card.isActive
              ? card.data.description
              : 'Пу пу пу, похоже статья пока не вышла';

            return (
              <div
                key={card.id}
                className="depth-card"
                style={{
                  width: card.size,
                  height: card.size * 1.35,
                  opacity: finalOpacity,
                  transition: 'opacity 400ms ease',
                  transform: `
                    translate(-50%, -50%)
                    translate3d(${renderX}px, ${renderY}px, ${card.z}px)
                    scale(${scale})
                  `,
                  transformOrigin: 'center center',
                  willChange: 'transform, opacity',
                  cursor: card.isActive ? 'pointer' : 'not-allowed',
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                }}
                onMouseEnter={(e) => {
                  setHoveredCardId(card.id);
                  hoveredElRef.current = e.currentTarget as HTMLDivElement;
                  recomputePanelSide();
                }}
                onMouseLeave={() => {
                  setHoveredCardId(null);
                  hoveredElRef.current = null;
                }}
              >
                <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'visible' }}>
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      height: '100%',
                      overflow: 'hidden',
                      borderRadius: 10,
                    }}
                  >
                    <img
                      src={card.data.photo}
                      alt={card.data.name}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        display: 'block',
                      }}
                    />

                    {/* ✅ Пасхалка видна ВСЕГДА (если есть easterEgg) */}
                    {eggSrc && (
                      <img
                        src={eggSrc}
                        alt=""
                        aria-hidden="true"
                        style={{
                          position: 'absolute',
                          top: 8,
                          right: 8,
                          width: 44,
                          height: 44,
                          pointerEvents: 'none',
                          animation: 'eggWiggle 1.4s ease-in-out infinite',
                          opacity: 0.9,
                          filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.25))',
                        }}
                      />
                    )}
                  </div>

                  {isHovered && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 10,
                        left: panelSide === 'right' ? `calc(100% + ${SIDE_GAP}px)` : undefined,
                        right: panelSide === 'left' ? `calc(100% + ${SIDE_GAP}px)` : undefined,
                        width: SIDE_PANEL_WIDTH,
                        padding: '14px 14px',
                        borderRadius: 14,
                        background: 'rgba(0,0,0,0.72)',
                        color: '#fff',
                        pointerEvents: 'none',
                        backdropFilter: 'blur(10px)',
                        WebkitBackdropFilter: 'blur(10px)',
                        boxShadow: '0 12px 34px rgba(0,0,0,0.18)',
                      }}
                    >
                      <div style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.2 }}>
                        {card.data.name}
                      </div>

                      <div
                        style={{
                          marginTop: 8,
                          fontSize: 14,
                          lineHeight: 1.35,
                          display: '-webkit-box',
                          WebkitLineClamp: 4,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                          opacity: 0.95,
                        }}
                      >
                        {text}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
      </div>
    </section>
  );
}
