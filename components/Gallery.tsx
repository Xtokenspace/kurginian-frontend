'use client';

import { useState, useEffect, Suspense, useRef } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { useAppContext, PrintSize, PRINT_PRICES } from '@/context/AppContext';
import { Blurhash } from 'react-blurhash';
import CollageCreator from './CollageCreator'; // <-- ИМПОРТ НОВОГО КОМПОНЕНТА

// --- НОВЫЕ ИНТЕРФЕЙСЫ ДЛЯ ИИ ---
export interface GuestCluster {
  avatar_filename: string;
  bbox: number[];
  photo_count: number;
}

// --- ИНТЕРФЕЙСЫ ---
export interface MatchedPhoto {
  filename: string;
  width: number;
  height: number;
  blurhash?: string;
  cluster_ids?: string[];
  urls: {
    web: string;
    thumb: string;
  };
}

interface GalleryProps {
  photos: MatchedPhoto[];
  slug: string;
  expiresAt?: string | null;
  isVip?: boolean;
  currentLanguage?: 'fr' | 'en' | 'ru';
  guestClusters?: Record<string, GuestCluster>;
  cinemaUrl?: string; // <-- КАНОНИЧЕСКИЙ URL КИНОЗАЛА V2 / LEGACY
  cinemaClipUrl?: string; // <-- ПРОПС КИНОЗАЛА (LEGACY FALLBACK)

  // === УМНОЕ УПРАВЛЕНИЕ LIGHTBOX И ФИЛЬТРОМ ИЗ АДМИНКИ ===
  isLightboxOpen?: boolean;
  setIsLightboxOpen?: (open: boolean) => void;
  selectedGuestId?: string | null;
  setSelectedGuestId?: (id: string | null) => void;
}

// --- ПЕРЕВОДЫ ДЛЯ LIGHTBOX И SMART SEARCH ---
const translations = {
  fr: { 
    download: "Télécharger", share: "Partager", saveAll: "Enregistrer mes photos", copied: "Lien copié !", shareText: "Regardez cette magnifique photo sur KURGINIAN Premium Gallery ✨",
    expiresText: "Votre abonnement premium est actif jusqu'au",
    feedbackTitle: "Merci !", feedbackText: "Vos émotions sont précieuses. Partagez votre avis sur Instagram.", instagramBtn: "Écrire sur Instagram",
    noPhotos: "Aucune photo trouvée.",
    copyPrompt: "Copiez ce lien :",
    shareTitle: "Mes photos KURGINIAN",
    saveToGallery: "Enregistrer dans la pellicule",
    guests: "Invités",
    foundForGuest: "photos trouvées",
    resetFilter: "✕ Réinitialiser",
    downloadGuest: "Télécharger la sélection",
    whoIsHere: "Qui est sur la photo ?",
    closeScanner: "✕ Fermer",
    shareGuest: "Partager la sélection",
    shareGuestText: "Regardez ma sélection de photos personnelle de l'événement ! ✨",
    togetherWith: "Ensemble sur la photo",
    // --- НОВЫЕ ТЕКСТЫ ДЛЯ МУЛЬТИВЫБОРА ---
    select: "Sélectionner",
    selected: "sélectionné(s)",
    cancel: "Annuler",
    actions: "Actions avec l'image",
    createCollage: "Créer L'Édition",
    // --- ТЕКСТЫ ДЛЯ КОРЗИНЫ И ПЕЧАТИ ---
    orderPrints: "Commander tirages",
    cartTitle: "Votre Commande",
    freeShipping: "Livraison gratuite",
    addMoreForFree: "Ajoutez {amount}€ pour la livraison gratuite en France 🇫🇷",
    checkout: "Passer à la caisse",
    emptyCart: "Votre panier est vide",
    total: "Total :",
    size: "Format",
    // --- НОВЫЕ ТЕКСТЫ ДЛЯ ZIP АРХИВА ---
    zipSuccessTitle: "Archive Téléchargée",
    zipSuccessDesc: "Toutes les photos sont regroupées dans un seul fichier. Retrouvez-le dans l'application « Fichiers » (Téléchargements) de votre téléphone. Touchez-le pour l'extraire.",
    zipSuccessBtn: "Compris",
    zipPartsTitle: "Télécharger la collection",
    zipPartsDesc: "{total} photos · Divisée en {count} parties optimisées pour un téléchargement rapide et fiable sur téléphone et ordinateur.",
    zipPartLabel: "Partie",
    zipPhotosRange: "Photos",
    zipPhotosUnit: "photos",
    zipPartDownload: "Télécharger",
    zipPartDownloaded: "Téléchargée",
    zipPartsCounter: "Téléchargées :",
    zipPartsClose: "Fermer",
    // --- Кинозал ---
    cinemaBtn: "Le Film & Cinéma"
  },
  en: {
    download: "Download", share: "Share", saveAll: "Save my photos", copied: "Link copied!", shareText: "Look at this beautiful photo on KURGINIAN Premium Gallery ✨",
    expiresText: "Your premium subscription is active until",
    feedbackTitle: "Thank you!", feedbackText: "Your emotions are precious. Share your review on Instagram.", instagramBtn: "Write on Instagram",
    noPhotos: "No photos found.",
    copyPrompt: "Copy this link:",
    shareTitle: "My KURGINIAN photos",
    saveToGallery: "Save to Camera Roll",
    guests: "Guests",
    foundForGuest: "photos found",
    resetFilter: "✕ Reset Filter",
    downloadGuest: "Download selection",
    whoIsHere: "Who is here?",
    closeScanner: "✕ Close",
    shareGuest: "Share collection",
    shareGuestText: "Check out my personal photo collection from the event! ✨",
    togetherWith: "Together in photo",
    // --- НОВЫЕ ТЕКСТЫ ДЛЯ МУЛЬТИВЫБОРА ---
    select: "Select",
    selected: "selected",
    cancel: "Cancel",
    actions: "Image Actions",
    createCollage: "Create L'Édition",
    // --- ТЕКСТЫ ДЛЯ КОРЗИНЫ И ПЕЧАТИ ---
    orderPrints: "Order prints",
    cartTitle: "Your Order",
    freeShipping: "Free shipping",
    addMoreForFree: "Add {amount}€ for free shipping in France 🇫🇷",
    checkout: "Checkout securely",
    emptyCart: "Your cart is empty",
    total: "Total:",
    size: "Size",
    zipSuccessTitle: "Archive Downloaded",
    zipSuccessDesc: "All photos are packed into a single file. Find it in your 'Files' app (Downloads) on your phone. Tap it to unzip.",
    zipSuccessBtn: "Got it",
    zipPartsTitle: "Download collection",
    zipPartsDesc: "{total} photos · Split into {count} optimized parts for fast, reliable downloads on phone and computer.",
    zipPartLabel: "Part",
    zipPhotosRange: "Photos",
    zipPhotosUnit: "photos",
    zipPartDownload: "Download",
    zipPartDownloaded: "Downloaded",
    zipPartsCounter: "Downloaded:",
    zipPartsClose: "Close",
    // --- Кинозал ---
    cinemaBtn: "Wedding Cinema"
  },
  ru: {
    download: "Скачать", share: "Поделиться", saveAll: "Сохранить мои фото", copied: "Ссылка скопирована!", shareText: "Посмотрите на это великолепное фото в KURGINIAN Premium Gallery ✨",
    expiresText: "Ваша премиум-подписка активна до",
    feedbackTitle: "Спасибо!", feedbackText: "Ваши эмоции бесценны. Поделитесь отзывом в Instagram.", instagramBtn: "Написать в Instagram",
    noPhotos: "Фотографии не найдены.",
    copyPrompt: "Скопируйте ссылку:",
    shareTitle: "Мои фото KURGINIAN",
    saveToGallery: "Сохранить в фотопленку",
    guests: "Гости",
    foundForGuest: "фото найдено",
    resetFilter: "✕ Сбросить фильтр",
    downloadGuest: "Скачать архив гостя",
    whoIsHere: "Кто на фото?",
    closeScanner: "✕ Скрыть",
    shareGuest: "Поделиться подборкой",
    shareGuestText: "Посмотрите мою персональную подборку фотографий с мероприятия! ✨",
    togetherWith: "Вместе в кадре",
    // --- НОВЫЕ ТЕКСТЫ ДЛЯ МУЛЬТИВЫБОРА ---
    select: "Выбрать",
    selected: "выбрано",
    cancel: "Отмена",
    actions: "Действия с фото",
    createCollage: "Создать L'Édition",
    // --- ТЕКСТЫ ДЛЯ КОРЗИНЫ И ПЕЧАТИ ---
    orderPrints: "Заказать печать",
    cartTitle: "Ваш заказ",
    freeShipping: "Бесплатная доставка",
    addMoreForFree: "Добавьте на {amount}€ для бесплатной доставки по Франции 🇫🇷",
    checkout: "Оплатить заказ",
    emptyCart: "Ваша корзина пуста",
    total: "Итого:",
    size: "Формат",
    zipSuccessTitle: "Архив Загружен",
    zipSuccessDesc: "Все фотографии упакованы в один файл для экономии памяти. Вы найдете его в приложении «Файлы» (Загрузки) на вашем телефоне. Нажмите на него, чтобы распаковать.",
    zipSuccessBtn: "Понятно",
    zipPartsTitle: "Скачать коллекцию",
    zipPartsDesc: "{total} фото · Разбито на {count} оптимизированных частей для быстрой и надёжной загрузки на телефон и компьютер.",
    zipPartLabel: "Часть",
    zipPhotosRange: "Фото",
    zipPhotosUnit: "фото",
    zipPartDownload: "Скачать",
    zipPartDownloaded: "Скачано",
    zipPartsCounter: "Скачано:",
    zipPartsClose: "Закрыть",
    // --- Кинозал ---
    cinemaBtn: "Свадебный Кинозал"
  }
} as const;

// --- ВАРИАНТЫ АНИМАЦИИ ---
const containerVariants: Variants = {
  hidden: { opacity: 1 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05, 
    },
  },
};

const brickVariants: Variants = {
  hidden: { opacity: 0, y: 15, scale: 0.98 },
  visible: { 
    opacity: 1, 
    y: 0, 
    scale: 1,
    transition: { type: "spring", stiffness: 100, damping: 15 }
  },
};

// --- КОМПОНЕНТ АВАТАРА ГОСТЯ (LUXURY PORTRAIT MEDALLION) ---
function FaceBubble({
  clusterId,
  cluster,
  photos,
  isSelected,
  onClick,
  size = 'md',
  showCount = false,
}: {
  clusterId?: string;
  cluster: GuestCluster;
  photos: MatchedPhoto[];
  isSelected: boolean;
  onClick: () => void;
  size?: 'sm' | 'md' | 'lg';
  showCount?: boolean;
}) {
  const photo = photos.find(p => p.filename === cluster.avatar_filename) || (clusterId ? photos.find(p => p.cluster_ids?.includes(clusterId)) : undefined);
  if (!photo) return null;

  const [x1, y1, x2, y2] = cluster.bbox;
  const faceWidth = x2 - x1;
  const faceHeight = y2 - y1;
  
  // 1. Идеальный студийный центр лица (глаза чуть выше середины, подбородок и прическа в кадре)
  const cx = x1 + faceWidth / 2;
  const cy = y1 + faceHeight * 0.44;
  
  // 2. Более крупный портретный кроп (1.54 вместо 1.8) — лицо на 20% крупнее и лучше узнается на телефоне
  const paddingFactor = 1.54;
  const targetSize = Math.max(faceWidth, faceHeight) * paddingFactor;

  // 3. Вычисляем масштаб и сдвиг картинки
  const widthPercent = (photo.width / targetSize) * 100;
  const heightPercent = (photo.height / targetSize) * 100;
  const transX = (cx / photo.width) * 100;
  const transY = (cy / photo.height) * 100;

  // 4. РЕТИНА-ЧЕТКОСТЬ: для средних/общих планов берем 2500px оригинал с ленивой загрузкой
  const avatarSrc = (targetSize / photo.width) < 0.28 ? photo.urls.web : photo.urls.thumb;

  const sizeClasses =
    size === 'lg'
      ? 'w-[84px] h-[84px] md:w-24 md:h-24'
      : size === 'sm'
      ? 'w-14 h-14 md:w-16 md:h-16'
      : 'w-16 h-16 md:w-20 md:h-20';

  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.94 }}
      onClick={onClick}
      className="relative flex-shrink-0 flex flex-col items-center cursor-pointer group focus:outline-none"
    >
      <div
        className={`relative ${sizeClasses} rounded-full overflow-hidden bg-[#111] transition-all duration-300 ${
          isSelected
            ? 'ring-2 ring-lux-gold shadow-[0_0_24px_rgba(212,175,55,0.45)] scale-105'
            : 'ring-[1.5px] ring-lux-gold/30 group-hover:ring-lux-gold shadow-[0_6px_20px_rgba(0,0,0,0.65)]'
        }`}
      >
        <img
          src={avatarSrc}
          alt="Guest"
          loading="lazy"
          decoding="async"
          className="absolute max-w-none pointer-events-none select-none"
          style={{
            width: `${widthPercent}%`,
            height: `${heightPercent}%`,
            left: '50%',
            top: '50%',
            transform: `translate(-${transX}%, -${transY}%)`
          }}
        />
        {/* Тонкий стеклянный внутренний блик-ободок (эффект объектива Leica) */}
        <div className="absolute inset-0 rounded-full ring-1 ring-inset ring-white/15 pointer-events-none" />
      </div>

      {/* Аккуратный стеклянный бейдж с количеством фото на нижнем ободе кружка */}
      {showCount && cluster.photo_count > 0 && (
        <span
          className={`-mt-3 relative z-10 px-2 py-0.5 rounded-full text-[9px] md:text-[10px] font-mono font-bold tracking-wider leading-none transition-colors shadow-md ${
            isSelected
              ? 'bg-lux-gold text-black border border-lux-gold'
              : 'bg-[#0a0a0a]/95 text-lux-gold border border-lux-gold/35 group-hover:border-lux-gold'
          }`}
        >
          {cluster.photo_count}
        </span>
      )}
    </motion.button>
  );
}

// --- КОМПОНЕНТ ОДНОГО ФОТО ---
function PhotoRowItem({ 
  photo, index, onOpen, isSelectionMode, isSelected, onToggleSelect, onLongPress 
}: { 
  photo: MatchedPhoto; index: number; onOpen: () => void; 
  isSelectionMode: boolean; isSelected: boolean; onToggleSelect: (filename: string) => void; onLongPress: (index: number) => void;
}) {
  const flexGrow = photo.width / photo.height;
  // Нативный CSS clamp для отзывчивой высоты строки (Zero-JS layout shift protection).
  // На мобильных базовая высота ~120px (2-3 фото в ряд), на десктопе - 250px.
  const flexBasisTemplate = `calc(${flexGrow} * clamp(120px, 25vw, 250px))`;
  const [isLoaded, setIsLoaded] = useState(false);
  const pressTimer = useRef<NodeJS.Timeout | null>(null);

  // Логика кастомного 3D-Touch
  const startPress = () => {
    if (isSelectionMode) return; // Если уже выбираем, долгий тап не нужен
    pressTimer.current = setTimeout(() => {
      onLongPress(index);
    }, 400); // 400мс удержания = 3D Touch
  };

  const cancelPress = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
  };

  return (
    <motion.div
      layout 
      id={`photo-card-${index}`}
      variants={brickVariants}
      initial="hidden"
      animate="visible"
      exit={{ opacity: 0, scale: 0.8 }}
      whileHover={{ scale: 1.015, zIndex: 1 }}
      whileTap={{ scale: 0.985 }}
      // --- БЛОКИРУЕМ СИСТЕМНОЕ МЕНЮ И СЛУШАЕМ ПАЛЕЦ ---
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
      onTouchStart={startPress}
      onTouchEnd={cancelPress}
      onTouchMove={cancelPress}
      onMouseDown={startPress}
      onMouseUp={cancelPress}
      onMouseLeave={cancelPress}
      onClick={() => {
        // В обычном режиме клик в любое место открывает фото.
        // В режиме выбора родительский клик отключается (работают 50/50 зоны внутри).
        if (!isSelectionMode) onOpen();
      }}
      className={`relative overflow-hidden group transition-colors shadow-lg active:shadow-gold-glow cursor-pointer bg-lux-card ${
        isSelected ? 'border-2 border-lux-gold scale-95' : 'border border-lux-gold/10 hover:border-lux-gold/60'
      }`}
      style={{
        flexGrow: flexGrow,
        flexBasis: flexBasisTemplate,
        aspectRatio: `${photo.width} / ${photo.height}`,
      }}
    >
      {/* ПРЕМИАЛЬНЫЙ BLURHASH ИЛИ СКЕЛЕТОН */}
      {!isLoaded && (
        <div className="absolute inset-0 z-10 overflow-hidden bg-[#0a0a0a]">
          {photo.blurhash ? (
            <Blurhash hash={photo.blurhash} width="100%" height="100%" resolutionX={32} resolutionY={32} punch={1} />
          ) : (
            <motion.div 
              animate={{ x: ['-100%', '200%'] }}
              transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
              className="absolute top-0 bottom-0 w-1/2 bg-gradient-to-r from-transparent via-white/5 to-transparent skew-x-12"
            />
          )}
        </div>
      )}

      <Image
        src={photo.urls.thumb}
        alt={photo.filename}
        fill
        unoptimized
        priority={index < 6}
        sizes="(max-width: 768px) 100vw, 50vw"
        onLoad={() => setIsLoaded(true)}
        className={`object-cover transition-all duration-[800ms] ease-out pointer-events-none ${
          isLoaded ? 'opacity-100 blur-0' : 'opacity-0 blur-md scale-105'
        } ${isSelected ? 'opacity-80' : 'group-hover:scale-105'}`}
      />
      
      {/* === ИНТЕРФЕЙС МУЛЬТИВЫБОРА (Apple 50/50 Split Zones) === */}
      <AnimatePresence>
        {isSelectionMode && (
          <>
            {/* ВЕРХНЯЯ ПОЛОВИНА = ОТКРЫТЬ ФОТО */}
            <div 
              className="absolute top-0 left-0 right-0 h-1/2 z-30 cursor-pointer"
              onClick={(e) => { e.stopPropagation(); onOpen(); }}
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.5 }}
                className="absolute top-2 right-2 w-8 h-8 bg-black/40 backdrop-blur-md border border-white/20 rounded-full flex items-center justify-center text-white hover:text-lux-gold hover:border-lux-gold/50 transition-colors shadow-lg"
              >
                <svg className="w-4 h-4 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3.75v4.5m0-4.5h4.5m-4.5 0L9 9M3.75 20.25v-4.5m0 4.5h4.5m-4.5 0L9 15M20.25 3.75h-4.5m4.5 0v4.5m0-4.5L15 9m5.25 11.25h-4.5m4.5 0v-4.5m0 4.5L15 15" />
                </svg>
              </motion.div>
            </div>

            {/* НИЖНЯЯ ПОЛОВИНА = ВЫБРАТЬ ФОТО */}
            <div 
              className="absolute bottom-0 left-0 right-0 h-1/2 z-30 cursor-pointer"
              onClick={(e) => { e.stopPropagation(); onToggleSelect(photo.filename); }}
            >
              <motion.div 
                initial={{ opacity: 0, scale: 0.2 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.2 }}
                className="absolute bottom-3 right-3 pointer-events-none"
              >
                <motion.div 
                  animate={{ 
                    backgroundColor: isSelected ? '#D4AF37' : 'rgba(0,0,0,0.3)',
                    borderColor: isSelected ? '#D4AF37' : 'rgba(255,255,255,0.5)',
                    scale: isSelected ? 1.1 : 1
                  }}
                  transition={{ type: "spring", stiffness: 400, damping: 25 }}
                  className="w-6 h-6 rounded-full border-2 flex items-center justify-center backdrop-blur-sm shadow-lg"
                >
                  <AnimatePresence>
                    {isSelected && (
                      <motion.svg 
                        initial={{ pathLength: 0, opacity: 0 }}
                        animate={{ pathLength: 1, opacity: 1 }}
                        exit={{ opacity: 0, scale: 0 }}
                        transition={{ duration: 0.2 }}
                        className="w-4 h-4 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                      </motion.svg>
                    )}
                  </AnimatePresence>
                </motion.div>
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>

      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 z-20 pointer-events-none" />
    </motion.div>
  );
}

// --- APPLE PHOTOS 120 FPS ZOOM & PAN ENGINE (Touch + Trackpad + Mouse) ---
type SafariGestureEvent = Event & {
  scale?: number;
  clientX?: number;
  clientY?: number;
};

interface LightboxZoomCanvasProps {
  photo: MatchedPhoto;
  canNavigate: boolean;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
  onZoomChange: (isZoomed: boolean) => void;
  resetTrigger: number;
  triggerVibration: (pattern: number | number[]) => void;
}

function LightboxZoomCanvas({
  photo,
  canNavigate,
  onNext,
  onPrev,
  onClose,
  onZoomChange,
  resetTrigger,
  triggerVibration,
}: LightboxZoomCanvasProps) {
  const MIN_SCALE = 1;
  const MAX_SCALE = 4.5;
  const DOUBLE_TAP_SCALE = 2.5;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const naturalSizeRef = useRef<{ w: number; h: number }>({
    w: photo.width || 0,
    h: photo.height || 0,
  });

  // Все координаты живут в ref — 0 ре-рендеров React во время щипка/перетаскивания (120 FPS)
  const transformRef = useRef({ scale: 1, x: 0, y: 0, opacity: 1 });
  const isZoomedRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);
  const lastTouchTimeRef = useRef(0);
  const wheelSwipeLockRef = useRef(0);
  const lastTrackpadPanTimeRef = useRef(0);
  const lastMousePosRef = useRef({ x: 0, y: 0 });
  const lastTapRef = useRef({ time: 0, x: 0, y: 0 });

  // Свежие коллбэки без переподписки нативных слушателей посреди жеста
  const callbacksRef = useRef({ onNext, onPrev, onClose, onZoomChange, triggerVibration, canNavigate });
  callbacksRef.current = { onNext, onPrev, onClose, onZoomChange, triggerVibration, canNavigate };

  const clamp = (val: number, min: number, max: number) => Math.min(max, Math.max(min, val));

  const rubberBand = (val: number, max: number) => {
    if (val > max) return max + (val - max) * 0.28;
    if (val < -max) return -max + (val + max) * 0.28;
    return val;
  };

  const getContainerMetrics = () => {
    const el = containerRef.current;
    if (!el) {
      return {
        cx: window.innerWidth / 2,
        cy: window.innerHeight / 2,
        cw: window.innerWidth,
        ch: window.innerHeight,
      };
    }
    const rect = el.getBoundingClientRect();
    return {
      cx: rect.left + rect.width / 2,
      cy: rect.top + rect.height / 2,
      cw: rect.width,
      ch: rect.height,
    };
  };

  // Точный расчёт видимых границ object-contain фотографии при текущем масштабе
  const getBounds = (scale: number) => {
    const { cw, ch } = getContainerMetrics();
    const nw = naturalSizeRef.current.w || cw;
    const nh = naturalSizeRef.current.h || ch;
    const containerAspect = cw / Math.max(1, ch);
    const imgAspect = nw / Math.max(1, nh);

    let fw: number;
    let fh: number;
    if (imgAspect > containerAspect) {
      fw = cw;
      fh = cw / imgAspect;
    } else {
      fh = ch;
      fw = ch * imgAspect;
    }

    return {
      maxX: Math.max(0, (fw * scale - cw) / 2),
      maxY: Math.max(0, (fh * scale - ch) / 2),
    };
  };

  const cancelAnim = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const applyTransform = (activeGesture: boolean) => {
    const stage = stageRef.current;
    const container = containerRef.current;
    if (!stage) return;

    const { scale, x, y, opacity } = transformRef.current;

    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }

    stage.style.willChange = 'transform';
    if (!activeGesture) {
      // Через 140мс после остановки жеста отключаем will-change для идеальной Retina-чёткости в Safari/Chrome
      settleTimerRef.current = window.setTimeout(() => {
        if (stageRef.current) stageRef.current.style.willChange = 'auto';
      }, 140);
    }

    stage.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    stage.style.opacity = opacity < 0.999 ? opacity.toFixed(3) : '1';

    if (container) {
      if (scale > 1.03) {
        container.style.cursor = activeGesture ? 'grabbing' : 'grab';
      } else {
        container.style.cursor = 'zoom-in';
      }
    }

    const zoomed = scale > 1.03;
    if (zoomed !== isZoomedRef.current) {
      isZoomedRef.current = zoomed;
      callbacksRef.current.onZoomChange(zoomed);
    }
  };

  const animateTo = (
    targetScale: number,
    targetX: number,
    targetY: number,
    duration = 260
  ) => {
    cancelAnim();
    const startScale = transformRef.current.scale;
    const startX = transformRef.current.x;
    const startY = transformRef.current.y;
    const startOpacity = transformRef.current.opacity;

    if (
      Math.abs(startScale - targetScale) < 0.001 &&
      Math.abs(startX - targetX) < 0.5 &&
      Math.abs(startY - targetY) < 0.5 &&
      Math.abs(startOpacity - 1) < 0.005
    ) {
      transformRef.current = { scale: targetScale, x: targetX, y: targetY, opacity: 1 };
      applyTransform(false);
      return;
    }

    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / Math.max(1, duration));
      const ease = 1 - Math.pow(1 - t, 3.5);

      transformRef.current.scale = startScale + (targetScale - startScale) * ease;
      transformRef.current.x = startX + (targetX - startX) * ease;
      transformRef.current.y = startY + (targetY - startY) * ease;
      transformRef.current.opacity = startOpacity + (1 - startOpacity) * ease;

      applyTransform(t < 1);

      if (t < 1) {
        rafRef.current = requestAnimationFrame(step);
      } else {
        rafRef.current = null;
        transformRef.current = { scale: targetScale, x: targetX, y: targetY, opacity: 1 };
        applyTransform(false);
      }
    };

    rafRef.current = requestAnimationFrame(step);
  };

  // Плавная iOS-инерция + резиновый возврат к точным границам фото
  const startInertia = (initVx: number, initVy: number) => {
    cancelAnim();
    let vx = clamp(initVx, -3.2, 3.2);
    let vy = clamp(initVy, -3.2, 3.2);
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = clamp(now - lastTime, 4, 32);
      lastTime = now;
      const frameNorm = dt / 16.667;
      const { maxX, maxY } = getBounds(transformRef.current.scale);

      transformRef.current.x += vx * dt;
      transformRef.current.y += vy * dt;

      const friction = Math.pow(0.925, frameNorm);
      vx *= friction;
      vy *= friction;

      if (transformRef.current.x > maxX || transformRef.current.x < -maxX) {
        const clampedX = clamp(transformRef.current.x, -maxX, maxX);
        const spring = 1 - Math.pow(0.76, frameNorm);
        transformRef.current.x += (clampedX - transformRef.current.x) * spring;
        vx *= Math.pow(0.55, frameNorm);
      }

      if (transformRef.current.y > maxY || transformRef.current.y < -maxY) {
        const clampedY = clamp(transformRef.current.y, -maxY, maxY);
        const spring = 1 - Math.pow(0.76, frameNorm);
        transformRef.current.y += (clampedY - transformRef.current.y) * spring;
        vy *= Math.pow(0.55, frameNorm);
      }

      const clampedX = clamp(transformRef.current.x, -maxX, maxX);
      const clampedY = clamp(transformRef.current.y, -maxY, maxY);
      const outX = Math.abs(transformRef.current.x - clampedX);
      const outY = Math.abs(transformRef.current.y - clampedY);
      const speed = Math.hypot(vx, vy);

      if (speed < 0.015 && outX < 0.35 && outY < 0.35) {
        transformRef.current.x = clampedX;
        transformRef.current.y = clampedY;
        rafRef.current = null;
        applyTransform(false);
        return;
      }

      applyTransform(true);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  };

  // Фокусный зум в точку под курсором (тачпад / колёсико мыши)
  const zoomAroundPoint = (rawTargetScale: number, clientX: number, clientY: number) => {
    cancelAnim();
    const prevScale = transformRef.current.scale;
    const nextScale = clamp(rawTargetScale, MIN_SCALE, MAX_SCALE);

    if (nextScale <= 1.02) {
      transformRef.current = { scale: 1, x: 0, y: 0, opacity: 1 };
      applyTransform(false);
      return;
    }

    const { cx, cy } = getContainerMetrics();
    const fx = clientX - cx;
    const fy = clientY - cy;
    const ratio = nextScale / prevScale;

    let nextX = fx - (fx - transformRef.current.x) * ratio;
    let nextY = fy - (fy - transformRef.current.y) * ratio;

    const { maxX, maxY } = getBounds(nextScale);
    nextX = clamp(nextX, -maxX, maxX);
    nextY = clamp(nextY, -maxY, maxY);

    transformRef.current = { scale: nextScale, x: nextX, y: nextY, opacity: 1 };
    applyTransform(false);
  };

  // Двойной тап / двойной клик — зум точно в выбранное лицо/точку
  const toggleDoubleTapZoom = (clientX: number, clientY: number) => {
    callbacksRef.current.triggerVibration(15);
    if (transformRef.current.scale > 1.08) {
      animateTo(1, 0, 0, 260);
      return;
    }
    const { cx, cy } = getContainerMetrics();
    const fx = clientX - cx;
    const fy = clientY - cy;
    const { maxX, maxY } = getBounds(DOUBLE_TAP_SCALE);
    const targetX = clamp(-fx * DOUBLE_TAP_SCALE, -maxX, maxX);
    const targetY = clamp(-fy * DOUBLE_TAP_SCALE, -maxY, maxY);
    animateTo(DOUBLE_TAP_SCALE, targetX, targetY, 280);
  };

  // Программный сброс зума (по кнопке "1×")
  useEffect(() => {
    if (resetTrigger > 0 && transformRef.current.scale > 1.01) {
      animateTo(1, 0, 0, 260);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetTrigger]);

  // Нативные непассивные слушатели Touch, Wheel (Тачпад), Safari Gesture и Mouse Drag
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    type GestureMode = 'idle' | 'pinch' | 'pinch-ended' | 'pan' | 'swipe-x' | 'swipe-y';
    let mode: GestureMode = 'idle';
    let wasPinch = false;

    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastY = 0;
    let startTime = 0;
    let lastTime = 0;
    let vx = 0;
    let vy = 0;
    let moved = false;

    let pinchStartDist = 1;
    let pinchStartMidX = 0;
    let pinchStartMidY = 0;
    let pinchStartScale = 1;
    let pinchStartX = 0;
    let pinchStartY = 0;

    let safariGestureStartScale: number | null = null;

    let mouseDragging = false;
    let mouseMode: 'idle' | 'pan' | 'swipe-x' = 'idle';
    let mouseStartX = 0;
    let mouseLastX = 0;
    let mouseLastY = 0;
    let mouseLastTime = 0;
    let mouseVx = 0;
    let mouseVy = 0;

    const initPinch = (t1: Touch, t2: Touch) => {
      const { cx, cy } = getContainerMetrics();
      pinchStartDist = Math.max(10, Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY));
      pinchStartMidX = (t1.clientX + t2.clientX) / 2 - cx;
      pinchStartMidY = (t1.clientY + t2.clientY) / 2 - cy;
      if (transformRef.current.scale <= 1.02) {
        transformRef.current.x = 0;
        transformRef.current.y = 0;
        transformRef.current.opacity = 1;
      }
      pinchStartScale = Math.max(1, transformRef.current.scale);
      pinchStartX = transformRef.current.x;
      pinchStartY = transformRef.current.y;
      mode = 'pinch';
      wasPinch = true;
      moved = true;
    };

    const handleTouchStart = (e: TouchEvent) => {
      if ((e.target as HTMLElement | null)?.closest('button, a')) return;
      lastTouchTimeRef.current = Date.now();
      cancelAnim();

      if (e.touches.length === 2) {
        e.preventDefault();
        initPinch(e.touches[0], e.touches[1]);
      } else if (e.touches.length === 1) {
        const touch = e.touches[0];
        startX = lastX = touch.clientX;
        startY = lastY = touch.clientY;
        startTime = lastTime = performance.now();
        vx = 0;
        vy = 0;
        moved = false;
        wasPinch = false;
        mode = transformRef.current.scale > 1.02 ? 'pan' : 'idle';
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if ((e.target as HTMLElement | null)?.closest('button, a')) return;
      lastTouchTimeRef.current = Date.now();
      e.preventDefault();

      if (e.touches.length === 2) {
        if (mode !== 'pinch') {
          initPinch(e.touches[0], e.touches[1]);
        }
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        const { cx, cy } = getContainerMetrics();
        const dist = Math.max(10, Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY));
        const midX = (t1.clientX + t2.clientX) / 2 - cx;
        const midY = (t1.clientY + t2.clientY) / 2 - cy;

        const rawScale = pinchStartScale * (dist / pinchStartDist);
        let newScale = rawScale;
        if (rawScale < MIN_SCALE) {
          newScale = MIN_SCALE - (MIN_SCALE - Math.max(0.55, rawScale)) * 0.35;
        } else if (rawScale > MAX_SCALE) {
          newScale = MAX_SCALE + (rawScale - MAX_SCALE) * 0.25;
        }

        const ratio = newScale / pinchStartScale;
        let nextX = midX - (pinchStartMidX - pinchStartX) * ratio;
        let nextY = midY - (pinchStartMidY - pinchStartY) * ratio;

        const { maxX, maxY } = getBounds(Math.max(1, newScale));
        nextX = rubberBand(nextX, maxX);
        nextY = rubberBand(nextY, maxY);

        transformRef.current = { scale: newScale, x: nextX, y: nextY, opacity: 1 };
        applyTransform(true);
        return;
      }

      if (e.touches.length === 1) {
        if (mode === 'pinch-ended') return;
        const touch = e.touches[0];
        const now = performance.now();

        if (mode === 'pinch') {
          lastX = touch.clientX;
          lastY = touch.clientY;
          lastTime = now;
          vx = 0;
          vy = 0;
          mode = transformRef.current.scale > 1.05 ? 'pan' : 'pinch-ended';
          return;
        }

        const dx = touch.clientX - lastX;
        const dy = touch.clientY - lastY;
        const totalDx = touch.clientX - startX;
        const totalDy = touch.clientY - startY;
        const dt = Math.max(1, now - lastTime);

        if (!moved && Math.hypot(totalDx, totalDy) > 9) {
          moved = true;
        }

        if (mode === 'pan') {
          const { maxX, maxY } = getBounds(transformRef.current.scale);
          const resistX =
            (transformRef.current.x > maxX && dx > 0) || (transformRef.current.x < -maxX && dx < 0)
              ? 0.3
              : 1;
          const resistY =
            (transformRef.current.y > maxY && dy > 0) || (transformRef.current.y < -maxY && dy < 0)
              ? 0.3
              : 1;

          const stepX = dx * resistX;
          const stepY = dy * resistY;
          transformRef.current.x += stepX;
          transformRef.current.y += stepY;

          vx = vx * 0.45 + (stepX / dt) * 0.55;
          vy = vy * 0.45 + (stepY / dt) * 0.55;
          applyTransform(true);
        } else {
          if (mode === 'idle' && Math.hypot(totalDx, totalDy) > 8) {
            mode = Math.abs(totalDx) >= Math.abs(totalDy) ? 'swipe-x' : 'swipe-y';
          }

          if (mode === 'swipe-x') {
            const damp = callbacksRef.current.canNavigate ? 1 : 0.28;
            transformRef.current.x = totalDx * damp;
            transformRef.current.y = 0;
            transformRef.current.scale = 1;
            transformRef.current.opacity = 1;
            vx = vx * 0.45 + (dx / dt) * 0.55;
            applyTransform(true);
          } else if (mode === 'swipe-y') {
            const dragRatio = Math.min(1, Math.abs(totalDy) / 360);
            transformRef.current.x = 0;
            transformRef.current.y = totalDy;
            transformRef.current.scale = 1 - dragRatio * 0.14;
            transformRef.current.opacity = 1 - dragRatio * 0.45;
            vy = vy * 0.45 + (dy / dt) * 0.55;
            applyTransform(true);
          }
        }

        lastX = touch.clientX;
        lastY = touch.clientY;
        lastTime = now;
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      lastTouchTimeRef.current = Date.now();
      const now = performance.now();

      if (e.touches.length === 1 && mode === 'pinch') {
        const remain = e.touches[0];
        lastX = remain.clientX;
        lastY = remain.clientY;
        lastTime = now;
        vx = 0;
        vy = 0;
        mode = transformRef.current.scale > 1.05 ? 'pan' : 'pinch-ended';
        return;
      }

      if (e.touches.length > 0) return;

      if (!moved && !wasPinch && now - startTime < 260) {
        const nowMs = Date.now();
        const prev = lastTapRef.current;
        if (nowMs - prev.time < 300 && Math.hypot(startX - prev.x, startY - prev.y) < 48) {
          lastTapRef.current = { time: 0, x: 0, y: 0 };
          toggleDoubleTapZoom(startX, startY);
          mode = 'idle';
          return;
        }
        lastTapRef.current = { time: nowMs, x: startX, y: startY };
        mode = 'idle';
        return;
      }

      if (mode === 'pinch' || mode === 'pinch-ended' || transformRef.current.scale < 1.08) {
        if (mode === 'swipe-x') {
          const totalDx = lastX - startX;
          const freshVx = now - lastTime > 80 ? 0 : vx;
          if (callbacksRef.current.canNavigate && (totalDx > 70 || freshVx > 0.45)) {
            callbacksRef.current.onPrev();
          } else if (callbacksRef.current.canNavigate && (totalDx < -70 || freshVx < -0.45)) {
            callbacksRef.current.onNext();
          } else {
            animateTo(1, 0, 0, 220);
          }
        } else if (mode === 'swipe-y') {
          const totalDy = lastY - startY;
          const freshVy = now - lastTime > 80 ? 0 : vy;
          if (Math.abs(totalDy) > 100 || Math.abs(freshVy) > 0.55) {
            callbacksRef.current.onClose();
          } else {
            animateTo(1, 0, 0, 240);
          }
        } else if (transformRef.current.scale < 1.08) {
          animateTo(1, 0, 0, 240);
        } else {
          const clampedScale = clamp(transformRef.current.scale, MIN_SCALE, MAX_SCALE);
          const { maxX, maxY } = getBounds(clampedScale);
          const clampedX = clamp(transformRef.current.x, -maxX, maxX);
          const clampedY = clamp(transformRef.current.y, -maxY, maxY);
          animateTo(clampedScale, clampedX, clampedY, 220);
        }
        mode = 'idle';
        return;
      }

      if (mode === 'pan') {
        if (transformRef.current.scale > MAX_SCALE) {
          const { maxX, maxY } = getBounds(MAX_SCALE);
          animateTo(
            MAX_SCALE,
            clamp(transformRef.current.x, -maxX, maxX),
            clamp(transformRef.current.y, -maxY, maxY),
            220
          );
        } else {
          const freshVx = now - lastTime > 80 ? 0 : vx;
          const freshVy = now - lastTime > 80 ? 0 : vy;
          startInertia(freshVx, freshVy);
        }
      }

      mode = 'idle';
    };

    // === ТАЧПАД (MacBook / Windows / iPad) И КОЛЁСИКО МЫШИ ===
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      lastMousePosRef.current = { x: e.clientX, y: e.clientY };
      const nowMs = Date.now();

      if (!e.ctrlKey && (e.deltaX !== 0 || (e.deltaMode === 0 && Math.abs(e.deltaY) < 50))) {
        lastTrackpadPanTimeRef.current = nowMs;
      }

      const isMouseWheel =
        !e.ctrlKey &&
        nowMs - lastTrackpadPanTimeRef.current > 400 &&
        e.deltaX === 0 &&
        (e.deltaMode !== 0 || Math.abs(e.deltaY) >= 95);

      // 1. Щипок на тачпаде (ctrlKey) или прокрутка колёсиком мыши -> фокусный зум под курсор
      if (e.ctrlKey || isMouseWheel) {
        const clampedDelta = clamp(e.deltaY, -60, 60);
        const sensitivity = e.ctrlKey ? 0.011 : 0.0045;
        const factor = Math.exp(-clampedDelta * sensitivity);
        zoomAroundPoint(transformRef.current.scale * factor, e.clientX, e.clientY);
        return;
      }

      // 2. Двухпальцевое перемещение по тачпаду, когда фото увеличено
      if (transformRef.current.scale > 1.02) {
        cancelAnim();
        const { maxX, maxY } = getBounds(transformRef.current.scale);
        transformRef.current.x = clamp(transformRef.current.x - e.deltaX, -maxX, maxX);
        transformRef.current.y = clamp(transformRef.current.y - e.deltaY, -maxY, maxY);
        applyTransform(false);
        return;
      }

      // 3. Горизонтальный свайп 2 пальцами по тачпаду при 1× -> переключение фото
      if (
        callbacksRef.current.canNavigate &&
        Math.abs(e.deltaX) > 32 &&
        Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.5
      ) {
        if (nowMs - wheelSwipeLockRef.current > 450) {
          wheelSwipeLockRef.current = nowMs;
          if (e.deltaX > 0) callbacksRef.current.onNext();
          else callbacksRef.current.onPrev();
        }
      }
    };

    // === SAFARI macOS/iOS GESTURE EVENTS ===
    const handleGestureStart = (e: Event) => {
      e.preventDefault();
      if (Date.now() - lastTouchTimeRef.current > 400) {
        safariGestureStartScale = transformRef.current.scale;
      }
    };

    const handleGestureChange = (e: Event) => {
      e.preventDefault();
      if (Date.now() - lastTouchTimeRef.current > 400 && safariGestureStartScale !== null) {
        const ge = e as SafariGestureEvent;
        const scaleMult = typeof ge.scale === 'number' ? ge.scale : 1;
        const { cx, cy } = getContainerMetrics();
        const px = lastMousePosRef.current.x || cx;
        const py = lastMousePosRef.current.y || cy;
        zoomAroundPoint(safariGestureStartScale * scaleMult, px, py);
      }
    };

    const handleGestureEnd = (e: Event) => {
      e.preventDefault();
      safariGestureStartScale = null;
      if (transformRef.current.scale < 1.06) {
        animateTo(1, 0, 0, 220);
      }
    };

    // === ПЕРЕТАСКИВАНИЕ МЫШЬЮ НА ПК ===
    const handleMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      if (Date.now() - lastTouchTimeRef.current < 600) return;
      if ((e.target as HTMLElement | null)?.closest('button, a')) return;

      cancelAnim();
      mouseDragging = true;
      mouseStartX = mouseLastX = e.clientX;
      mouseLastY = e.clientY;
      mouseLastTime = performance.now();
      mouseVx = 0;
      mouseVy = 0;
      mouseMode = transformRef.current.scale > 1.02 ? 'pan' : 'swipe-x';
      if (mouseMode === 'pan') applyTransform(true);
    };

    const handleWindowMouseMove = (e: MouseEvent) => {
      lastMousePosRef.current = { x: e.clientX, y: e.clientY };
      if (!mouseDragging) return;

      const now = performance.now();
      const dx = e.clientX - mouseLastX;
      const dy = e.clientY - mouseLastY;
      const dt = Math.max(1, now - mouseLastTime);

      if (mouseMode === 'pan') {
        const { maxX, maxY } = getBounds(transformRef.current.scale);
        const resistX =
          (transformRef.current.x > maxX && dx > 0) || (transformRef.current.x < -maxX && dx < 0)
            ? 0.3
            : 1;
        const resistY =
          (transformRef.current.y > maxY && dy > 0) || (transformRef.current.y < -maxY && dy < 0)
            ? 0.3
            : 1;

        const stepX = dx * resistX;
        const stepY = dy * resistY;
        transformRef.current.x += stepX;
        transformRef.current.y += stepY;
        mouseVx = mouseVx * 0.45 + (stepX / dt) * 0.55;
        mouseVy = mouseVy * 0.45 + (stepY / dt) * 0.55;
        applyTransform(true);
      } else if (mouseMode === 'swipe-x') {
        const totalDx = e.clientX - mouseStartX;
        if (Math.abs(totalDx) > 8) {
          const damp = callbacksRef.current.canNavigate ? 1 : 0.25;
          transformRef.current.x = totalDx * damp;
          mouseVx = mouseVx * 0.45 + (dx / dt) * 0.55;
          applyTransform(true);
        }
      }

      mouseLastX = e.clientX;
      mouseLastY = e.clientY;
      mouseLastTime = now;
    };

    const handleWindowMouseUp = () => {
      if (!mouseDragging) return;
      mouseDragging = false;
      const now = performance.now();

      if (mouseMode === 'pan') {
        const freshVx = now - mouseLastTime > 80 ? 0 : mouseVx;
        const freshVy = now - mouseLastTime > 80 ? 0 : mouseVy;
        startInertia(freshVx, freshVy);
      } else if (mouseMode === 'swipe-x') {
        const totalDx = mouseLastX - mouseStartX;
        const freshVx = now - mouseLastTime > 80 ? 0 : mouseVx;
        if (callbacksRef.current.canNavigate && (totalDx > 75 || freshVx > 0.5)) {
          callbacksRef.current.onPrev();
        } else if (callbacksRef.current.canNavigate && (totalDx < -75 || freshVx < -0.5)) {
          callbacksRef.current.onNext();
        } else if (Math.abs(transformRef.current.x) > 0.5) {
          animateTo(1, 0, 0, 220);
        }
      }
      mouseMode = 'idle';
    };

    const handleDoubleClick = (e: MouseEvent) => {
      if (Date.now() - lastTouchTimeRef.current < 600) return;
      if ((e.target as HTMLElement | null)?.closest('button, a')) return;
      toggleDoubleTapZoom(e.clientX, e.clientY);
    };

    const handleResize = () => {
      if (transformRef.current.scale > 1.01) {
        const { maxX, maxY } = getBounds(transformRef.current.scale);
        transformRef.current.x = clamp(transformRef.current.x, -maxX, maxX);
        transformRef.current.y = clamp(transformRef.current.y, -maxY, maxY);
        applyTransform(false);
      }
    };

    container.addEventListener('touchstart', handleTouchStart, { passive: false });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', handleTouchEnd, { passive: true });
    container.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    container.addEventListener('wheel', handleWheel, { passive: false });
    container.addEventListener('gesturestart', handleGestureStart, { passive: false });
    container.addEventListener('gesturechange', handleGestureChange, { passive: false });
    container.addEventListener('gestureend', handleGestureEnd, { passive: false });
    container.addEventListener('mousedown', handleMouseDown);
    container.addEventListener('dblclick', handleDoubleClick);
    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnim();
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
      container.removeEventListener('touchcancel', handleTouchEnd);
      container.removeEventListener('wheel', handleWheel);
      container.removeEventListener('gesturestart', handleGestureStart);
      container.removeEventListener('gesturechange', handleGestureChange);
      container.removeEventListener('gestureend', handleGestureEnd);
      container.removeEventListener('mousedown', handleMouseDown);
      container.removeEventListener('dblclick', handleDoubleClick);
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
      window.removeEventListener('resize', handleResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo.filename]);

  return (
    <motion.div
      ref={containerRef}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
      className="relative w-full h-full flex items-center justify-center overflow-hidden touch-none select-none z-[102]"
      style={{ cursor: 'zoom-in', WebkitTouchCallout: 'none' }}
    >
      <div
        ref={stageRef}
        className="relative w-full h-full flex items-center justify-center origin-center"
      >
        <Image
          src={photo.urls.web}
          alt="Full view"
          fill
          unoptimized
          className="object-contain pointer-events-none select-none"
          priority
          draggable={false}
          placeholder="blur"
          blurDataURL={photo.urls.thumb}
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalWidth && img.naturalHeight) {
              naturalSizeRef.current = { w: img.naturalWidth, h: img.naturalHeight };
            }
          }}
        />
      </div>
    </motion.div>
  );
}

// --- ОСНОВНАЯ ГАЛЕРЕЯ ---
export default function Gallery({ 
  photos, 
  slug, 
  expiresAt, 
  isVip = false, 
  currentLanguage, 
  guestClusters,
  cinemaUrl,
  cinemaClipUrl, // <-- ДОБАВЛЕНО
  // Новые пропсы из админки (контролируемые)
  isLightboxOpen = false,
  setIsLightboxOpen,
  selectedGuestId: externalSelectedGuestId,
  setSelectedGuestId: externalSetSelectedGuestId
}: GalleryProps) {
  const router = useRouter();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [isLightboxZoomed, setIsLightboxZoomed] = useState(false);
  const [zoomResetTick, setZoomResetTick] = useState(0);
  const [showLightboxGuests, setShowLightboxGuests] = useState(false);

  // --- СТЕЙТЫ SMART SEARCH (ИИ ГОСТЕЙ) ---
  const [showGuests, setShowGuests] = useState(false);
  const [isGuestsExpanded, setIsGuestsExpanded] = useState(false);
  
  // Контролируемый selectedGuestId из админки
  const [internalSelectedGuestId, setInternalSelectedGuestId] = useState<string | null>(null);

  // Синхронизируем пропс из админки с внутренним состоянием
  useEffect(() => {
    setInternalSelectedGuestId(externalSelectedGuestId ?? null);
  }, [externalSelectedGuestId]);

  const selectedGuestId = internalSelectedGuestId;
  const selectedGuestIds = selectedGuestId ? selectedGuestId.split(',').filter(Boolean) : [];

  const setSelectedGuestId = (id: string | null) => {
    // Если включаем фильтр впервые — пушим состояние в историю, чтобы кнопка "Назад" не выкидывала из проекта
    if (id !== null && internalSelectedGuestId === null) {
      const params = new URLSearchParams(window.location.search);
      // Не пушим, если зашли по прямой магической ссылке (чтобы не сломать стартовую историю)
      if (!params.get('guest')) {
        window.history.pushState({ guestFilter: true }, "");
      }
    }
    setInternalSelectedGuestId(id);
    if (externalSetSelectedGuestId) externalSetSelectedGuestId(id);
  };

  // Тоггл гостя для режима «Мы вместе» (добавление/удаление второго и третьего человека)
  const toggleGuestInFilter = (id: string) => {
    triggerVibration(25);
    if (selectedGuestIds.includes(id)) {
      const next = selectedGuestIds.filter(g => g !== id);
      setSelectedGuestId(next.length > 0 ? next.join(',') : null);
    } else {
      const next = [...selectedGuestIds, id];
      setSelectedGuestId(next.join(','));
    }
  };

  // --- СТЕЙТЫ МУЛЬТИВЫБОРА И 3D TOUCH ---
  const [longPressedIndex, setLongPressedIndex] = useState<number | null>(null);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectionIntent, setSelectionIntent] = useState<'general' | 'print'>('general');
  const [selectedPhotos, setSelectedPhotos] = useState<Set<string>>(new Set());
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [showCollageCreator, setShowCollageCreator] = useState(false); // <-- СТЕЙТ КОЛЛАЖА
  const [generatedCollageUrl, setGeneratedCollageUrl] = useState<string | null>(null); // <-- СТЕЙТ ПРЕВЬЮ КОЛЛАЖА
  const [generatedCollageAspect, setGeneratedCollageAspect] = useState<"portrait" | "landscape" | "story">("portrait"); // <-- СТЕЙТ ФОРМЫ ХОЛСТА

  const handleLongPress = (index: number) => {
    triggerVibration([15, 30]); // Мягкий "тук-тук" при срабатывании 3D Touch
    window.history.pushState({ longPress: true }, ""); // <-- ПУШ ИСТОРИИ ДЛЯ ШТОРКИ
    setLongPressedIndex(index);
  };

  const togglePhotoSelection = (filename: string) => {
    triggerVibration(10);
    const newSelection = new Set(selectedPhotos);
    if (newSelection.has(filename)) newSelection.delete(filename);
    else newSelection.add(filename);
    setSelectedPhotos(newSelection);
  };

  const closeSelectionMode = () => {
    setIsSelectionMode(false);
    setSelectedPhotos(new Set());
  };

  // --- ФИЛЬТРАЦИЯ ФОТОГРАФИЙ ПО ВЫБРАННЫМ ГОСТЯМ (Режим «Мы вместе») ---
  const filteredPhotos = selectedGuestIds.length > 0
    ? photos.filter(p => selectedGuestIds.every(gid => p.cluster_ids?.includes(gid)))
    : photos;

  // ФУНКЦИЯ ШАРИНГА ПОДБОРКИ
  const handleShareGuest = async () => {
    triggerVibration(50);
    trackAction('share'); 
    // Генерируем магическую ссылку, которая сразу откроет этого гостя
    const shareLink = `${window.location.origin}/weddings/${slug}?guest=${selectedGuestId}`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'KURGINIAN Premium',
          text: t.shareGuestText, 
          url: shareLink,
        });
        return; 
      } catch (err) {
        if ((err as Error).name !== 'AbortError') console.error('Share failed:', err);
        return; 
      }
    }
    
    try {
      await navigator.clipboard.writeText(shareLink);
      setShowToast(true);
      setTimeout(() => setShowToast(false), 2000);
    } catch {
      prompt(t.copyPrompt, shareLink);
    }
  };

  useEffect(() => {
    // Перехват команд из глобального меню с умной историей
    const handleOpenCart = () => {
      if (!isCartOpen) {
        window.history.pushState({ cart: true }, "");
        setIsCartOpen(true);
      }
    };
    
    const handleStartSelection = () => {
      if (!isSelectionMode) {
        window.history.pushState({ selection: true }, "");
        setIsSelectionMode(true);
        setSelectionIntent('print'); // Гость пришел из меню печати
        window.scrollTo({ top: 0, behavior: 'smooth' }); // Поднимаем гостя наверх к фото
      }
    };
    
    window.addEventListener('open-print-cart', handleOpenCart);
    window.addEventListener('start-print-selection', handleStartSelection);
    
    return () => {
      window.removeEventListener('open-print-cart', handleOpenCart);
      window.removeEventListener('start-print-selection', handleStartSelection);
    };
  }, [isCartOpen, isSelectionMode]);

// УМНОЕ СКРЫТИЕ ИНТЕРФЕЙСА (Передаем стейт в ClientPage)
  useEffect(() => {
    if (setIsLightboxOpen) {
      setIsLightboxOpen(selectedIndex !== null || isSelectionMode || isCartOpen || showCollageCreator || generatedCollageUrl !== null);
    }
  }, [selectedIndex, isSelectionMode, isCartOpen, showCollageCreator, generatedCollageUrl, setIsLightboxOpen]);

  // Безопасное закрытие с откатом истории
  const closeSelectionSafe = () => {
    if (window.history.state?.selection) window.history.back();
    else {
      setIsSelectionMode(false);
      setSelectedPhotos(new Set());
    }
  };

  const closeCartSafe = () => {
    if (window.history.state?.cart) window.history.back();
    else setIsCartOpen(false);
  };

  const closeLongPressSafe = () => {
    if (window.history.state?.longPress) window.history.back();
    else setLongPressedIndex(null);
  };

  // БЛОКИРОВКА СКРОЛЛА (Ghost Scrolling Fix)
  useEffect(() => {
    if (selectedIndex !== null) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [selectedIndex]);

// Стейты уведомлений
  const [showToast, setShowToast] = useState(false);
  const [showCartToast, setShowCartToast] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  
  // Стейты умной печати (Smart Print UX)
  const [showSizeMenu, setShowSizeMenu] = useState(false);
  const [preferredSize, setPreferredSize] = useState<PrintSize | null>(null);
  const [customCartMsg, setCustomCartMsg] = useState<string | null>(null);
  const [showPrintSuccess, setShowPrintSuccess] = useState<string | null>(null); // <-- ПРЕМИУМ УВЕДОМЛЕНИЕ О ПЕЧАТИ
  const [showZipSuccess, setShowZipSuccess] = useState(false); // <-- ПРЕМИУМ УВЕДОМЛЕНИЕ ОБ АРХИВЕ

  useEffect(() => {
    // При загрузке галереи проверяем, выбирал ли гость размер ранее
    const savedSize = localStorage.getItem('kurginian_pref_size') as PrintSize;
    if (savedSize) setPreferredSize(savedSize);
  }, []);

  // Получаем язык и корзину из глобального контекста
  const { language: contextLanguage, getCartForSlug, addToCart, updateCartItem, removeFromCart, clearCart } = useAppContext();
  const cart = getCartForSlug(slug);
  const FREE_SHIPPING_THRESHOLD = 80;

  const cartTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const amountToFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - cartTotal);
  const progressPercent = Math.min(100, (cartTotal / FREE_SHIPPING_THRESHOLD) * 100);

  // Если язык пришел сверху (prop), используем его, иначе — глобальный
  const language = currentLanguage || contextLanguage;
  const t = translations[language];

  // МАГИЧЕСКАЯ ССЫЛКА И ПРОВЕРКА ОПЛАТЫ
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      
      // 1. Умный поиск гостей (Одиночный или Совместный ?guest=guest_1,guest_2)
      const guestParam = params.get('guest');
      if (guestParam && guestClusters) {
        const validIds = guestParam.split(',').filter(id => guestClusters[id]);
        if (validIds.length > 0) {
          setSelectedGuestId(validIds.join(','));
        }
      }

      // 2. Успешная оплата заказа печати
      const printSuccess = params.get('print_success');
      if (printSuccess) {
        if (clearCart) clearCart(slug); // Безопасная очистка корзины
        triggerVibration([50, 100, 50]); // Радостная вибрация
        
        // Вызываем премиальное модальное окно вместо системного alert
        setTimeout(() => setShowPrintSuccess(printSuccess), 500);
        
        // Очищаем URL, чтобы окно не вылезало повторно при обновлении страницы
        window.history.replaceState({}, '', window.location.pathname);
      }

      // 3. Автоматическое открытие корзины при переходе со страницы одного фото
      if (params.get('openCart') === 'true') {
        window.history.replaceState({}, '', window.location.pathname);
        setTimeout(() => {
          window.history.pushState({ cart: true }, "");
          setIsCartOpen(true);
        }, 150);
      }
    }
  }, [guestClusters, clearCart, language, slug]);

  // === HAPTIC FEEDBACK (Тактильность) ===
  const triggerVibration = (pattern: number | number[]) => {
    if (typeof window !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(pattern); } catch (e) {}
    }
  };

  // === ТИХАЯ АНАЛИТИКА (B2B Dashboard) ===
  const trackAction = (action: 'download' | 'share' | 'save_all', filename?: string) => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';
      fetch(`${apiUrl}/api/weddings/${slug}/track`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, filename }),
        keepalive: true, 
      }).catch(() => {}); 
    } catch (e) {}
  };

  // Функция скачивания
  const handleDownload = async (filename: string, url: string) => {
    triggerVibration(50);
    trackAction('download', filename); 
    try {
      // Zero-Bloat подход: Нативное скачивание через Cloudflare Transform Rule
      const downloadUrl = new URL(url);
      downloadUrl.searchParams.append('download', 'true');

      const link = document.createElement('a');
      link.href = downloadUrl.toString();
      link.target = '_top';
      link.rel = 'noopener noreferrer';
      link.download = filename;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // --- УМНЫЙ ПОКАЗ ОКНА ОТЗЫВОВ (1 раз в сутки) ---
      setTimeout(() => {
        const lastShown = localStorage.getItem('kurginian_feedback_shown');
        const now = Date.now();
        const oneDay = 24 * 60 * 60 * 1000; 

        if (!lastShown || now - parseInt(lastShown) > oneDay) {
          setShowFeedbackModal(true);
          localStorage.setItem('kurginian_feedback_shown', now.toString());
        }
      }, 1500); 

    } catch (err) {
      console.error(err);
    }
  };

  // Функция "Поделиться" (Native Web Share + Fallback)
  const handleShare = async (filename: string) => {
    triggerVibration(50);
    trackAction('share', filename); 
    const shareLink = `${window.location.origin}/weddings/${slug}?p=${filename}`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'KURGINIAN Premium',
          text: t.shareText, 
          url: shareLink,
        });
        return; 
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          console.error('Share failed:', err);
        }
        return; 
      }
    }
    
    try {
      await navigator.clipboard.writeText(shareLink);
      setShowToast(true);
      setTimeout(() => setShowToast(false), 2000);
    } catch {
      prompt(t.copyPrompt, shareLink);
    }
  };

  // === УЛУЧШЕННАЯ ФУНКЦИЯ СОХРАНЕНИЯ С PROGRESS BAR И РАЗБИВКОЙ НА ЧАСТИ ===
  const ZIP_CHUNK_SIZE = 350;
  const [isSaving, setIsSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState(0);
  const [zipPartsModal, setZipPartsModal] = useState<{
    batchKey: string;
    totalPhotos: number;
    parts: Array<{
      partIndex: number;
      totalParts: number;
      startNum: number;
      endNum: number;
      photos: MatchedPhoto[];
    }>;
  } | null>(null);
  const [activeZipPart, setActiveZipPart] = useState<number | null>(null);
  const [activeZipPartProgress, setActiveZipPartProgress] = useState(0);
  const [downloadedZipParts, setDownloadedZipParts] = useState<Record<number, boolean>>({});
  const lastZipBatchKeyRef = useRef<string>('');
  const wakeLockRef = useRef<any>(null); // Хранилище блокировки экрана

  // ИСПРАВЛЕНО: Защита WakeLock от сворачивания браузера (iOS/Android сбрасывают его).
  // Если юзер ответил в WhatsApp и вернулся, мы заново запрещаем экрану гаснуть.
  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible' && (isSaving || activeZipPart !== null) && 'wakeLock' in navigator) {
        try {
          wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
        } catch (err) {
          console.warn("Wake Lock re-acquire failed:", err);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isSaving, activeZipPart]);

  // === SMART SCROLL-TO-TOP PILL ===
  const [showScrollTop, setShowScrollTop] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      
      // Показываем кнопку, если мы ушли вниз больше чем на 1.5 экрана И скроллим вверх
      if (currentScrollY > window.innerHeight * 1.5 && currentScrollY < lastScrollY.current) {
        setShowScrollTop(true);
      } else {
        setShowScrollTop(false);
      }
      
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    triggerVibration(10);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setShowScrollTop(false);
  };

  const releaseWakeLockSafely = async () => {
    const activeLock = wakeLockRef.current;
    wakeLockRef.current = null;
    if (activeLock && typeof activeLock.release === 'function') {
      try {
        await activeLock.release();
      } catch (err) {
        console.warn("Wake Lock release failed:", err);
      }
    }
  };

  // Внутренняя функция скачивания одного ZIP-тома (<= 350 фото)
  const downloadZipBatch = async (
    batchPhotos: MatchedPhoto[],
    partIndex?: number,
    totalParts?: number,
    onProgress?: (p: number) => void
  ): Promise<boolean> => {
    triggerVibration([50, 30, 50]);
    trackAction('save_all');

    // --- WAKE LOCK API (Запрет на выключение экрана) ---
    try {
      if ('wakeLock' in navigator) {
        wakeLockRef.current = await (navigator as any).wakeLock.request('screen');
      }
    } catch (err) {
      console.warn("Wake Lock failed:", err);
    }

    // Имитация прогресса сборки на сервере
    let progressValue = 0;
    onProgress?.(0);
    const progressInterval = setInterval(() => {
      const step = Math.floor(Math.random() * 10) + 5;
      progressValue = Math.min(90, progressValue + step);
      onProgress?.(progressValue);
    }, 300);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';
      const requestBody: {
        filenames: string[];
        part_index?: number;
        total_parts?: number;
      } = {
        filenames: batchPhotos.map(p => p.filename),
      };
      if (typeof partIndex === 'number' && typeof totalParts === 'number') {
        requestBody.part_index = partIndex;
        requestBody.total_parts = totalParts;
      }

      const response = await fetch(`${apiUrl}/api/weddings/${slug}/generate-zip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) throw new Error("ZIP generation failed");
      const data = await response.json();
      if (!data.url) throw new Error("No URL in response");

      clearInterval(progressInterval);
      onProgress?.(100);

      const fallbackFilename =
        typeof partIndex === 'number' && typeof totalParts === 'number' && totalParts > 1
          ? `KURGINIAN_${slug.toUpperCase()}_Part_${partIndex}_of_${totalParts}.zip`
          : `KURGINIAN_${slug.toUpperCase()}_PHOTOS.zip`;
      const downloadName = String(data.filename || fallbackFilename);

      await new Promise<void>((resolve) => {
        setTimeout(() => {
          const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
          if (isMobile) {
            try {
              const link = document.createElement('a');
              link.href = data.url;
              link.target = '_top';
              link.rel = 'noopener noreferrer';
              link.download = downloadName;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
            } catch {
              window.location.href = data.url;
            }
          } else {
            const link = document.createElement('a');
            link.href = data.url;
            link.rel = 'noopener noreferrer';
            link.download = downloadName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
          }
          resolve();
        }, 450);
      });

      await releaseWakeLockSafely();
      return true;
    } catch (err) {
      clearInterval(progressInterval);
      await releaseWakeLockSafely();
      console.error("Save all failed:", err);
      const msg = language === 'ru'
        ? 'Ошибка скачивания архива. Попробуйте позже или скачайте фото по одному.'
        : language === 'en'
        ? 'Archive download error. Please try again or download photos individually.'
        : 'Erreur de téléchargement. Veuillez réessayer ou télécharger les photos une par une.';
      alert(msg);
      return false;
    }
  };

  // ПРИНИМАЕТ targetPhotos, чтобы можно было скачать либо всё, либо только фото гостя
  const handleSaveAll = async (targetPhotos: MatchedPhoto[]) => {
    if (isSaving || activeZipPart !== null || targetPhotos.length === 0) return;

    // Если фотографий больше 350 — открываем премиальную шторку выбора оптимизированных частей
    if (targetPhotos.length > ZIP_CHUNK_SIZE) {
      triggerVibration(15);
      const totalParts = Math.ceil(targetPhotos.length / ZIP_CHUNK_SIZE);
      const parts = Array.from({ length: totalParts }, (_, idx) => {
        const startIdx = idx * ZIP_CHUNK_SIZE;
        const slice = targetPhotos.slice(startIdx, startIdx + ZIP_CHUNK_SIZE);
        return {
          partIndex: idx + 1,
          totalParts,
          startNum: startIdx + 1,
          endNum: startIdx + slice.length,
          photos: slice,
        };
      });
      const batchKey = `${slug}:${targetPhotos.length}:${targetPhotos[0]?.filename || ''}:${targetPhotos[targetPhotos.length - 1]?.filename || ''}`;
      if (lastZipBatchKeyRef.current !== batchKey) {
        lastZipBatchKeyRef.current = batchKey;
        setDownloadedZipParts({});
      }
      setActiveZipPart(null);
      setActiveZipPartProgress(0);
      setZipPartsModal({
        batchKey,
        totalPhotos: targetPhotos.length,
        parts,
      });
      return;
    }

    // <= 350 фото: моментальное скачивание в 1 клик как раньше
    setIsSaving(true);
    setSaveProgress(0);
    const ok = await downloadZipBatch(targetPhotos, undefined, undefined, setSaveProgress);
    setIsSaving(false);
    setSaveProgress(0);
    if (ok) {
      // Премиум-подсказка об архиве через секунду после старта скачивания
      setTimeout(() => setShowZipSuccess(true), 800);
    }
  };

  const handleDownloadZipPart = async (part: {
    partIndex: number;
    totalParts: number;
    photos: MatchedPhoto[];
  }) => {
    if (activeZipPart !== null || isSaving) return;
    setActiveZipPart(part.partIndex);
    setActiveZipPartProgress(0);
    const ok = await downloadZipBatch(
      part.photos,
      part.partIndex,
      part.totalParts,
      setActiveZipPartProgress
    );
    if (ok) {
      setDownloadedZipParts((prev) => ({ ...prev, [part.partIndex]: true }));
    }
    setActiveZipPart(null);
    setActiveZipPartProgress(0);
  };

  // === HISTORY API: Умный перехват кнопки Назад ===
  const openLightbox = (index: number) => {
    triggerVibration(10); 
    setIsLightboxZoomed(false);
    setShowLightboxGuests(false);
    
    window.history.pushState({ lightbox: true }, "");
    setSelectedIndex(index);
  };

  const closeLightbox = () => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(10);
    
    // SMART SCROLL: Возвращаем фокус на фото в сетке
    if (selectedIndex !== null) {
      const currentIdx = selectedIndex;
      setTimeout(() => {
        const element = document.getElementById(`photo-card-${currentIdx}`);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 50);
    }

    setSelectedIndex(null);
    setIsLightboxZoomed(false);
    
    if (window.history.state && window.history.state.lightbox) {
      window.history.back();
    }
  };

  // Умный перехват кнопки "Назад" браузера (Lightbox + Смарт-фильтр гостей + Cart + Selection + LongPress)
  useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      // 0. Проверяем меню 3D Touch (Шторка действий)
      if (longPressedIndex !== null && !(e.state && e.state.longPress)) {
        setLongPressedIndex(null);
      }

      // 1. Проверяем Lightbox
      if (selectedIndex !== null && !(e.state && e.state.lightbox)) {
        setSelectedIndex(null);
        setIsLightboxZoomed(false);
      }

      // 2. Проверяем Корзину
      if (isCartOpen && !(e.state && e.state.cart)) {
        setIsCartOpen(false);
      }

      // 3. Проверяем Режим выбора
      if (isSelectionMode && !(e.state && e.state.selection)) {
        setIsSelectionMode(false);
        setSelectedPhotos(new Set());
      }
      
      // 3.5 Проверяем Коллаж
      if (showCollageCreator && !(e.state && e.state.collage)) {
        setShowCollageCreator(false);
      }

      // 3.6 Проверяем Превью Готового Коллажа
      if (generatedCollageUrl && !(e.state && e.state.collagePreview)) {
        setGeneratedCollageUrl(null);
      }

      // 4. Проверяем фильтр гостя
      if (internalSelectedGuestId !== null && !(e.state && (e.state.guestFilter || e.state.lightbox || e.state.cart || e.state.selection || e.state.longPress))) {
        setInternalSelectedGuestId(null);
        if (externalSetSelectedGuestId) externalSetSelectedGuestId(null);
        if (typeof window !== 'undefined') window.history.replaceState({}, '', window.location.pathname);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [longPressedIndex, selectedIndex, internalSelectedGuestId, isCartOpen, isSelectionMode, externalSetSelectedGuestId, showCollageCreator, generatedCollageUrl]);

  // Обработка клавиатуры (Escape глобально + Стрелки для Lightbox)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (selectedIndex !== null) closeLightbox();
        else if (isSelectionMode) closeSelectionSafe();
        else if (isCartOpen) closeCartSafe();
        else if (showCollageCreator) {
          setShowCollageCreator(false);
          if (window.history.state?.collage) window.history.back();
        }
        else if (generatedCollageUrl) {
          setGeneratedCollageUrl(null);
          if (window.history.state?.collagePreview) window.history.back();
        }
        else if (longPressedIndex !== null) {
          closeLongPressSafe();
        }
      }
      
      if (selectedIndex !== null) {
        if (e.key === 'ArrowRight') goToNext();
        if (e.key === 'ArrowLeft') goToPrev();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex, filteredPhotos.length, isLightboxZoomed, isSelectionMode, isCartOpen, longPressedIndex, showCollageCreator, generatedCollageUrl]);

  const goToNext = () => {
    if (isLightboxZoomed) setIsLightboxZoomed(false); // Сброс зума при перелистывании
    setShowLightboxGuests(false); // Скрываем сканер при перелистывании
    triggerVibration(10); 
    setSelectedIndex((prev) => (prev! + 1) % filteredPhotos.length);
  };
  
  const goToPrev = () => {
    if (isLightboxZoomed) setIsLightboxZoomed(false);
    setShowLightboxGuests(false); // Скрываем сканер при перелистывании
    triggerVibration(10); 
    setSelectedIndex((prev) => (prev! - 1 + filteredPhotos.length) % filteredPhotos.length);
  };

  if (!photos || photos.length === 0) {
    return (
      <div className="text-center py-20 bg-lux-card border border-lux-gold/20 rounded-sm">
        <p className="font-cinzel text-lux-gold/60 uppercase tracking-widest">
          {t.noPhotos}
        </p>
      </div>
    );
  }

  return (
    <>
      {/* СЕТКА ФОТОГРАФИЙ */}
      <Suspense fallback={<div className="min-h-screen bg-lux-bg" />}>
        
        {/* === PREMIUM ACTION HUB (Apple Pro Level) === */}
        <div className="flex flex-col items-center mb-12 px-4 w-full">
          {!selectedGuestId && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }} 
              animate={{ opacity: 1, y: 0 }}
              className="w-full max-w-lg flex flex-col gap-3"
            >
              {/* === 1. КИНОЗАЛ (Стиль Apple Cinematic) === */}
              {(cinemaUrl?.trim() || cinemaClipUrl?.trim()) && (
                <button
                  onClick={() => {
                    triggerVibration(20);
                    const cleanCinemaUrl = (cinemaUrl || '').trim();
                    if (cleanCinemaUrl) {
                      const host = window.location.hostname.toLowerCase();
                      const isLocalHost = host === 'localhost' || host === '127.0.0.1';
                      if (isLocalHost && /^https?:\/\/cinema\.kurginian\.pro\//i.test(cleanCinemaUrl)) {
                        window.location.href = `/cinema/${encodeURIComponent(slug)}`;
                        return;
                      }
                      window.location.href = cleanCinemaUrl;
                      return;
                    }
                    // Legacy-режим: прежнее поведение (отрезаем gallery. если он есть)
                    const baseUrl = window.location.origin.replace('gallery.', '');
                    window.location.href = `${baseUrl}/weddings/${slug}`;
                  }}
                  className="w-full flex items-center justify-between p-1.5 pl-6 bg-gradient-to-r from-[#0a0a0a] to-[#111] border border-lux-gold/30 rounded-[1.25rem] group hover:border-lux-gold/80 hover:shadow-[0_0_30px_rgba(212,175,55,0.15)] transition-all duration-500 active:scale-[0.98]"
                >
                  <div className="flex items-center gap-4">
                    <div className="relative flex items-center justify-center">
                      <div className="absolute inset-0 bg-lux-gold rounded-full blur-md opacity-20 group-hover:opacity-60 animate-pulse transition-opacity duration-700" />
                      <svg className="w-5 h-5 text-lux-gold relative z-10" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </div>
                    <span className="font-cinzel text-lux-gold font-bold uppercase tracking-[0.25em] text-[11px] md:text-xs">
                      {t.cinemaBtn}
                    </span>
                  </div>
                  <div className="bg-lux-gold/10 text-lux-gold rounded-xl p-3.5 group-hover:bg-lux-gold group-hover:text-black transition-colors duration-500">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                    </svg>
                  </div>
                </button>
              )}

              {/* === 2. СКАЧАТЬ И ПЕЧАТЬ (Apple iOS Glassmorphism - 50/50 Split) === */}
              <div className="grid grid-cols-2 gap-3 w-full">
                <button
                  onClick={() => handleSaveAll(photos)}
                  disabled={isSaving}
                  className={`flex flex-col items-center justify-center gap-2.5 py-5 md:py-6 rounded-[1.25rem] border backdrop-blur-md transition-all duration-300 active:scale-[0.97] relative overflow-hidden group ${
                    isSaving 
                      ? 'bg-[#0a0a0a] border-lux-gold/30 text-lux-gold shadow-[0_0_20px_rgba(212,175,55,0.1)]' 
                      : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06] hover:border-white/20 text-gray-300 hover:text-white'
                  }`}
                >
                  {isSaving && (
                    <div className="absolute left-0 top-0 bottom-0 bg-lux-gold/10 transition-all duration-300" style={{ width: `${saveProgress}%` }} />
                  )}
                  <div className="relative z-10 flex flex-col items-center gap-2.5">
                    {isSaving ? (
                      <div className="w-5 h-5 border-2 border-lux-gold/30 border-t-lux-gold rounded-full animate-spin" />
                    ) : (
                      <svg className="w-5 h-5 opacity-60 group-hover:opacity-100 group-hover:-translate-y-0.5 transition-all" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                      </svg>
                    )}
                    <span className="font-montserrat font-bold uppercase tracking-widest text-[9px] md:text-[10px]">
                      {isSaving ? `${saveProgress}%` : t.saveAll}
                    </span>
                  </div>
                </button>

                <button
                  onClick={() => {
                    triggerVibration(10);
                    if (cart.length > 0) setIsCartOpen(true);
                    else {
                      window.history.pushState({ selection: true }, "");
                      setIsSelectionMode(true);
                      setSelectionIntent('print');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className="flex flex-col items-center justify-center gap-2.5 py-5 md:py-6 bg-white/[0.03] border border-white/10 hover:bg-white/[0.06] hover:border-white/20 text-gray-300 hover:text-white backdrop-blur-md rounded-[1.25rem] transition-all duration-300 active:scale-[0.97] relative group"
                >
                  {cart.length > 0 && (
                    <span className="absolute top-4 right-4 w-2 h-2 bg-lux-gold rounded-full shadow-[0_0_8px_rgba(212,175,55,1)] animate-pulse" />
                  )}
                  <svg className="w-5 h-5 opacity-60 group-hover:opacity-100 group-hover:-translate-y-0.5 transition-all" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                  </svg>
                  <span className="font-montserrat font-bold uppercase tracking-widest text-[9px] md:text-[10px]">
                    {t.orderPrints}
                  </span>
                </button>
              </div>

              {/* === 3. AI FACE SCAN (Премиальная кнопка «Гости» со счетчиком) === */}
              {isVip && guestClusters && Object.keys(guestClusters).length > 0 && (
                <button
                  onClick={() => {
                    triggerVibration(15);
                    if (showGuests) setIsGuestsExpanded(false);
                    setShowGuests(!showGuests);
                  }}
                  className={`w-full flex items-center justify-center gap-3 py-4 mt-1 rounded-xl font-bold uppercase tracking-widest text-[10px] md:text-[11px] transition-all duration-300 border group ${
                    showGuests
                      ? 'bg-lux-gold/15 text-lux-gold border-lux-gold/50 shadow-[0_0_20px_rgba(212,175,55,0.15)]'
                      : 'bg-[#0c0c0c] text-gray-300 border-lux-gold/20 hover:bg-lux-gold/10 hover:text-lux-gold hover:border-lux-gold/45'
                  }`}
                >
                  <svg className="w-4 h-4 text-lux-gold/80 group-hover:text-lux-gold transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
                  </svg>
                  <span>{t.guests}</span>
                  <span className="px-2 py-0.5 rounded-full bg-lux-gold/15 border border-lux-gold/30 text-lux-gold font-mono text-[9px] leading-none">
                    {Object.keys(guestClusters).length}
                  </span>
                </button>
              )}
            </motion.div>
          )}

          {/* === ПРЕМИАЛЬНАЯ ВИТРИНА ГОСТЕЙ (Крупная карусель + 1-клик сетка для телефона) === */}
          <AnimatePresence>
            {showGuests && guestClusters && (() => {
              const visibleGuests = Object.entries(guestClusters).filter(([id]) => {
                if (selectedGuestIds.length === 0) return true;
                if (selectedGuestIds.includes(id)) return true;
                return filteredPhotos.some(p => p.cluster_ids?.includes(id));
              });

              const handleSelectGuest = (id: string) => {
                if (selectedGuestIds.length === 0) {
                  triggerVibration(30);
                  setSelectedGuestId(id);
                } else {
                  toggleGuestInFilter(id);
                }
                setShowGuests(false);
                setIsGuestsExpanded(false);
              };

              return (
                <motion.div
                  initial={{ height: 0, opacity: 0, y: -8 }}
                  animate={{ height: 'auto', opacity: 1, y: 0 }}
                  exit={{ height: 0, opacity: 0, y: -8 }}
                  transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full max-w-3xl overflow-hidden relative group mb-4 rounded-2xl bg-[#0a0a0a]/95 backdrop-blur-xl border border-lux-gold/25 shadow-[0_12px_40px_rgba(0,0,0,0.75)]"
                >
                  {/* Верхняя шапка панели гостей: счетчик + кнопка «Все гости / Сетка» */}
                  <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-lux-gold shadow-[0_0_8px_#D4AF37]" />
                      <span className="text-[10px] md:text-xs font-cinzel uppercase tracking-[0.2em] text-lux-gold">
                        {selectedGuestIds.length > 0 ? t.togetherWith : t.guests}
                      </span>
                      <span className="text-[10px] font-mono text-gray-500">• {visibleGuests.length}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {visibleGuests.length > 4 && (
                        <button
                          type="button"
                          onClick={() => { triggerVibration(10); setIsGuestsExpanded(!isGuestsExpanded); }}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[9px] md:text-[10px] font-bold uppercase tracking-widest border transition-all active:scale-95 ${
                            isGuestsExpanded
                              ? 'bg-lux-gold text-black border-lux-gold'
                              : 'bg-white/5 text-gray-300 border-white/10 hover:border-lux-gold/40 hover:text-lux-gold'
                          }`}
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            {isGuestsExpanded ? (
                              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 9h16.5m-16.5 6.75h16.5" />
                            ) : (
                              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
                            )}
                          </svg>
                          <span>
                            {isGuestsExpanded
                              ? (language === 'ru' ? 'Лента' : language === 'fr' ? 'Réduire' : 'Strip')
                              : (language === 'ru' ? 'Все гости' : language === 'fr' ? 'Tout voir' : 'View all')}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => { triggerVibration(10); setShowGuests(false); setIsGuestsExpanded(false); }}
                        className="w-7 h-7 rounded-full bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white flex items-center justify-center transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* РЕЖИМ 1: РАЗВЕРНУТАЯ СЕТКА (Идеально для быстрого поиска пальцем на телефоне) */}
                  {isGuestsExpanded ? (
                    <div
                      onPointerDownCapture={(e) => e.stopPropagation()}
                      className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-y-5 gap-x-2 p-4 max-h-[58dvh] overflow-y-auto overscroll-contain touch-pan-y [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:bg-lux-gold/30 [&::-webkit-scrollbar-thumb]:rounded-full"
                    >
                      {visibleGuests.map(([id, cluster]) => (
                        <div key={id} className="flex justify-center">
                          <FaceBubble
                            clusterId={id}
                            cluster={cluster}
                            photos={photos}
                            size="lg"
                            showCount={true}
                            isSelected={selectedGuestIds.includes(id)}
                            onClick={() => handleSelectGuest(id)}
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    /* РЕЖИМ 2: КРУПНАЯ ПРЕМИАЛЬНАЯ КАРУСЕЛЬ С ЗАТУХАНИЕМ ПО КРАЯМ */
                    <div className="relative">
                      {/* Левое и правое плавное затухание краев */}
                      <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-6 bg-gradient-to-r from-[#0a0a0a] to-transparent z-10" />
                      <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[#0a0a0a] to-transparent z-10" />

                      {/* Левая стрелка (ПК) */}
                      <button
                        type="button"
                        onClick={() => document.getElementById('main-guest-carousel')?.scrollBy({ left: -340, behavior: 'smooth' })}
                        className="hidden md:flex absolute left-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 items-center justify-center bg-black/80 backdrop-blur-md border border-lux-gold/30 rounded-full text-lux-gold hover:bg-lux-gold hover:text-black transition-all opacity-0 group-hover:opacity-100 shadow-lg"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                        </svg>
                      </button>

                      <div
                        id="main-guest-carousel"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          const el = e.currentTarget;
                          el.dataset.isDragging = 'true';
                          el.dataset.dragged = 'false';
                          el.dataset.startX = e.pageX.toString();
                          el.dataset.scrollLeft = el.scrollLeft.toString();
                        }}
                        onPointerMove={(e) => {
                          const el = e.currentTarget;
                          if (el.dataset.isDragging !== 'true') return;
                          e.preventDefault();
                          const startX = parseFloat(el.dataset.startX || '0');
                          const scrollLeft = parseFloat(el.dataset.scrollLeft || '0');
                          const walk = (e.pageX - startX) * 1.5;
                          el.scrollLeft = scrollLeft - walk;
                          if (Math.abs(walk) > 10) el.dataset.dragged = 'true';
                        }}
                        onPointerUp={(e) => { e.currentTarget.dataset.isDragging = 'false'; }}
                        onPointerLeave={(e) => { e.currentTarget.dataset.isDragging = 'false'; }}
                        onClickCapture={(e) => {
                          if (e.currentTarget.dataset.dragged === 'true') {
                            e.stopPropagation();
                            e.preventDefault();
                            e.currentTarget.dataset.dragged = 'false';
                          }
                        }}
                        onWheel={(e) => {
                          if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
                          if (e.deltaY !== 0) e.currentTarget.scrollBy({ left: e.deltaY > 0 ? 280 : -280, behavior: 'smooth' });
                        }}
                        style={{ WebkitOverflowScrolling: 'touch' }}
                        className="flex gap-4 md:gap-5 overflow-x-auto py-5 px-5 items-center justify-start touch-pan-x overscroll-contain will-change-scroll cursor-grab active:cursor-grabbing [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
                      >
                        {visibleGuests.map(([id, cluster]) => (
                          <div key={id} className="shrink-0 pointer-events-auto">
                            <FaceBubble
                              clusterId={id}
                              cluster={cluster}
                              photos={photos}
                              size="lg"
                              showCount={true}
                              isSelected={selectedGuestIds.includes(id)}
                              onClick={() => handleSelectGuest(id)}
                            />
                          </div>
                        ))}
                      </div>

                      {/* Правая стрелка (ПК) */}
                      <button
                        type="button"
                        onClick={() => document.getElementById('main-guest-carousel')?.scrollBy({ left: 340, behavior: 'smooth' })}
                        className="hidden md:flex absolute right-2 top-1/2 -translate-y-1/2 z-20 w-9 h-9 items-center justify-center bg-black/80 backdrop-blur-md border border-lux-gold/30 rounded-full text-lux-gold hover:bg-lux-gold hover:text-black transition-all opacity-0 group-hover:opacity-100 shadow-lg"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                        </svg>
                      </button>
                    </div>
                  )}
                </motion.div>
              );
            })()}
          </AnimatePresence>

          {/* === ПАНЕЛЬ АКТИВНОГО ФИЛЬТРА (Показывается когда выбран 1 или несколько гостей) === */}
          <AnimatePresence>
            {selectedGuestIds.length > 0 && guestClusters && (
              <motion.div
                initial={{ opacity: 0, y: -20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.95 }}
                // --- flick-to-reset physics ---
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.6, bottom: 0.05 }}
                onDragEnd={(e, info) => {
                  if (info.offset.y < -60) { // Свайп вверх — сброс фильтра
                    triggerVibration(10);
                    setShowGuests(false);
                    if (window.history.state && window.history.state.guestFilter) {
                      window.history.back();
                    } else {
                      setSelectedGuestId(null);
                    }
                  }
                }}
                className="w-full max-w-sm bg-[#111] border border-lux-gold/30 rounded-xl p-5 flex flex-col items-center gap-5 shadow-lg relative overflow-hidden touch-none"
              >
                {/* Подсказка свайпа вверх */}
                <div className="absolute top-1.5 left-1/2 -translate-x-1/2 w-8 h-1 bg-white/5 rounded-full" />
                
                {/* Шапка с аватарками («Мы вместе») и счетчиком */}
                <div className="flex items-center justify-between gap-4 w-full">
                  <div className="flex items-center -space-x-3">
                    {selectedGuestIds.map((gid) => (
                      guestClusters[gid] ? (
                        <div key={gid} className="relative z-10 transition-transform hover:z-20">
                          <FaceBubble 
                            clusterId={gid} 
                            cluster={guestClusters[gid]} 
                            photos={photos} 
                            isSelected={true} 
                            onClick={() => {
                              // Если выбрано несколько человек — тап по аватарке убирает этого человека из пары
                              if (selectedGuestIds.length > 1) toggleGuestInFilter(gid);
                            }} 
                          />
                        </div>
                      ) : null
                    ))}

                    {/* Кнопка «+» (Добавить человека в фильтр «Мы вместе»), если в текущих фото есть другие гости */}
                    {isVip && Object.keys(guestClusters).some(id => !selectedGuestIds.includes(id) && filteredPhotos.some(p => p.cluster_ids?.includes(id))) && (
                      <button
                        onClick={() => { triggerVibration(15); setShowGuests(!showGuests); }}
                        title={t.togetherWith}
                        className={`relative z-20 w-10 h-10 md:w-12 md:h-12 rounded-full border flex items-center justify-center transition-all ml-1 shadow-lg active:scale-90 ${
                          showGuests 
                            ? 'bg-lux-gold text-black border-lux-gold shadow-gold-glow' 
                            : 'bg-[#1a1a1a] text-lux-gold border-lux-gold/40 hover:border-lux-gold hover:bg-lux-gold/10'
                        }`}
                      >
                        <svg className={`w-5 h-5 transition-transform duration-300 ${showGuests ? 'rotate-45' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                        </svg>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col text-right">
                    <span className="text-lux-gold font-cinzel text-2xl font-bold leading-none">{filteredPhotos.length}</span>
                    <span className="text-white/60 text-[10px] md:text-xs uppercase tracking-widest mt-1">
                      {selectedGuestIds.length > 1 ? t.togetherWith : t.foundForGuest}
                    </span>
                  </div>
                </div>

                {/* === БЛОК КНОПОК (ПРЕМИАЛЬНАЯ КОМПОНОВКА) === */}
                <div className="flex flex-col w-full gap-2">
                  
                  {/* Главная кнопка: Скачать архив */}
                  <button
                    onClick={() => handleSaveAll(filteredPhotos)}
                    disabled={isSaving}
                    className={`w-full py-3.5 font-bold uppercase tracking-widest text-[10px] md:text-xs rounded-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all relative overflow-hidden ${
                      isSaving ? 'bg-[#0a0a0a] text-lux-gold border border-lux-gold/30' : 'bg-lux-gold text-black shadow-gold-glow'
                    }`}
                  >
                    {/* Ползунок прогресса для архивации */}
                    {isSaving && (
                      <div className="absolute left-0 top-0 bottom-0 bg-lux-gold/20 transition-all duration-300 ease-out" style={{ width: `${saveProgress}%` }} />
                    )}

                    <div className="relative z-10 flex items-center gap-2">
                      {isSaving ? (
                        <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                        </svg>
                      )}
                      <span>
                        {isSaving 
                          ? `${language === 'ru' ? 'АРХИВАЦИЯ' : language === 'fr' ? 'ARCHIVAGE' : 'ARCHIVING'} ${saveProgress}%` 
                          : t.downloadGuest}
                      </span>
                    </div>
                  </button>

                  {/* Вторичные действия: Поделиться подборкой + Сбросить фильтр */}
                  <div className="flex w-full gap-2">
                    <button
                      onClick={handleShareGuest}
                      className="flex-[2] py-3 bg-[#1a1a1a] hover:bg-[#222] border border-lux-gold/30 text-lux-gold uppercase text-[9px] md:text-[10px] font-bold tracking-widest rounded-sm transition-all flex items-center justify-center gap-2 active:scale-[0.98]"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                      </svg>
                      {t.shareGuest}
                    </button>
                    
                    <button
                      onClick={() => {
                        triggerVibration(10);
                        // Сбрасываем URL параметр при закрытии (чтобы ссылка снова стала чистой)
                        if (typeof window !== 'undefined') window.history.replaceState({}, '', window.location.pathname);
                        
                        // Умный откат: если есть история фильтра, жмем назад (popstate сам обнулит стейт)
                        if (window.history.state && window.history.state.guestFilter) {
                          window.history.back();
                        } else {
                          setSelectedGuestId(null);
                        }
                      }}
                      className="flex-[1] py-3 text-white/50 hover:text-white uppercase text-[9px] md:text-[10px] font-bold tracking-widest border border-white/10 rounded-sm hover:bg-white/5 transition-all active:scale-[0.98]"
                    >
                      {t.resetFilter}
                    </button>
                  </div>

                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <motion.div 
          layout // <-- Добавлено для плавной анимации фильтрации сетки
          initial="hidden"
          animate="visible"
          variants={containerVariants}
          className="flex flex-wrap justify-center gap-2 md:gap-4 pt-4 pb-20 after:content-[''] after:flex-grow-[999]"
        >
          {/* Оборачиваем элементы сетки в AnimatePresence для плавного исчезновения */}
          <AnimatePresence>
            {filteredPhotos.map((photo, index) => (
              <PhotoRowItem 
                key={photo.filename} 
                photo={photo} 
                index={index} 
                onOpen={() => openLightbox(index)} 
                isSelectionMode={isSelectionMode}
                isSelected={selectedPhotos.has(photo.filename)}
                onToggleSelect={togglePhotoSelection}
                onLongPress={handleLongPress}
              />
            ))}
          </AnimatePresence>
          {/* === ПЛАВАЮЩАЯ ПАНЕЛЬ МУЛЬТИВЫБОРА (iOS Style) === */}
        <AnimatePresence>
          {/* Панель прячется, если открыт Lightbox, Студия Коллажей или Превью */}
          {isSelectionMode && selectedIndex === null && !showCollageCreator && !generatedCollageUrl && (
            <motion.div
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              // --- APPLE GENIUS PHYSICS ---
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0.05, bottom: 0.6 }}
              onDragEnd={(e, info) => {
                if (info.offset.y > 60) {
                  triggerVibration(10);
                  closeSelectionSafe();
                }
              }}
              // ОПТИМИЗАЦИЯ: flex-col для Phone (друг под другом), flex-row для PC. Расширен max-w для дыхания.
              className="fixed bottom-6 left-4 right-4 md:left-1/2 md:-translate-x-1/2 md:max-w-[600px] w-full z-[110] bg-[#111]/95 backdrop-blur-xl border border-lux-gold/30 rounded-2xl p-4 md:px-6 pt-6 md:pt-4 shadow-[0_10px_40px_rgba(0,0,0,0.6)] flex flex-col md:flex-row items-center justify-between gap-4 md:gap-6 touch-none"
            >
              {/* Элегантная ручка для свайпа (Drag Pill) - только на мобильных */}
              <div className="md:hidden absolute top-2.5 left-1/2 -translate-x-1/2 w-8 h-1 bg-white/10 rounded-full" />

              {/* ОПТИМИЗАЦИЯ: На мобилках текст и кнопка на одной линии, на ПК — друг под другом */}
              <div className="flex justify-between items-center w-full md:w-auto md:flex-col md:items-start md:gap-1">
                <div className="flex items-center gap-3">
                  <span className="text-white font-bold text-sm md:text-base whitespace-nowrap">{selectedPhotos.size} {t.selected}</span>
                  {/* Крестик отмены для быстрого тапа (Geniux Apple UX) - только на мобильных */}
                  <button 
                    onClick={closeSelectionSafe}
                    className="md:hidden p-1 bg-white/5 rounded-full text-gray-400 hover:text-white transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <button onClick={closeSelectionSafe} className="hidden md:block text-lux-gold text-[10px] uppercase tracking-widest hover:text-white transition-colors">
                  {t.cancel}
                </button>
              </div>
              
              {/* ОПТИМИЗАЦИЯ: Блок кнопок растягивается на 100% на мобилках, на ПК поджимается */}
              <div className="flex gap-2 w-full md:w-auto justify-end">
                
                {/* Кнопки Скачать и Поделиться видны ТОЛЬКО если гость зашел НЕ через меню печати */}
                {selectionIntent === 'general' && (
                  <>
                    <button 
                      onClick={() => {
                        const targets = photos.filter(p => selectedPhotos.has(p.filename));
                        handleSaveAll(targets);
                      }}
                      disabled={selectedPhotos.size === 0 || isSaving}
                      className="flex-1 md:flex-none bg-[#1a1a1a] border border-white/10 text-white px-5 py-3 md:py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider disabled:opacity-50 active:scale-95 transition-all flex items-center justify-center hover:bg-white/10"
                    >
                      {isSaving ? (
                        <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                      ) : (
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                        </svg>
                      )}
                    </button>

                    <button 
                      disabled={selectedPhotos.size === 0}
                      onClick={async () => {
                        triggerVibration(50);
                        const fileNames = Array.from(selectedPhotos).join(',');
                        const shareLink = `${window.location.origin}/weddings/${slug}?p=${fileNames}`;
                        if (navigator.share) {
                          try { await navigator.share({ title: 'KURGINIAN Premium', url: shareLink }); } catch (err) {}
                        } else {
                          navigator.clipboard.writeText(shareLink);
                          setShowToast(true); setTimeout(() => setShowToast(false), 2000);
                        }
                      }}
                      className="flex-1 md:flex-none bg-[#1a1a1a] border border-white/10 text-white px-5 py-3 md:py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider disabled:opacity-50 active:scale-95 transition-all flex items-center justify-center hover:bg-white/10"
                    >
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                      </svg>
                    </button>
                  </>
                )}

                {/* Кнопка "Заказать Печать" (В режиме 'print' она растягивается на 100%) */}
                <button 
                  disabled={selectedPhotos.size === 0}
                  onClick={() => {
                    triggerVibration([20, 40]);
                    
                    let targetSize = preferredSize;
                    if (!targetSize) {
                      targetSize = '10x15';
                      setPreferredSize('10x15');
                      localStorage.setItem('kurginian_pref_size', '10x15');
                    }

                    const itemsToAdd = Array.from(selectedPhotos).map(filename => {
                      const photo = photos.find(p => p.filename === filename);
                      return { id: `${filename}_${targetSize}`, filename, thumb_url: photo?.urls.thumb || '', size: targetSize as PrintSize, quantity: 1, price: PRINT_PRICES[targetSize as PrintSize] };
                    });
                    addToCart(slug, itemsToAdd);
                    
                    // Бесшовный переход в истории: заменяем state мультивыбора на state корзины
                    window.history.replaceState({ cart: true }, "");
                    setIsSelectionMode(false);
                    setSelectedPhotos(new Set());
                    setIsCartOpen(true);
                  }}
                  className={`${selectionIntent === 'print' ? 'flex-1 md:w-auto md:px-8' : 'flex-[2] md:flex-none md:w-[160px]'} bg-lux-gold text-black py-3 md:py-2.5 px-4 rounded-xl font-bold text-xs uppercase tracking-wider disabled:opacity-50 active:scale-[0.98] transition-all shadow-gold-glow flex items-center justify-center gap-2`}
                >
                  <svg className="w-4 h-4 text-black shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                  </svg>
                  <span className="truncate">{t.orderPrints}</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* === ШТОРКА ДЕЙСТВИЙ ИЗ 3D-TOUCH (Long Press) === */}
        <AnimatePresence>
          {longPressedIndex !== null && (
            <>
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                onClick={closeLongPressSafe}
                className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[140] touch-none"
              />
              <motion.div
                initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
                transition={{ type: "spring", stiffness: 300, damping: 25 }}
                drag="y"
                dragConstraints={{ top: 0, bottom: 500 }}
                dragElastic={0.2}
                onDragEnd={(e, info) => {
                  if (info.offset.y > 50) {
                    closeLongPressSafe();
                  }
                }}
                className="fixed bottom-0 left-0 right-0 z-[150] flex flex-col items-center touch-none will-change-transform"
              >
                <div className="w-full max-w-md bg-[#0a0a0a] border-t border-white/10 rounded-t-3xl p-6 pb-10 shadow-2xl relative">
                  <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mb-6" />
                  
                  <h3 className="text-center font-cinzel text-lux-gold mb-6 uppercase tracking-widest text-sm">{t.actions}</h3>
                  
                  <div className="flex flex-col gap-2">
                    <button 
                      onClick={() => {
                        handleDownload(filteredPhotos[longPressedIndex].filename, filteredPhotos[longPressedIndex].urls.web);
                        closeLongPressSafe();
                      }}
                      className="w-full bg-[#111] border border-white/5 py-4 rounded-xl text-white text-xs uppercase tracking-widest hover:bg-white/10 transition-colors flex items-center justify-center gap-3"
                    >
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                      </svg>
                      {t.download}
                    </button>
                    <button 
                      onClick={() => {
                        handleShare(filteredPhotos[longPressedIndex].filename);
                        closeLongPressSafe();
                      }}
                      className="w-full bg-[#111] border border-white/5 py-4 rounded-xl text-white text-xs uppercase tracking-widest hover:bg-white/10 transition-colors flex items-center justify-center gap-3"
                    >
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                      </svg>
                      {t.share}
                    </button>
                    <button 
                      onClick={() => {
                        triggerVibration(20);
                        // ИСПОЛЬЗУЕМ REPLACE ВМЕСТО PUSH: меняем стейт шторки на стейт выбора, 
                        // чтобы не делать двойной бэк при отмене
                        window.history.replaceState({ selection: true }, "");
                        setSelectionIntent('general'); // Гость зашел через долгое нажатие
                        setIsSelectionMode(true);
                        togglePhotoSelection(filteredPhotos[longPressedIndex].filename);
                        setLongPressedIndex(null);
                      }}
                      className="w-full bg-lux-gold/10 border border-lux-gold/30 py-4 rounded-xl text-lux-gold font-bold text-xs uppercase tracking-widest mt-2 hover:bg-lux-gold hover:text-black transition-colors flex items-center justify-center gap-3"
                    >
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                         <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {t.select}
                    </button>
                  </div>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
        </motion.div>

        {/* === ШТОРКА КОРЗИНЫ ЗАКАЗА ПЕЧАТИ (Premium Bottom Sheet) === */}
        <AnimatePresence>
          {isCartOpen && (
            <>
            {/* Фон больше не блокирует внутренние touch-события */}
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={closeCartSafe}
              className="fixed inset-0 bg-black/80 backdrop-blur-md z-[160]"
            />
            
            {/* Добавлена физика свайпа вниз (drag) */}
            <motion.div
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              drag="y"
              dragConstraints={{ top: 0, bottom: 800 }}
              dragElastic={0.1}
              onDragEnd={(e, info) => {
                if (info.offset.y > 100) {
                  triggerVibration(10);
                  closeCartSafe();
                }
              }}
              className="fixed bottom-0 left-0 right-0 z-[170] flex flex-col items-center h-[85vh] md:h-[80vh]"
            >
              {/* Строгий h-full для контейнера, чтобы Footer всегда был видим */}
              <div className="w-full max-w-2xl bg-[#0a0a0a] border-t border-lux-gold/30 rounded-t-[2rem] p-6 pb-6 shadow-[0_-10px_50px_rgba(212,175,55,0.15)] flex flex-col h-full overflow-hidden">
                
                {/* Элегантный индикатор свайпа (Drag Pill) */}
                <div className="w-12 h-1 bg-white/20 rounded-full mx-auto mb-6 shrink-0" />

                <div className="flex justify-between items-center mb-6 shrink-0">
                  <h3 className="font-cinzel text-xl text-lux-gold tracking-widest uppercase">{t.cartTitle}</h3>
                  <button onClick={closeCartSafe} className="text-gray-500 hover:text-white transition-colors p-1">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                {/* Прогресс-бар бесплатной доставки */}
                <div className="mb-6 bg-[#111] border border-white/5 p-4 rounded-2xl relative overflow-hidden shrink-0">
                  <div className="flex justify-between text-[10px] uppercase tracking-widest font-bold mb-3 relative z-10">
                    <span className="text-gray-400">{amountToFreeShipping > 0 ? t.addMoreForFree.replace('{amount}', amountToFreeShipping.toFixed(2)) : '✨ ' + t.freeShipping}</span>
                    <span className="text-lux-gold">{cartTotal.toFixed(2)}€ / 80€</span>
                  </div>
                  <div className="w-full h-1.5 bg-black rounded-full overflow-hidden relative z-10">
                    <motion.div 
                      initial={{ width: 0 }} animate={{ width: `${progressPercent}%` }} transition={{ duration: 0.8, ease: "easeOut" }}
                      className={`h-full ${progressPercent >= 100 ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]' : 'bg-lux-gold'}`}
                    />
                  </div>
                </div>

                {/* Список товаров: Добавлен min-h-0 для фиксации Flexbox и onPointerDownCapture для скролла */}
                <div 
                  onPointerDownCapture={(e) => e.stopPropagation()} 
                  className="flex-1 overflow-y-auto no-scrollbar flex flex-col gap-4 mb-6 min-h-0 overscroll-contain touch-pan-y"
                >
                  {cart.length === 0 ? (
                    <p className="text-center text-gray-500 uppercase tracking-widest text-xs mt-10">{t.emptyCart}</p>
                  ) : (
                    cart.map((item) => (
                      <div key={item.id} className="flex gap-4 items-center bg-[#111] p-3 rounded-2xl border border-white/5">
                        <img 
                          src={item.thumb_url} 
                          alt="print" 
                          draggable={false}
                          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
                          className="w-16 h-20 object-cover rounded-lg pointer-events-none select-none" 
                        />
                        <div className="flex-1 flex flex-col gap-2">
                          
                          <div className="flex justify-between items-center mb-1">
                            {/* PREMIUM SEGMENTED PICKER */}
                            <div className="flex bg-black p-0.5 rounded-lg border border-white/10">
                              {(['10x15', '15x20', 'A4', 'A3'] as PrintSize[]).map((sizeOption) => (
                                <button
                                  key={sizeOption}
                                  onClick={() => {
                                    if (item.size !== sizeOption) {
                                      triggerVibration(10);
                                      updateCartItem(slug, item.id, item.quantity, sizeOption);
                                    }
                                  }}
                                  className={`px-2.5 py-1 text-[10px] rounded-md font-bold transition-all ${
                                    item.size === sizeOption 
                                      ? 'bg-[#222] text-lux-gold shadow-sm' 
                                      : 'text-gray-500 hover:text-white'
                                  }`}
                                >
                                  {sizeOption}
                                </button>
                              ))}
                            </div>
                            <button onClick={() => removeFromCart(slug, item.id)} className="text-gray-600 hover:text-red-500 text-xs uppercase p-1">✕</button>
                          </div>

                          <div className="flex justify-between items-center mt-1">
                            {/* Счетчик количества (Apple-style pill) */}
                            <div className="flex items-center bg-black rounded-full border border-white/10 px-1">
                              <button onClick={() => updateCartItem(slug, item.id, item.quantity - 1)} className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-white transition-colors">-</button>
                              <span className="w-6 text-center text-xs font-bold">{item.quantity}</span>
                              <button onClick={() => updateCartItem(slug, item.id, item.quantity + 1)} className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-white transition-colors">+</button>
                            </div>
                            <span className="text-lux-gold font-mono font-bold">{(item.price * item.quantity).toFixed(2)}€</span>
                          </div>

                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Footer с оплатой */}
                <div className="border-t border-white/10 pt-6">
                  <div className="flex justify-between items-end mb-4 px-2">
                    <span className="text-gray-400 text-xs uppercase tracking-widest">{t.total}</span>
                    <span className="text-2xl font-cinzel text-white">{cartTotal.toFixed(2)} €</span>
                  </div>
                  <button 
                    disabled={cart.length === 0 || isSaving}
                    onClick={async () => {
                      triggerVibration([50, 50]);
                      setIsSaving(true); // Используем стейт isSaving для спиннера на кнопке
                      
                      try {
                        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';
                        const response = await fetch(`${apiUrl}/api/weddings/${slug}/create-print-session`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            items: cart,
                            language: language
                          })
                        });

                        if (!response.ok) throw new Error("Payment session failed");
                        const data = await response.json();
                        
                        if (data.url) {
                          // Бесшовный редирект на нативную форму Apple Pay / Stripe
                          window.location.href = data.url; 
                        }
                      } catch (err) {
                        console.error(err);
                        alert(language === 'ru' ? 'Ошибка соединения с сервером оплаты' : 'Payment gateway connection error');
                        setIsSaving(false);
                      }
                    }}
                    className="w-full py-4 bg-lux-gold text-black font-bold uppercase tracking-widest rounded-xl hover:bg-white transition-all disabled:opacity-50 disabled:active:scale-100 active:scale-95 shadow-gold-glow flex items-center justify-center gap-2"
                  >
                    {isSaving ? (
                      <div className="w-5 h-5 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                    ) : (
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                      </svg>
                    )}
                    {isSaving ? (language === 'ru' ? 'ПОДГОТОВКА...' : 'PROCESSING...') : t.checkout}
                  </button>
                </div>

              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* === ПРЕМИАЛЬНОЕ НАДПИСЬ ОБ ОКОНЧАНИИ ДОСТУПА (Только для гостей) === */}
        {!isVip && expiresAt && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center pb-12 px-4"
          >
            <p className="font-cinzel text-xs md:text-sm text-lux-gold/60 uppercase tracking-[0.2em]">
              {t.expiresText} <span className="text-lux-gold font-bold">{new Date(expiresAt).toLocaleDateString(language === 'ru' ? 'ru-RU' : language === 'fr' ? 'fr-FR' : 'en-US')}</span>
            </p>
            <div className="w-12 h-[1px] bg-lux-gold/30 mx-auto mt-4" />
          </motion.div>
        )}
      </Suspense>

      {/* ПРЕМИАЛЬНЫЙ LIGHTBOX (Всплывающее окно) */}
      <AnimatePresence>
        {selectedIndex !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-xl flex flex-col items-center justify-center select-none touch-none overflow-hidden"
          >
            {/* Кнопка закрытия (Справа) */}
            <div className="absolute top-4 right-4 md:top-6 md:right-6 z-[120] flex flex-col items-center gap-2">
              <button 
                onClick={closeLightbox}
                className="p-4 flex items-center justify-center text-white/70 hover:text-lux-gold transition-colors"
              >
                <svg className="w-8 h-8 md:w-10 md:h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>

              {/* МИНИ-КОРЗИНА ПОД КРЕСТИКОМ (Только в лайтбоксе) */}
              <AnimatePresence>
                {cart.length > 0 && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    onClick={() => setIsCartOpen(true)}
                    className="flex flex-col items-center gap-1.5 bg-[#111]/60 backdrop-blur-md border border-lux-gold/30 p-3 rounded-2xl shadow-lg active:scale-95 transition-all text-lux-gold hover:text-white"
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                    </svg>
                    <span className="font-bold text-[10px] leading-none">{cart.reduce((sum, item) => sum + item.quantity, 0)}</span>
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            {/* === ПРЕМИУМ-БРЕНДИНГ (Слева сверху) === */}
            <motion.a
              href="https://kurginian.pro"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => triggerVibration(10)}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: isLightboxZoomed ? 0 : 1, y: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className={`absolute top-8 left-6 md:top-10 md:left-10 z-[105] font-cinzel text-lux-gold/40 hover:text-lux-gold tracking-[0.4em] text-[10px] md:text-xs uppercase transition-colors duration-500 drop-shadow-lg whitespace-nowrap ${isLightboxZoomed ? 'pointer-events-none' : ''}`}
            >
              Kurginian Premium
            </motion.a>

            {/* Основное фото с движком Apple Photos 120 FPS (Touch + Trackpad + Mouse) */}
            <div className="relative w-full h-full flex items-center justify-center overflow-hidden touch-none">
              <LightboxZoomCanvas
                key={`${selectedIndex}-${filteredPhotos[selectedIndex].filename}`}
                photo={filteredPhotos[selectedIndex]}
                canNavigate={filteredPhotos.length > 1}
                onNext={goToNext}
                onPrev={goToPrev}
                onClose={closeLightbox}
                onZoomChange={setIsLightboxZoomed}
                resetTrigger={zoomResetTick}
                triggerVibration={triggerVibration}
              />

              {/* 🔥 ТИХАЯ ПРЕДЗАГРУЗКА СОСЕДНИХ ФОТО 🔥 */}
              <div className="hidden">
                <Image 
                  src={filteredPhotos[(selectedIndex + 1) % filteredPhotos.length].urls.web} 
                  alt="preload next" 
                  width={1} height={1} priority 
                />
                <Image 
                  src={filteredPhotos[(selectedIndex - 1 + filteredPhotos.length) % filteredPhotos.length].urls.web} 
                  alt="preload prev" 
                  width={1} height={1} priority 
                />
              </div>

              {/* Стрелки по бокам (Только для ПК, скрываются при зуме) */}
              <button onClick={(e) => { e.stopPropagation(); goToPrev(); }} className={`hidden md:block absolute left-8 p-4 text-white/30 hover:text-lux-gold transition-all select-none z-[105] ${isLightboxZoomed ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
                <svg className="w-12 h-12" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                </svg>
              </button>
              <button onClick={(e) => { e.stopPropagation(); goToNext(); }} className={`hidden md:block absolute right-8 p-4 text-white/30 hover:text-lux-gold transition-all select-none z-[105] ${isLightboxZoomed ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
                <svg className="w-12 h-12" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              </button>
            </div>

            {/* Кнопка быстрого сброса зума (появляется только при увеличении) */}
            <div className="absolute bottom-6 inset-x-0 flex justify-center pointer-events-none z-[120]">
              <AnimatePresence>
                {isLightboxZoomed && (
                  <motion.button
                    initial={{ opacity: 0, y: 12, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 12, scale: 0.9 }}
                    transition={{ duration: 0.18 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerVibration(12);
                      setZoomResetTick((t) => t + 1);
                    }}
                    className="pointer-events-auto flex items-center gap-2 px-4 py-2 rounded-full bg-black/75 backdrop-blur-xl border border-lux-gold/35 text-lux-gold hover:bg-lux-gold hover:text-black transition-colors shadow-[0_8px_30px_rgba(0,0,0,0.65)] active:scale-95"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM13.5 10.5h-6" />
                    </svg>
                    <span className="font-mono text-xs font-bold tracking-wider">1×</span>
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            {/* НИЖНЯЯ ПАНЕЛЬ ДЕЙСТВИЙ (плавно скрывается при зуме, как в Apple Photos) */}
            <div className={`absolute bottom-6 left-0 right-0 flex flex-col items-center gap-4 px-6 z-[110] transition-opacity duration-200 ${isLightboxZoomed ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
              
              {/* === ЛОКАТОР ГОСТЕЙ В ФОТОГРАФИИ (Smart In-Photo Search) === */}
              {isVip && guestClusters && filteredPhotos[selectedIndex].cluster_ids && filteredPhotos[selectedIndex].cluster_ids.length > 0 && (
                <div className="flex flex-col items-center mb-2 w-full z-[115]">
                  <AnimatePresence>
                    {showLightboxGuests && (
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        className="relative w-full max-w-2xl group mb-4"
                      >
                        {/* Левая стрелка */}
                        <button 
                          onClick={() => document.getElementById('lightbox-guest-carousel')?.scrollBy({ left: -300, behavior: 'smooth' })}
                          className="hidden md:flex absolute left-1 top-1/2 -translate-y-1/2 z-20 w-6 h-6 items-center justify-center bg-black/80 backdrop-blur-md border border-white/20 rounded-full text-white hover:text-lux-gold hover:border-lux-gold/50 transition-all opacity-0 group-hover:opacity-100 shadow-lg pointer-events-auto"
                        >
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                          </svg>
                        </button>

                        <div
                          id="lightbox-guest-carousel"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            const el = e.currentTarget;
                            el.dataset.isDragging = 'true';
                            el.dataset.dragged = 'false';
                            el.dataset.startX = e.pageX.toString();
                            el.dataset.scrollLeft = el.scrollLeft.toString();
                          }}
                          onPointerMove={(e) => {
                            const el = e.currentTarget;
                            if (el.dataset.isDragging !== 'true') return;
                            e.preventDefault();
                            const startX = parseFloat(el.dataset.startX || '0');
                            const scrollLeft = parseFloat(el.dataset.scrollLeft || '0');
                            const walk = (e.pageX - startX) * 1.5; 
                            el.scrollLeft = scrollLeft - walk;
                            if (Math.abs(walk) > 10) el.dataset.dragged = 'true';
                          }}
                          onPointerUp={(e) => { e.currentTarget.dataset.isDragging = 'false'; }}
                          onPointerLeave={(e) => { e.currentTarget.dataset.isDragging = 'false'; }}
                          onClickCapture={(e) => {
                            if (e.currentTarget.dataset.dragged === 'true') {
                              e.stopPropagation(); e.preventDefault();
                              e.currentTarget.dataset.dragged = 'false';
                            }
                          }}
                          onWheel={(e) => {
                            if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
                            if (e.deltaY !== 0) e.currentTarget.scrollBy({ left: e.deltaY > 0 ? 250 : -250, behavior: 'smooth' });
                          }}
                          style={{ WebkitOverflowScrolling: 'touch' }}
                          className="flex gap-3 overflow-x-auto max-w-full p-3 bg-[#050505]/80 backdrop-blur-xl border border-lux-gold/30 rounded-2xl shadow-[0_0_30px_rgba(212,175,55,0.15)] pointer-events-auto touch-pan-x overscroll-contain will-change-scroll cursor-grab active:cursor-grabbing [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
                        >
                          {filteredPhotos[selectedIndex].cluster_ids.map(id => {
                            const cluster = guestClusters[id];
                            if (!cluster) return null;
                            return (
                              <div key={id} className="shrink-0 pointer-events-auto">
                                <FaceBubble
                                  clusterId={id}
                                  cluster={cluster}
                                  photos={photos} 
                                  isSelected={false}
                                  onClick={() => {
                                    triggerVibration([30, 50]);
                                    setShowLightboxGuests(false);
                                    closeLightbox();
                                    setTimeout(() => setSelectedGuestId(id), 300);
                                  }}
                                />
                              </div>
                            );
                          })}
                        </div>

                        {/* Правая стрелка */}
                        <button 
                          onClick={() => document.getElementById('lightbox-guest-carousel')?.scrollBy({ left: 300, behavior: 'smooth' })}
                          className="hidden md:flex absolute right-1 top-1/2 -translate-y-1/2 z-20 w-6 h-6 items-center justify-center bg-black/80 backdrop-blur-md border border-white/20 rounded-full text-white hover:text-lux-gold hover:border-lux-gold/50 transition-all opacity-0 group-hover:opacity-100 shadow-lg pointer-events-auto"
                        >
                          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                          </svg>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <button
                    onClick={() => {
                      triggerVibration(10);
                      setShowLightboxGuests(!showLightboxGuests);
                    }}
                    className={`px-5 py-2.5 rounded-full font-bold text-[10px] md:text-xs uppercase tracking-widest flex items-center gap-2 transition-all active:scale-95 border pointer-events-auto ${
                      showLightboxGuests 
                        ? 'bg-lux-gold text-black border-transparent shadow-gold-glow' 
                        : 'bg-[#111]/80 backdrop-blur-md text-lux-gold border-lux-gold/40 hover:bg-white/10'
                    }`}
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                    </svg>
                    {showLightboxGuests ? t.closeScanner : t.whoIsHere}
                  </button>
                </div>
              )}
              {/* === КОНЕЦ ЛОКАТОРА === */}

              {/* Toast Уведомления */}
              <AnimatePresence>
                {(showToast || showCartToast) && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="bg-lux-gold text-black px-4 py-2.5 rounded-xl font-bold shadow-gold-glow text-[10px] md:text-xs uppercase tracking-wider mb-3 flex items-center gap-2 text-center max-w-[95%] shadow-lg"
                  >
                    <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                    </svg>
                    <span>
                      {showCartToast 
                        ? (customCartMsg || (language === 'ru' ? 'ДОБАВЛЕНО В КОРЗИНУ' : language === 'fr' ? 'AJOUTÉ AU PANIER' : 'ADDED TO CART')) 
                        : t.copied}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Action Bar (Скачать / Поделиться / Печать) */}
              <div className="w-full max-w-md flex gap-2 relative">
                <button
                  onClick={() => handleDownload(filteredPhotos[selectedIndex].filename, filteredPhotos[selectedIndex].urls.web)}
                  className="flex-1 flex items-center justify-center bg-[#111] hover:bg-[#1a1a1a] border border-white/10 text-white px-2 py-3.5 rounded-lg transition-all active:scale-[0.98]"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                  </svg>
                </button>
                
                <button
                  onClick={() => handleShare(filteredPhotos[selectedIndex].filename)}
                  className="flex-1 flex items-center justify-center bg-[#111] hover:bg-[#1a1a1a] border border-white/10 text-white px-2 py-3.5 rounded-lg transition-all active:scale-[0.98]"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                  </svg>
                </button>

                {/* === УМНАЯ КНОПКА ПЕЧАТИ (Логика "+" и смены размера) === */}
                <div className="flex-[3] flex gap-1 relative">
                  <AnimatePresence>
                    {showSizeMenu && (
                      <>
                        {/* Невидимый фон для закрытия меню по клику мимо */}
                        <motion.div
                          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                          onClick={() => setShowSizeMenu(false)}
                          className="fixed inset-0 z-[115]"
                        />
                        {/* Стеклянное выпадающее меню */}
                        <motion.div
                          initial={{ opacity: 0, y: 10, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 10, scale: 0.95 }}
                          className="absolute bottom-[110%] right-0 w-[220px] bg-[#111]/95 backdrop-blur-2xl border border-lux-gold/30 rounded-2xl p-2 shadow-[0_10px_40px_rgba(0,0,0,0.8)] z-[120] flex flex-col gap-1 overflow-hidden"
                        >
                          <div className="text-center pb-2 pt-1 border-b border-white/5 mb-1">
                            <span className="text-[10px] text-gray-400 uppercase tracking-widest">
                              {language === 'ru' ? 'Выберите формат' : language === 'fr' ? 'Choisissez le format' : 'Select Format'}
                            </span>
                          </div>
                          {(Object.keys(PRINT_PRICES) as PrintSize[]).map((size) => (
                            <button
                              key={size}
                              onClick={() => {
                                triggerVibration([20, 40]);
                                setPreferredSize(size);
                                localStorage.setItem('kurginian_pref_size', size);
                                setShowSizeMenu(false);
                                
                                const photo = filteredPhotos[selectedIndex];
                                addToCart(slug, [{ id: `${photo.filename}_${size}`, filename: photo.filename, thumb_url: photo.urls.thumb, size: size, quantity: 1, price: PRINT_PRICES[size] }]);
                                
                                const msg = language === 'ru' 
                                  ? `Размер ${size} выбран. Можно изменить в корзине.` 
                                  : language === 'fr' 
                                  ? `Format ${size} défini. Modifiable dans le panier.` 
                                  : `Size ${size} set. Changeable in cart.`;
                                setCustomCartMsg(msg);
                                setShowCartToast(true);
                                setTimeout(() => { setShowCartToast(false); setCustomCartMsg(null); }, 4000);
                              }}
                              className={`flex items-center justify-between px-4 py-3 rounded-xl transition-colors group ${preferredSize === size ? 'bg-lux-gold/20 text-lux-gold' : 'hover:bg-white/5 text-gray-300'}`}
                            >
                              <span className="font-bold text-sm">{size}</span>
                              <span className="font-mono text-xs opacity-70 group-hover:opacity-100">{PRINT_PRICES[size].toFixed(2)}€</span>
                            </button>
                          ))}
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>

                  {/* УМНАЯ ЛОГИКА ПЕЧАТИ: ДОБАВИТЬ / STEPPER */}
                  {(() => {
                    const currentPhoto = filteredPhotos[selectedIndex];
                    
                    // SENIOR LOGIC: Ищем в корзине конкретно тот формат, который сейчас выбран в селекторе
                    const activeItem = currentPhoto 
                      ? cart.find(item => item.filename === currentPhoto.filename && item.size === preferredSize) 
                      : undefined;
                    
                    // Проверяем наличие других форматов этого же фото для умной индикации
                    const hasOtherFormats = currentPhoto 
                      ? cart.some(item => item.filename === currentPhoto.filename && item.size !== preferredSize) 
                      : false;

                    // СЦЕНАРИЙ 1: ВЫБРАННЫЙ ФОРМАТ УЖЕ В КОРЗИНЕ -> ПОКАЗЫВАЕМ STEPPER
                    if (activeItem) {
                      return (
                        <motion.div 
                          layout
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          className="flex-1 h-full flex items-center justify-between bg-lux-gold text-black rounded-lg px-1 transition-all shadow-gold-glow border border-lux-gold relative overflow-hidden"
                        >
                          <button 
                            onClick={() => { triggerVibration(10); updateCartItem(slug, activeItem!.id, activeItem!.quantity - 1); }} 
                            className="w-12 h-full flex items-center justify-center active:scale-75 transition-transform"
                          >
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 12h-15" />
                            </svg>
                          </button>
                          
                          <div className="flex flex-col items-center justify-center pointer-events-none select-none">
                            <AnimatePresence mode="wait">
                              <motion.span 
                                key={activeItem.quantity}
                                initial={{ y: 5, opacity: 0 }}
                                animate={{ y: 0, opacity: 1 }}
                                exit={{ y: -5, opacity: 0 }}
                                className="text-[10px] md:text-xs font-bold uppercase tracking-widest leading-tight"
                              >
                                {activeItem.quantity} {language === 'ru' ? 'В корзине' : language === 'fr' ? 'Ajouté' : 'In cart'}
                              </motion.span>
                            </AnimatePresence>
                            <span className="text-[8px] font-mono opacity-80 uppercase">{activeItem.size}</span>
                          </div>

                          <button 
                            onClick={() => { triggerVibration(10); updateCartItem(slug, activeItem!.id, activeItem!.quantity + 1); }} 
                            className="w-12 h-full flex items-center justify-center active:scale-75 transition-transform"
                          >
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                            </svg>
                          </button>

                          {/* APPLE HINT: Точка-индикатор, если заказаны и другие форматы этого фото */}
                          {hasOtherFormats && (
                            <div className="absolute top-1 right-1 w-1.5 h-1.5 bg-black/40 rounded-full" />
                          )}
                        </motion.div>
                      );
                    }

                    // СЦЕНАРИЙ 2: ЭТОГО ФОРМАТА НЕТ В КОРЗИНЕ -> ПОКАЗЫВАЕМ КНОПКУ ДОБАВИТЬ
                    return (
                      <motion.button
                        layout
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        onClick={() => {
                          if (preferredSize) {
                            triggerVibration([20, 40]);
                            addToCart(slug, [{ 
                              id: `${currentPhoto!.filename}_${preferredSize}`, 
                              filename: currentPhoto!.filename, 
                              thumb_url: currentPhoto!.urls.thumb, 
                              size: preferredSize, 
                              quantity: 1, 
                              price: PRINT_PRICES[preferredSize] 
                            }]);
                            setCustomCartMsg(null);
                            setShowCartToast(true);
                            setTimeout(() => setShowCartToast(false), 2000);
                          } else {
                            triggerVibration(10);
                            setShowSizeMenu(true);
                          }
                        }}
                        className={`flex-1 h-full flex items-center justify-center gap-2.5 rounded-lg transition-all active:scale-[0.98] font-bold relative ${
                          cart.length > 0 
                            ? 'bg-[#111] text-lux-gold border border-lux-gold/40 hover:bg-lux-gold hover:text-black' 
                            : 'bg-lux-gold text-black shadow-gold-glow hover:bg-white'
                        }`}
                      >
                        <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                        </svg>
                        
                        <span className="uppercase tracking-[0.2em] text-[10px] md:text-xs truncate">
                          {hasOtherFormats 
                            ? (language === 'ru' ? 'ДОБАВИТЬ ЕЩЕ' : language === 'fr' ? 'AJOUTER PLUS' : 'ADD MORE') 
                            : (preferredSize ? (language === 'ru' ? 'ПЕЧАТЬ' : language === 'fr' ? 'IMPRIMER' : 'PRINT') : t.orderPrints)}
                        </span>
                      </motion.button>
                    );
                  })()}

                  {/* Умная кнопка смены размера (Premium Dropdown) */}
                  {preferredSize && (
                    <button
                      onClick={() => setShowSizeMenu(true)}
                      className="px-3 flex flex-col items-center justify-center bg-[#111] border border-white/10 text-lux-gold rounded-lg hover:bg-white/5 transition-colors group relative overflow-hidden"
                    >
                      <span className="text-[7px] text-gray-500 uppercase tracking-widest leading-none mb-0.5 group-hover:text-gray-300 transition-colors">
                        {t.size}
                      </span>
                      <div className="flex items-center gap-1">
                        <span className="text-[10px] font-bold leading-none">{preferredSize}</span>
                        <svg className="w-2.5 h-2.5 opacity-50 group-hover:opacity-100 transition-opacity" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                        </svg>
                      </div>
                    </button>
                  )}
                </div>
              </div>

              {/* Счетчик */}
              <div className="bg-white/10 backdrop-blur-md px-4 py-2 rounded-sm text-white/60 text-xs font-mono">
                {selectedIndex + 1} / {filteredPhotos.length}
              </div>
            </div>
            
          </motion.div>
        )}
      </AnimatePresence>

      {/* === ПРЕМИАЛЬНОЕ ОКНО ОТЗЫВА (Pop-up после скачивания) === */}
      <AnimatePresence>
        {showFeedbackModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 touch-none"
            onClick={() => setShowFeedbackModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              onClick={(e) => e.stopPropagation()} 
              className="w-full max-w-sm bg-[#0a0a0a] border border-lux-gold/30 rounded-xl p-8 text-center shadow-gold-glow relative"
            >
              {/* Кнопка закрытия крестиком */}
              <button
                onClick={() => setShowFeedbackModal(false)}
                className="absolute top-4 right-4 text-gray-500 hover:text-white transition-colors text-xl"
              >
                ✕
              </button>

              {/* Декоративный элемент (Имитация логотипа/иконки) */}
              <div className="w-12 h-12 rounded-full bg-lux-gold/10 border border-lux-gold/40 flex items-center justify-center mx-auto mb-5">
                <svg className="w-5 h-5 text-lux-gold" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
                </svg>
              </div>

              <h3 className="font-cinzel text-lux-gold text-lg mb-2 uppercase tracking-widest">
                {t.feedbackTitle}
              </h3>
              <p className="text-white/80 font-cormorant text-[1.1rem] italic mb-8 leading-relaxed">
                {t.feedbackText}
              </p>

              <a
                href="https://instagram.com/hdart26"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  triggerVibration(10);
                  setShowFeedbackModal(false);
                }}
                className="block w-full py-3.5 bg-lux-gold text-black text-xs font-bold uppercase tracking-widest hover:bg-white transition-colors rounded-sm shadow-lg active:scale-95"
              >
                {t.instagramBtn}
              </a>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* === FLOATING CART BADGE (Плавающая корзина справа над меню) === */}
      <AnimatePresence>
        {cart.length > 0 && !isCartOpen && selectedIndex === null && !isSelectionMode && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8, x: 20 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.8, x: 20 }}
            onClick={() => {
              triggerVibration(10);
              setIsCartOpen(true);
            }}
            className="fixed bottom-24 right-6 z-[105] bg-lux-card/90 backdrop-blur-md border border-lux-gold/30 h-14 px-5 rounded-full flex items-center justify-center gap-3 shadow-gold-glow hover:bg-lux-gold hover:text-black transition-all group text-lux-gold"
          >
            <svg className="w-5 h-5 transition-colors group-hover:text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
            </svg>
            <span className="font-bold text-xs text-white group-hover:text-black transition-colors">{cartTotal.toFixed(2)}€</span>
            <div className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center border border-[#0a0a0a]">
              {cart.reduce((sum, item) => sum + item.quantity, 0)}
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      {/* === МАГИЧЕСКАЯ ПАЛОЧКА (Floating Magic Wand Edge Tab) === */}
      <AnimatePresence>
        {isSelectionMode && selectedPhotos.size >= 2 && selectedPhotos.size <= 6 && !showCollageCreator && !generatedCollageUrl && (
          <motion.button
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 50 }}
            onClick={() => {
              triggerVibration(10);
              window.history.pushState({ collage: true }, "");
              setShowCollageCreator(true);
            }}
            className="fixed right-0 top-1/3 md:top-1/2 -translate-y-1/2 z-[115] bg-[#0a0a0a]/90 backdrop-blur-xl border border-lux-gold/40 border-r-0 rounded-l-2xl p-3 md:p-4 shadow-[-10px_0_30px_rgba(212,175,55,0.15)] flex flex-col items-center gap-3 group hover:bg-[#111] transition-all"
          >
            <div className="relative">
              <svg className="w-6 h-6 text-lux-gold group-hover:scale-110 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" />
              </svg>
              {/* Легкое мерцание сзади иконки */}
              <div className="absolute inset-0 bg-lux-gold rounded-full blur-md opacity-40 animate-pulse pointer-events-none" />
            </div>
            {/* Текст развернут вертикально для элегантности */}
            <span className="text-[10px] text-lux-gold uppercase tracking-widest font-bold" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>L'Édition</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* === КОМПОНЕНТ ГЕНЕРАЦИИ КОЛЛАЖЕЙ === */}
      <AnimatePresence>
        {showCollageCreator && (
          <CollageCreator 
            slug={slug}
            selectedPhotos={Array.from(selectedPhotos)}
            // 💎 АБСОЛЮТНАЯ ИСТИНА: Передаем физические пропорции в обход базы данных
            trueAspectRatios={Array.from(selectedPhotos).reduce<Record<string, number>>((acc, fname) => {
              const p = photos.find(x => x.filename === fname);
              if (p && p.height > 0) acc[fname] = p.width / p.height;
              return acc;
            }, {})}
            onClose={() => {
              // Гарантированное мгновенное закрытие UI
              setShowCollageCreator(false);
              // Очистка истории браузера на фоне
              if (window.history.state?.collage) window.history.back();
            }}
            onSuccess={(url, aspect) => {
              // Мгновенное закрытие конструктора
              setShowCollageCreator(false);
              if (window.history.state?.collage) window.history.back();
              
              closeSelectionSafe();
              
              // Открываем модалку превью с задержкой для плавности анимаций
              setTimeout(() => {
                window.history.pushState({ collagePreview: true }, "");
                setGeneratedCollageUrl(url);
                setGeneratedCollageAspect(aspect || "portrait"); // <-- Запоминаем форму!
              }, 100);
            }}
          />
        )}
      </AnimatePresence>

      {/* === ПРЕВЬЮ СГЕНЕРИРОВАННОГО КОЛЛАЖА === */}
      <AnimatePresence>
        {generatedCollageUrl && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] bg-black/95 backdrop-blur-xl flex flex-col items-center justify-center p-6 touch-none"
          >
            {/* Кнопка закрытия */}
            <button 
              onClick={() => {
                triggerVibration(10);
                setGeneratedCollageUrl(null); // Мгновенная реакция UI
                if (window.history.state?.collagePreview) window.history.back();
              }}
              className="absolute top-6 right-6 w-10 h-10 flex items-center justify-center text-white/50 hover:text-lux-gold transition-colors z-10"
            >
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {/* Картинка (Строгая пропорция 4:5 + Apple Swipe Physics) */}
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.8, opacity: 0, y: 100 }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              drag="y"
              dragConstraints={{ top: 0, bottom: 300 }}
              dragElastic={0.4}
              onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
              style={{ WebkitTouchCallout: 'none' }}
              onDragEnd={(e, info) => {
                if (info.offset.y > 100) {
                  triggerVibration(10);
                  setGeneratedCollageUrl(null); // Мгновенная реакция UI
                  if (window.history.state?.collagePreview) window.history.back();
                }
              }}
              className={`relative w-full shrink-0 rounded-xl overflow-hidden shadow-[0_0_50px_rgba(212,175,55,0.15)] border border-lux-gold/20 mb-6 cursor-grab active:cursor-grabbing touch-none transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                generatedCollageAspect === "landscape"
                  ? "max-w-[420px] md:max-w-[500px] min-h-[336px] md:min-h-[400px] aspect-[5/4]"
                  : generatedCollageAspect === "story"
                  ? "max-w-[280px] md:max-w-[310px] min-h-[490px] aspect-[9/16]"
                  : "max-w-[360px] min-h-[450px] aspect-[4/5]"
              }`}
            >
              <Image 
                src={generatedCollageUrl} 
                alt="L'Édition Preview" 
                fill 
                unoptimized 
                draggable={false}
                className="object-cover pointer-events-none select-none"
              />
            </motion.div>

            {/* Панель действий под фото + Кнопка печати Арта */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
              className="flex flex-col w-full max-w-[360px] gap-2.5"
            >
              <div className="flex w-full gap-3">
                <button 
                  onClick={() => {
                    triggerVibration(20);
                    handleDownload(`Edition_${slug}_${Date.now()}.jpg`, generatedCollageUrl);
                  }}
                  className="flex-[2] py-4 bg-lux-gold text-black font-bold uppercase tracking-widest text-xs rounded-xl hover:bg-white transition-all shadow-gold-glow flex items-center justify-center gap-2 active:scale-95"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                  </svg>
                  {t.download}
                </button>
                
                <button 
                  onClick={async () => {
                    triggerVibration(20);
                    if (navigator.share) {
                      try { await navigator.share({ title: "L'Édition", url: generatedCollageUrl }); } catch (e) {}
                    } else {
                      navigator.clipboard.writeText(generatedCollageUrl);
                      setShowToast(true); setTimeout(() => setShowToast(false), 2000);
                    }
                  }}
                  className="flex-[1] py-4 bg-[#111] border border-lux-gold/30 text-lux-gold font-bold uppercase tracking-widest text-xs rounded-xl hover:bg-white/10 transition-all flex items-center justify-center gap-2 active:scale-95"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                  </svg>
                </button>
              </div>

              {/* НОВАЯ КНОПКА: ЗАКАЗАТЬ ПЕЧАТЬ ЭТОГО КОЛЛАЖА (A4 / A3) */}
              <button
                onClick={() => {
                  triggerVibration([20, 40]);
                  const collageFilename = generatedCollageUrl.split('/').pop() || `Edition_${Date.now()}.jpg`;
                  addToCart(slug, [{
                    id: `${collageFilename}_A4`,
                    filename: `COLLAGE_${collageFilename}`,
                    thumb_url: generatedCollageUrl,
                    size: 'A4',
                    quantity: 1,
                    price: PRINT_PRICES['A4']
                  }]);
                  setGeneratedCollageUrl(null);
                  if (window.history.state?.collagePreview) window.history.back();
                  setTimeout(() => {
                    window.history.pushState({ cart: true }, "");
                    setIsCartOpen(true);
                  }, 150);
                }}
                className="w-full py-3.5 bg-[#111] hover:bg-lux-gold/15 border border-lux-gold/40 text-lux-gold font-bold uppercase tracking-widest text-[10px] md:text-xs rounded-xl transition-all flex items-center justify-center gap-2 active:scale-95"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007z" />
                </svg>
                <span>
                  {language === 'ru' ? "Напечатать этот арт (A4 / A3)" : language === 'fr' ? "Commander ce tirage d'art (A4 / A3)" : "Order Art Print (A4 / A3)"}
                </span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* === ЭЛЕГАНТНЫЙ ЛИФТ (Smart Scroll-to-Top Pill) === */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            onClick={scrollToTop}
            className="fixed bottom-24 md:bottom-8 left-1/2 -translate-x-1/2 z-[90] bg-[#0a0a0a]/80 backdrop-blur-md border border-lux-gold/30 text-lux-gold px-4 py-2 rounded-full flex items-center justify-center gap-2 shadow-[0_5px_20px_rgba(212,175,55,0.15)] hover:bg-lux-gold hover:text-black transition-all group"
          >
            <svg className="w-4 h-4 group-hover:-translate-y-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 15.75l7.5-7.5 7.5 7.5" />
            </svg>
            <span className="text-[10px] md:text-xs font-bold uppercase tracking-widest">{language === 'ru' ? 'Наверх' : language === 'fr' ? 'Haut' : 'Top'}</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* === ПРЕМИУМ-ШТОРКА ВЫБОРА ЧАСТЕЙ ZIP-АРХИВА (> 350 ФОТО) === */}
      <AnimatePresence>
        {zipPartsModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[245] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4"
            onClick={() => {
              if (activeZipPart === null) setZipPartsModal(null);
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: 28, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 28, scale: 0.98 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="w-full sm:max-w-md bg-[#0a0a0a] border-t sm:border border-lux-gold/30 rounded-t-3xl sm:rounded-2xl shadow-gold-glow overflow-hidden flex flex-col max-h-[88vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Индикатор свайпа на мобильном */}
              <div className="sm:hidden flex justify-center pt-3 pb-1">
                <div className="w-10 h-1 rounded-full bg-white/15" />
              </div>

              {/* Шапка шторки */}
              <div className="px-6 pt-5 pb-4 border-b border-white/10">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-lux-gold/10 border border-lux-gold/30 flex items-center justify-center text-lux-gold shrink-0">
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5m8.25 3v6.75m0 0l-3-3m3 3l3-3M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
                      </svg>
                    </div>
                    <h3 className="font-cinzel text-base sm:text-lg text-lux-gold uppercase tracking-widest leading-snug">
                      {t.zipPartsTitle}
                    </h3>
                  </div>

                  <button
                    type="button"
                    disabled={activeZipPart !== null}
                    onClick={() => setZipPartsModal(null)}
                    aria-label={t.zipPartsClose}
                    className="p-1.5 rounded-full text-gray-500 hover:text-white hover:bg-white/5 transition-colors disabled:opacity-30"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <p className="mt-3 text-xs text-gray-400 font-montserrat leading-relaxed">
                  {t.zipPartsDesc
                    .replace('{total}', String(zipPartsModal.totalPhotos))
                    .replace('{count}', String(zipPartsModal.parts.length))}
                </p>
              </div>

              {/* Список оптимизированных частей */}
              <div className="px-5 py-4 space-y-2.5 overflow-y-auto">
                {zipPartsModal.parts.map((part) => {
                  const isBuildingThis = activeZipPart === part.partIndex;
                  const isBusyOther = activeZipPart !== null && !isBuildingThis;
                  const isDone = Boolean(downloadedZipParts[part.partIndex]);

                  return (
                    <button
                      key={part.partIndex}
                      type="button"
                      disabled={isBusyOther || isBuildingThis}
                      onClick={() => handleDownloadZipPart(part)}
                      className={`relative w-full overflow-hidden rounded-xl border px-4 py-3.5 text-left transition-all duration-300 flex items-center justify-between gap-3 ${
                        isBuildingThis
                          ? 'bg-[#111] border-lux-gold/60 shadow-[0_0_20px_rgba(212,175,55,0.14)]'
                          : isDone
                            ? 'bg-lux-gold/[0.06] border-lux-gold/35 hover:border-lux-gold/70 active:scale-[0.99]'
                            : 'bg-white/[0.03] border-white/10 hover:border-lux-gold/45 hover:bg-white/[0.05] active:scale-[0.99]'
                      } disabled:opacity-45`}
                    >
                      {isBuildingThis && (
                        <div
                          className="absolute inset-y-0 left-0 bg-lux-gold/12 transition-all duration-300 pointer-events-none"
                          style={{ width: `${activeZipPartProgress}%` }}
                        />
                      )}

                      <div className="relative z-10 min-w-0">
                        <div className="font-cinzel text-xs sm:text-sm text-white tracking-wider">
                          {t.zipPartLabel} {part.partIndex} / {part.totalParts}
                        </div>
                        <div className="mt-0.5 font-montserrat text-[11px] text-gray-400">
                          {t.zipPhotosRange} {part.startNum} – {part.endNum}{' '}
                          <span className="text-gray-500">
                            ({part.photos.length} {t.zipPhotosUnit})
                          </span>
                        </div>
                      </div>

                      <div className="relative z-10 shrink-0">
                        {isBuildingThis ? (
                          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-lux-gold/15 border border-lux-gold/40 text-lux-gold font-montserrat text-[10px] font-bold uppercase tracking-widest">
                            <span className="w-3.5 h-3.5 border-2 border-lux-gold/30 border-t-lux-gold rounded-full animate-spin" />
                            <span>{activeZipPartProgress}%</span>
                          </span>
                        ) : isDone ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-lux-gold/15 border border-lux-gold/45 text-lux-gold font-montserrat text-[10px] font-bold uppercase tracking-wider">
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.4}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                            </svg>
                            <span>{t.zipPartDownloaded}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.05] border border-white/15 text-gray-200 font-montserrat text-[10px] font-semibold uppercase tracking-wider">
                            <svg className="w-3.5 h-3.5 text-lux-gold" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                            </svg>
                            <span>{t.zipPartDownload}</span>
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Нижняя панель со счётчиком скачанных частей */}
              <div className="px-6 py-4 border-t border-white/10 bg-[#080808] flex items-center justify-between gap-4">
                <div className="font-montserrat text-xs text-gray-400">
                  <span>{t.zipPartsCounter} </span>
                  <span className="text-lux-gold font-semibold">
                    {Object.values(downloadedZipParts).filter(Boolean).length} / {zipPartsModal.parts.length}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={activeZipPart !== null}
                  onClick={() => setZipPartsModal(null)}
                  className="px-5 py-2.5 bg-white/5 hover:bg-lux-gold hover:text-black border border-white/15 hover:border-lux-gold text-gray-200 font-montserrat text-[11px] font-bold uppercase tracking-widest rounded-lg transition-all disabled:opacity-35"
                >
                  {t.zipPartsClose}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* === ПРЕМИУМ-ПОДСКАЗКА ДЛЯ ZIP-АРХИВОВ (Mobile UX) === */}
      <AnimatePresence>
        {showZipSuccess && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[250] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 touch-none"
            onClick={() => setShowZipSuccess(false)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="max-w-sm w-full bg-[#0a0a0a] border border-lux-gold/50 p-8 rounded-2xl shadow-gold-glow text-center"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Иконка коробки/архива */}
              <div className="w-16 h-16 rounded-full bg-lux-gold/10 border border-lux-gold/30 flex items-center justify-center mx-auto mb-6">
                <svg className="w-8 h-8 text-lux-gold" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5m8.25 3v6.75m0 0l-3-3m3 3l3-3M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
                </svg>
              </div>
              
              <h3 className="font-cinzel text-xl text-lux-gold uppercase tracking-widest mb-3">
                {t.zipSuccessTitle}
              </h3>
              
              <p className="text-gray-400 text-sm font-montserrat leading-relaxed mb-8">
                {t.zipSuccessDesc}
              </p>
              
              <button
                onClick={() => setShowZipSuccess(false)}
                className="w-full py-4 bg-lux-gold text-black uppercase tracking-[0.2em] font-bold text-xs rounded-sm hover:bg-white transition-colors shadow-lg active:scale-95"
              >
                {t.zipSuccessBtn}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* === ПРЕМИУМ-УВЕДОМЛЕНИЕ ОБ УСПЕШНОЙ ОПЛАТЕ ПЕЧАТИ === */}
      <AnimatePresence>
        {showPrintSuccess && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[250] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 touch-none"
            onClick={() => setShowPrintSuccess(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="max-w-sm w-full bg-[#0a0a0a] border border-lux-gold/50 p-8 rounded-2xl shadow-gold-glow text-center"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-16 h-16 rounded-full bg-lux-gold/10 border border-lux-gold/30 flex items-center justify-center mx-auto mb-6">
                <svg className="w-8 h-8 text-lux-gold" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
              </div>
              
              <h3 className="font-cinzel text-xl md:text-2xl text-lux-gold uppercase tracking-widest mb-3">
                {language === 'ru' ? 'Оплата Успешна' : language === 'fr' ? 'Paiement Réussi' : 'Payment Successful'}
              </h3>
              
              <p className="text-gray-400 text-sm font-montserrat leading-relaxed mb-8">
                {language === 'ru' ? `Заказ ${showPrintSuccess} оплачен. Мы скоро начнем сборку.` 
                  : language === 'fr' ? `Commande ${showPrintSuccess} payée. Nous commençons la préparation.` 
                  : `Order ${showPrintSuccess} paid. We will start processing soon.`}
              </p>
              
              <button
                onClick={() => setShowPrintSuccess(null)}
                className="w-full py-4 bg-lux-gold text-black uppercase tracking-[0.2em] font-bold text-xs rounded-sm hover:bg-white transition-colors shadow-lg active:scale-95"
              >
                ОК
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* === ГЛОБАЛЬНЫЕ TOAST УВЕДОМЛЕНИЯ (Для действий вне Lightbox) === */}
      <AnimatePresence>
        {(showToast || showCartToast) && selectedIndex === null && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-28 md:bottom-12 left-1/2 -translate-x-1/2 z-[115] bg-lux-gold text-black px-5 py-3.5 rounded-xl font-bold shadow-[0_10px_40px_rgba(212,175,55,0.3)] text-[10px] md:text-xs uppercase tracking-wider flex items-center gap-2 text-center max-w-[90%] md:max-w-md pointer-events-none"
          >
            <svg className="w-5 h-5 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
            <span>
              {showCartToast 
                ? (customCartMsg || (language === 'ru' ? 'ДОБАВЛЕНО В КОРЗИНУ' : language === 'fr' ? 'AJOUTÉ AU PANIER' : 'ADDED TO CART')) 
                : t.copied}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

    </>
  );
}