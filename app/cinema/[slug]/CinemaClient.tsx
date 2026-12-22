'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

export interface CinemaMainFilm {
  title: string;
  meta_badge: string;
  duration: string;
  poster_url: string;
  stream_url: string;
  has_4k_download: boolean;
  has_mobile_download: boolean;
}

export interface CinemaReel {
  id: string;
  title: string;
  caption: string;
  duration: string;
  format_label: string;
  poster_url: string;
  stream_url: string;
  has_download: boolean;
}

export interface CinemaExtraFile {
  id: string;
  label: string;
  quality?: string;
  subtitle?: string;
}

export interface CinemaV2Public {
  enabled: boolean;
  default_lang: string;
  hero_poster_url: string;
  hero_loop_url: string;
  hero_cta_fr: string;
  couple_message_fr: string;
  premiere_at: string;
  is_premiere_locked?: boolean;
  main_film_coming_soon?: boolean;
  full_film_coming_soon?: boolean;
  full_film_title?: string;
  full_film_subtitle?: string;
  main_film: CinemaMainFilm;
  reels: CinemaReel[];
  has_extra_files: boolean;
  requires_extra_secret: boolean;
  extra_master_files: CinemaExtraFile[];
}

export interface CoverData {
  url: string;
  focus_x: number;
  focus_y: number;
}

export interface WeddingMeta {
  title: string;
  subtitle: string;
  covers?: string[];
  covers_data?: CoverData[];
  is_expired: boolean;
  days_left?: number;
  expires_at?: string | null;
  photo_count: number;
  has_photo_gallery: boolean;
  cinema_v2: CinemaV2Public | null;
  cinema_url?: string;
}

type CinemaLang = 'fr' | 'en' | 'ru';

interface CinemaClientProps {
  slug: string;
  initialMeta: WeddingMeta | null;
}

const DEFAULT_COUPLE_MESSAGE_FR =
  'Merci pour votre confiance et pour ces instants inoubliables.';

const EXTENSION_PLANS = [
  { months: 6, price: 50, popular: false },
  { months: 12, price: 90, popular: true },
  { months: 60, price: 350, popular: false },
] as const;

const COPY = {
  fr: {
    locale: 'fr-FR',
    notFoundTitle: 'Collection introuvable',
    notFoundDesc: 'Ce lien privé n’est plus disponible ou comporte une erreur.',
    backHome: 'Retour sur KURGINIAN.PRO',
    preparingTitle: 'Collection en préparation',
    preparingDesc:
      'Votre espace cinéma privé est en cours de finalisation. Il sera très bientôt disponible.',
    galleryOnlyTitle: 'Votre Galerie Photo est prête',
    galleryOnlyDesc:
      'Le cinéma privé n’est pas encore activé pour cette collection, mais toutes vos photographies vous attendent.',
    discoverFilm: 'Découvrir le film',
    discoverReels: 'Découvrir vos Reels',
    accessFullFilm: 'Accéder au film complet',
    leFilmMarker: 'LE FILM',
    mainFilmComingSoonTitle: 'Le Film',
    mainFilmComingSoonDesc:
      'Le Film — En cours de montage · Il apparaîtra automatiquement sur cette page.',
    download4k: 'Télécharger en 4K',
    downloadMobile: 'Version mobile (1080p)',
    preparingDownload: 'Préparation...',
    reelsMarker: 'VERTICAL REELS',
    reelsTitle: 'Vertical Reels',
    reelsSubtitle: 'Pour vos réseaux',
    downloadReel: 'Télécharger le Reel',
    extraMarker: 'ARCHIVES MASTER',
    fullFilmTitle: 'Le Film Complet',
    fullFilmComingSoonDesc:
      'En cours de finalisation · Il sera ajouté directement sur cette page.',
    downloadFile: 'Télécharger',
    galleryMarker: 'GALERIE PHOTO',
    galleryTitle: 'Votre Galerie Photo',
    galleryPhotosMeta: (n: number) => `${n} photos HD · Incluses dans votre accès privé`,
    openGallery: 'Ouvrir la galerie photo',
    defaultCoupleMessage: DEFAULT_COUPLE_MESSAGE_FR,
    sharePage: 'Partager cette page',
    linkCopied: 'Lien copié',
    downloadError: 'Impossible de préparer le téléchargement. Réessayez dans un instant.',
    paymentError: 'Impossible d’ouvrir le paiement pour le moment.',
    madeBy: 'Réalisé par KURGINIAN.PRO',
    premiereMarker: 'PREMIÈRE PRIVÉE',
    premiereHint: 'Heure de Paris (CET / CEST)',
    daysShort: 'J',
    hoursShort: 'H',
    minsShort: 'M',
    secsShort: 'S',
    expiredMarker: 'COLLECTION EN VEILLE',
    expiredTitle: 'Collection en veille',
    expiredSubtitle:
      'Votre archive privée est en sécurité. Prolongez votre accès en un instant pour réouvrir tous vos souvenirs.',
    unifiedIncludesTitle: 'Votre accès unifié comprend',
    includeCinema: 'Le Film 4K & Vertical Reels',
    includeGallery: (n: number) => `La Galerie Photo complète (${n} photos HD)`,
    popularBadge: 'Recommandé',
    planLabel: (months: number) =>
      months === 6 ? '6 mois' : months === 12 ? '1 an' : '5 ans',
    extendCta: 'Prolonger l’accès',
    redirectingPayment: 'Redirection...',
    archiveUntil: 'Accès jusqu’au',
    archiveDrawerTitleBoth: 'Cinéma & Galerie Photo',
    archiveDrawerTitleCinema: 'Cinéma Privé',
    archiveDrawerNoteBoth:
      'Un seul accès unifié pour votre film 4K, vos Vertical Reels et votre galerie photo complète.',
    archiveDrawerNoteCinema:
      'Votre film 4K et vos Vertical Reels restent accessibles en streaming et téléchargement.',
    extendModalTitle: 'Prolonger votre accès privé',
    extendModalDesc:
      'Conservez votre cinéma 4K et vos archives accessibles à tout moment pour vous et vos proches.',
    successTitle: 'Accès prolongé avec succès',
    successDesc:
      'Merci. Votre archive privée (Cinéma & Galerie) est désormais active et immédiatement disponible.',
    successContinue: 'Accéder au cinéma',
    playAria: 'Lire la vidéo',
    closeAria: 'Fermer',
  },
  en: {
    locale: 'en-US',
    notFoundTitle: 'Collection Not Found',
    notFoundDesc: 'This private screening link is unavailable or incorrect.',
    backHome: 'Back to KURGINIAN.PRO',
    preparingTitle: 'Collection in Preparation',
    preparingDesc:
      'Your private cinema space is being crafted and will be available shortly.',
    galleryOnlyTitle: 'Your Photo Gallery is Ready',
    galleryOnlyDesc:
      'The private cinema is not enabled yet for this collection, while your full photo gallery awaits.',
    discoverFilm: 'Discover the film',
    discoverReels: 'Watch your Reels',
    accessFullFilm: 'Access the full film',
    leFilmMarker: 'THE FILM',
    mainFilmComingSoonTitle: 'The Film',
    mainFilmComingSoonDesc:
      'The Film — In editing · It will appear automatically on this page.',
    download4k: 'Download in 4K',
    downloadMobile: 'Mobile version (1080p)',
    preparingDownload: 'Preparing...',
    reelsMarker: 'VERTICAL REELS',
    reelsTitle: 'Vertical Reels',
    reelsSubtitle: 'Made for sharing',
    downloadReel: 'Download Reel',
    extraMarker: 'MASTER ARCHIVE',
    fullFilmTitle: 'The Full Film',
    fullFilmComingSoonDesc:
      'In finalization · It will be added directly to this page.',
    downloadFile: 'Download',
    galleryMarker: 'PHOTO GALLERY',
    galleryTitle: 'Your Photo Gallery',
    galleryPhotosMeta: (n: number) => `${n} HD photos · Included in your private access`,
    openGallery: 'Open Photo Gallery',
    defaultCoupleMessage: 'Thank you for your trust and for these unforgettable moments.',
    sharePage: 'Share this page',
    linkCopied: 'Link copied',
    downloadError: 'Unable to prepare your download right now. Please try again.',
    paymentError: 'Unable to start checkout right now.',
    madeBy: 'Directed by KURGINIAN.PRO',
    premiereMarker: 'PRIVATE PREMIERE',
    premiereHint: 'Paris time (CET / CEST)',
    daysShort: 'D',
    hoursShort: 'H',
    minsShort: 'M',
    secsShort: 'S',
    expiredMarker: 'ARCHIVE PAUSED',
    expiredTitle: 'Collection on Hold',
    expiredSubtitle:
      'Your private archive is safely preserved. Extend access anytime to unlock your memories instantly.',
    unifiedIncludesTitle: 'Your unified access includes',
    includeCinema: 'The 4K Film & Vertical Reels',
    includeGallery: (n: number) => `Full Photo Gallery (${n} HD photos)`,
    popularBadge: 'Most Popular',
    planLabel: (months: number) =>
      months === 6 ? '6 months' : months === 12 ? '1 year' : '5 years',
    extendCta: 'Extend Access',
    redirectingPayment: 'Redirecting...',
    archiveUntil: 'Active until',
    archiveDrawerTitleBoth: 'Cinema & Photo Gallery',
    archiveDrawerTitleCinema: 'Private Cinema',
    archiveDrawerNoteBoth:
      'One unified subscription covering your 4K film, Vertical Reels, and complete photo gallery.',
    archiveDrawerNoteCinema:
      'Your 4K film and Vertical Reels remain available for streaming and download.',
    extendModalTitle: 'Extend Private Access',
    extendModalDesc:
      'Keep your private 4K cinema and archives accessible for you and your loved ones.',
    successTitle: 'Access Extended',
    successDesc:
      'Thank you. Your private archive (Cinema & Gallery) is now active and ready to enjoy.',
    successContinue: 'Enter Cinema',
    playAria: 'Play video',
    closeAria: 'Close',
  },
  ru: {
    locale: 'ru-RU',
    notFoundTitle: 'Коллекция не найдена',
    notFoundDesc: 'Приватная ссылка недоступна или указана с ошибкой.',
    backHome: 'Перейти на KURGINIAN.PRO',
    preparingTitle: 'Коллекция готовится',
    preparingDesc:
      'Ваш приватный кинозал находится в финальной подготовке и скоро откроется.',
    galleryOnlyTitle: 'Ваша фотогалерея готова',
    galleryOnlyDesc:
      'Приватный кинозал для этой коллекции ещё не активирован, но все фотографии уже ждут вас.',
    discoverFilm: 'Смотреть фильм',
    discoverReels: 'Смотреть Reels',
    accessFullFilm: 'Перейти к фильму',
    leFilmMarker: 'ФИЛЬМ',
    mainFilmComingSoonTitle: 'Фильм',
    mainFilmComingSoonDesc:
      'Фильм — В монтаже · Он появится автоматически на этой странице.',
    download4k: 'Скачать в 4K',
    downloadMobile: 'Мобильная версия (1080p)',
    preparingDownload: 'Подготовка...',
    reelsMarker: 'VERTICAL REELS',
    reelsTitle: 'Vertical Reels',
    reelsSubtitle: 'Для соцсетей и близких',
    downloadReel: 'Скачать Reel',
    extraMarker: 'МАСТЕР-АРХИВ',
    fullFilmTitle: 'Полный фильм',
    fullFilmComingSoonDesc:
      'В финальном монтаже · Он будет добавлен прямо на эту страницу.',
    downloadFile: 'Скачать',
    galleryMarker: 'ФОТОГАЛЕРЕЯ',
    galleryTitle: 'Ваша фотогалерея',
    galleryPhotosMeta: (n: number) => `${n} фото HD · Включено в ваш приватный доступ`,
    openGallery: 'Открыть фотогалерею',
    defaultCoupleMessage: 'Спасибо за доверие и за эти незабываемые мгновения.',
    sharePage: 'Поделиться страницей',
    linkCopied: 'Ссылка скопирована',
    downloadError: 'Не удалось подготовить ссылку на скачивание. Попробуйте ещё раз.',
    paymentError: 'Не удалось открыть оплату. Попробуйте чуть позже.',
    madeBy: 'Создано в KURGINIAN.PRO',
    premiereMarker: 'ЗАКРЫТАЯ ПРЕМЬЕРА',
    premiereHint: 'Время Парижа (CET / CEST)',
    daysShort: 'Д',
    hoursShort: 'Ч',
    minsShort: 'М',
    secsShort: 'С',
    expiredMarker: 'АРХИВ В РЕЖИМЕ ОЖИДАНИЯ',
    expiredTitle: 'Коллекция на паузе',
    expiredSubtitle:
      'Ваш приватный архив надёжно сохранён. Продлите доступ в один клик, чтобы мгновенно открыть все воспоминания.',
    unifiedIncludesTitle: 'Единый доступ включает',
    includeCinema: 'Фильм 4K и Vertical Reels',
    includeGallery: (n: number) => `Полная фотогалерея (${n} фото HD)`,
    popularBadge: 'Популярный',
    planLabel: (months: number) =>
      months === 6 ? '6 мес.' : months === 12 ? '1 год' : '5 лет',
    extendCta: 'Продлить доступ',
    redirectingPayment: 'Переход...',
    archiveUntil: 'Доступ до',
    archiveDrawerTitleBoth: 'Кинозал и Фотогалерея',
    archiveDrawerTitleCinema: 'Приватный Кинозал',
    archiveDrawerNoteBoth:
      'Единый доступ для вашего 4K-фильма, Vertical Reels и полной фотогалереи.',
    archiveDrawerNoteCinema:
      'Ваш 4K-фильм и Vertical Reels остаются доступны для просмотра и скачивания.',
    extendModalTitle: 'Продление приватного доступа',
    extendModalDesc:
      'Сохраните ваш приватный 4K-кинозал и архив доступными для вас и ваших близких.',
    successTitle: 'Доступ успешно продлён',
    successDesc:
      'Спасибо. Ваш приватный архив (Кинозал и Галерея) снова активен и готов к просмотру.',
    successContinue: 'Открыть кинозал',
    playAria: 'Воспроизвести видео',
    closeAria: 'Закрыть',
  },
} as const;

function normalizeLang(raw?: string | null): CinemaLang {
  const val = (raw || '').trim().toLowerCase();
  if (val === 'en' || val === 'ru' || val === 'fr') return val;
  return 'fr';
}

function triggerHaptic(ms = 10) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore on unsupported browsers
  }
}

function getParisParts(epochMs: number) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(new Date(epochMs));
  const lookup = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);
  const hour = lookup('hour');
  return {
    year: lookup('year'),
    month: lookup('month'),
    day: lookup('day'),
    hour: hour === 24 ? 0 : hour,
    minute: lookup('minute'),
    second: lookup('second'),
  };
}

function parsePremiereToUtcMs(premiereAt?: string | null): number | null {
  const raw = (premiereAt || '').trim();
  if (!raw) return null;

  // Explicit timezone offset or UTC marker
  if (/(?:[zZ]|[+-]\d{2}:\d{2})$/.test(raw)) {
    const parsed = Date.parse(raw);
    return Number.isNaN(parsed) ? null : parsed;
  }

  // Naive ISO date/time interpreted strictly in Europe/Paris
  const match = raw.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/
  );
  if (!match) {
    const fallback = Date.parse(raw);
    return Number.isNaN(fallback) ? null : fallback;
  }

  const y = Number(match[1]);
  const mo = Number(match[2]);
  const d = Number(match[3]);
  const h = Number(match[4] ?? 0);
  const mi = Number(match[5] ?? 0);
  const s = Number(match[6] ?? 0);

  const wallAsUtc = Date.UTC(y, mo - 1, d, h, mi, s);
  try {
    let guess = wallAsUtc;
    for (let i = 0; i < 2; i += 1) {
      const paris = getParisParts(guess);
      const parisAsUtc = Date.UTC(
        paris.year,
        paris.month - 1,
        paris.day,
        paris.hour,
        paris.minute,
        paris.second
      );
      guess += wallAsUtc - parisAsUtc;
    }
    return guess;
  } catch {
    return wallAsUtc;
  }
}

function formatDateReadable(
  iso: string | null | undefined,
  locale: string,
  includeTime = false
): string {
  if (!iso) return '';
  try {
    const parsed = includeTime ? parsePremiereToUtcMs(iso) : Date.parse(iso);
    if (parsed === null || Number.isNaN(parsed)) return '';
    return new Intl.DateTimeFormat(locale, {
      timeZone: 'Europe/Paris',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
    }).format(new Date(parsed));
  } catch {
    return '';
  }
}

function formatShortExpiry(iso: string | null | undefined, locale: string): string {
  if (!iso) return '';
  try {
    const parsed = Date.parse(iso);
    if (Number.isNaN(parsed)) return '';
    return new Intl.DateTimeFormat(locale, {
      timeZone: 'Europe/Paris',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(parsed));
  } catch {
    return '';
  }
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

/* --- Monochrome SVG Icons (Zero Emojis) --- */
function PlayIcon({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5.14v13.72a1 1 0 0 0 1.53.85l10.6-6.86a1 1 0 0 0 0-1.7L9.53 4.29A1 1 0 0 0 8 5.14Z" />
    </svg>
  );
}

function DownloadIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.4} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m0 0l-4.5-4.5M12 15l4.5-4.5M4.5 18.75h15" />
    </svg>
  );
}

function SpinnerIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={`${className} animate-spin`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.75" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

function ShareIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.4} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v12m0-12L8 7m4-4l4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
    </svg>
  );
}

function CalendarIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.4} aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15.5" rx="1.5" />
      <path strokeLinecap="round" d="M3.5 9.5h17M8 3.25v3M16 3.25v3" />
    </svg>
  );
}

function CloseIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function CheckIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

function ArrowUpRightIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.4} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 17L17 7M9 7h8v8" />
    </svg>
  );
}

function GlobeIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.35} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path strokeLinecap="round" d="M3.6 9h16.8M3.6 15h16.8M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18" />
    </svg>
  );
}

function InstagramIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.35} aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.25" cy="6.75" r="0.75" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ChevronDownIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.35} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
    </svg>
  );
}

function ClockIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.35} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 7.5V12l3 1.75" />
    </svg>
  );
}

export default function CinemaClient({ slug, initialMeta }: CinemaClientProps) {
  const prefersReducedMotion = useReducedMotion();
  const [meta, setMeta] = useState<WeddingMeta | null>(initialMeta);
  const [lang, setLang] = useState<CinemaLang>(() =>
    normalizeLang(initialMeta?.cinema_v2?.default_lang)
  );
  const [galleryHref, setGalleryHref] = useState(
    `https://gallery.kurginian.pro/weddings/${slug}?lang=${normalizeLang(initialMeta?.cinema_v2?.default_lang)}`
  );

  // Playback registry (ensures only one video plays at a time)
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const [activePlayers, setActivePlayers] = useState<Record<string, boolean>>({});

  // Download & feedback UI state
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Extra master files unlock state
  const [unlockedExtraFiles, setUnlockedExtraFiles] = useState<CinemaExtraFile[] | null>(null);
  const [extraSecret, setExtraSecret] = useState<string>('');

  // Archive popover & Stripe modals
  const [expiryDrawerOpen, setExpiryDrawerOpen] = useState(false);
  const [extendModalOpen, setExtendModalOpen] = useState(false);
  const [checkoutMonthsLoading, setCheckoutMonthsLoading] = useState<number | null>(null);
  const [paymentSuccess, setPaymentSuccess] = useState(false);

  // Premiere countdown state (Europe/Paris)
  const [countdown, setCountdown] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    locked: boolean;
  }>(() => ({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    locked: Boolean(initialMeta?.cinema_v2?.is_premiere_locked),
  }));

  const apiUrl = useMemo(
    () => (process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, ''),
    []
  );

  const t = COPY[lang];
  const cinemaV2 = meta?.cinema_v2 ?? null;

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Sync html & body background with Cinema canvas (#0D0D0F) to prevent #050505 bleed on overscroll/tile compositing
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const htmlEl = document.documentElement;
    const bodyEl = document.body;
    const prevHtmlBg = htmlEl.style.backgroundColor;
    const prevBodyBg = bodyEl.style.backgroundColor;
    htmlEl.style.backgroundColor = '#0D0D0F';
    bodyEl.style.backgroundColor = '#0D0D0F';
    return () => {
      htmlEl.style.backgroundColor = prevHtmlBg;
      bodyEl.style.backgroundColor = prevBodyBg;
    };
  }, []);

  // Restore ONLY explicit user-chosen cinema language (never browser navigator.language)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`kurginian_cinema_lang_${slug}`);
      if (saved === 'fr' || saved === 'en' || saved === 'ru') {
        setLang(saved);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [slug]);

  // Build gallery bridge URL (localhost stays local; prod targets gallery.kurginian.pro)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const host = window.location.hostname.toLowerCase();
    const isLocalHost = host === 'localhost' || host === '127.0.0.1';
    const base = isLocalHost ? '' : 'https://gallery.kurginian.pro';
    setGalleryHref(`${base}/weddings/${encodeURIComponent(slug)}?lang=${lang}`);
  }, [slug, lang]);

  // Handle ?success=true return from Stripe & ?access=... for secret extra master files
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);

    if (params.get('success') === 'true') {
      setPaymentSuccess(true);
      params.delete('success');
      const nextQuery = params.toString();
      const cleanUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', cleanUrl);

      // Silently refresh meta so updated expires_at / is_expired takes effect
      fetch(`${apiUrl}/api/weddings/${encodeURIComponent(slug)}/meta`, { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((payload) => {
          if (payload?.data) setMeta(payload.data as WeddingMeta);
        })
        .catch(() => {});
    }

    const accessCode = (params.get('access') || '').trim();
    if (
      accessCode &&
      initialMeta?.cinema_v2?.enabled &&
      initialMeta.cinema_v2.has_extra_files &&
      initialMeta.cinema_v2.requires_extra_secret
    ) {
      fetch(`${apiUrl}/api/cinema/${encodeURIComponent(slug)}/unlock-extra`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ secret: accessCode }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((payload) => {
          if (payload?.status === 'success' && Array.isArray(payload.files)) {
            setUnlockedExtraFiles(payload.files as CinemaExtraFile[]);
            setExtraSecret(accessCode);
          }
        })
        .catch(() => {});
    }
  }, [apiUrl, slug, initialMeta]);

  // Live Europe/Paris premiere countdown timer
  useEffect(() => {
    const premiereAt = cinemaV2?.premiere_at;
    if (!cinemaV2?.enabled || !premiereAt) {
      setCountdown((prev) => (prev.locked ? { ...prev, locked: false } : prev));
      return;
    }

    const targetUtcMs = parsePremiereToUtcMs(premiereAt);
    if (targetUtcMs === null) {
      setCountdown((prev) => (prev.locked ? { ...prev, locked: false } : prev));
      return;
    }

    let wasLocked = targetUtcMs > Date.now();

    const updateTick = () => {
      const diff = targetUtcMs - Date.now();
      if (diff <= 0) {
        setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0, locked: false });
        if (wasLocked) {
          wasLocked = false;
          window.location.reload();
        }
        return false;
      }
      const totalSeconds = Math.floor(diff / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      setCountdown({ days, hours, minutes, seconds, locked: true });
      return true;
    };

    const stillLocked = updateTick();
    if (!stillLocked) return;

    const interval = setInterval(() => {
      const keepGoing = updateTick();
      if (!keepGoing) clearInterval(interval);
    }, 1000);

    return () => clearInterval(interval);
  }, [cinemaV2?.enabled, cinemaV2?.premiere_at]);

  const handleSelectLang = (next: CinemaLang) => {
    triggerHaptic(10);
    setLang(next);
    try {
      localStorage.setItem(`kurginian_cinema_lang_${slug}`, next);
    } catch {
      // Ignore storage errors
    }
  };

  const pauseOtherVideos = useCallback((activeKey: string) => {
    Object.entries(videoRefs.current).forEach(([key, el]) => {
      if (key !== activeKey && el && !el.paused) {
        el.pause();
      }
    });
  }, []);

  const handleStartVideo = useCallback(
    (key: string) => {
      triggerHaptic(10);
      pauseOtherVideos(key);
      setActivePlayers((prev) => ({ ...prev, [key]: true }));
      const el = videoRefs.current[key];
      if (el) {
        el.play().catch(() => {});
      }
    },
    [pauseOtherVideos]
  );

  const handleDownload = useCallback(
    async (
      buttonKey: string,
      target: 'main_4k' | 'main_mobile' | 'reel' | 'extra',
      itemId = '',
      secret = ''
    ) => {
      if (downloadingKey) return;
      triggerHaptic(10);
      setDownloadingKey(buttonKey);
      try {
        const res = await fetch(
          `${apiUrl}/api/cinema/${encodeURIComponent(slug)}/download`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ target, item_id: itemId, secret }),
          }
        );
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const payload = await res.json();
        const url = payload?.download_url;
        if (!url) throw new Error('Missing download URL');

        const link = document.createElement('a');
        link.href = url;
        link.rel = 'noopener noreferrer';
        link.target = '_top';
        if (payload?.filename) {
          link.download = String(payload.filename);
        }
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch {
        showToast(t.downloadError);
      } finally {
        setDownloadingKey(null);
      }
    },
    [apiUrl, downloadingKey, showToast, slug, t.downloadError]
  );

  const handleStartCheckout = useCallback(
    async (months: number, price: number) => {
      if (checkoutMonthsLoading !== null) return;
      triggerHaptic(10);
      setCheckoutMonthsLoading(months);
      try {
        const returnUrl =
          typeof window !== 'undefined'
            ? `${window.location.origin}${window.location.pathname}`
            : undefined;
        const res = await fetch(
          `${apiUrl}/api/weddings/${encodeURIComponent(slug)}/create-checkout-session`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              months,
              price,
              language: lang,
              return_url: returnUrl,
            }),
          }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const payload = await res.json();
        if (!payload?.url) throw new Error('Missing Stripe URL');
        window.location.href = payload.url;
      } catch {
        setCheckoutMonthsLoading(null);
        showToast(t.paymentError);
      }
    },
    [apiUrl, checkoutMonthsLoading, lang, showToast, slug, t.paymentError]
  );

  const handleShare = useCallback(async () => {
    triggerHaptic(10);
    if (typeof window === 'undefined') return;
    const shareUrl = window.location.href;
    const shareTitle = meta?.title ? `${meta.title} — Le Film` : 'KURGINIAN.PRO';
    const shareText = meta?.subtitle || 'KURGINIAN.PRO';

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: shareTitle, text: shareText, url: shareUrl });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          return;
        }
      }
    }

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(shareUrl);
        showToast(t.linkCopied);
        return;
      }
    } catch {
      // Fallback below
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = shareUrl;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      showToast(t.linkCopied);
    } catch {
      // Ignore copy failure
    }
  }, [meta?.subtitle, meta?.title, showToast, t.linkCopied]);

  const scrollToSection = (sectionId: string) => {
    triggerHaptic(10);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  /* --- Shared Language Switcher --- */
  const renderLangSwitcher = () => (
    <div
      className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-black/35 px-2.5 py-1 backdrop-blur-md"
      role="group"
      aria-label="Language"
    >
      {(['fr', 'en', 'ru'] as const).map((code, idx) => (
        <span key={code} className="inline-flex items-center">
          <button
            type="button"
            onClick={() => handleSelectLang(code)}
            className={`px-1 py-0.5 font-montserrat text-[10px] tracking-[0.2em] uppercase transition-colors ${
              lang === code
                ? 'text-[#D4AF37] font-medium'
                : 'text-[#A9A49A]/80 hover:text-[#F4F1EA] font-light'
            }`}
          >
            {code}
          </button>
          {idx < 2 && <span className="text-white/15 text-[9px] select-none">/</span>}
        </span>
      ))}
    </div>
  );

  /* --- Shared Stripe Plans Grid --- */
  const renderExtensionPlans = () => (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 sm:gap-4 w-full">
      {EXTENSION_PLANS.map((plan) => {
        const isLoading = checkoutMonthsLoading === plan.months;
        return (
          <button
            key={plan.months}
            type="button"
            disabled={checkoutMonthsLoading !== null}
            onClick={() => handleStartCheckout(plan.months, plan.price)}
            className={`group relative flex flex-col items-center justify-between rounded-sm border px-5 py-6 text-center transition-all duration-300 ${
              plan.popular
                ? 'border-[#D4AF37]/60 bg-[#D4AF37]/[0.07] hover:bg-[#D4AF37]/[0.13]'
                : 'border-white/[0.09] bg-white/[0.02] hover:border-white/25 hover:bg-white/[0.05]'
            } disabled:opacity-50`}
          >
            {plan.popular && (
              <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-[#D4AF37]/50 bg-[#141311] px-2.5 py-0.5 font-montserrat text-[9px] uppercase tracking-[0.2em] text-[#D4AF37]">
                {t.popularBadge}
              </span>
            )}
            <span className="font-montserrat text-xs font-light uppercase tracking-[0.22em] text-[#A9A49A]">
              {t.planLabel(plan.months)}
            </span>
            <span className="my-3 font-cormorant text-4xl font-light text-[#F4F1EA]">
              {plan.price} €
            </span>
            <span className="inline-flex items-center gap-2 font-montserrat text-[10px] uppercase tracking-[0.22em] text-[#D4AF37] group-hover:text-[#F4F1EA] transition-colors">
              {isLoading ? (
                <>
                  <SpinnerIcon className="w-3.5 h-3.5" />
                  {t.redirectingPayment}
                </>
              ) : (
                t.extendCta
              )}
            </span>
          </button>
        );
      })}
    </div>
  );

  /* ==========================================================================
     STATE 1: 404 — Collection introuvable
     ========================================================================== */
  if (!meta) {
    return (
      <main className="min-h-[100dvh] bg-[#0D0D0F] text-[#F4F1EA] flex flex-col items-center justify-center px-6 text-center">
        <a
          href="https://kurginian.pro"
          className="font-cinzel text-xs tracking-[0.28em] text-[#D4AF37]/85 mb-12"
        >
          KURGINIAN.PRO
        </a>
        <h1 className="font-cormorant font-light text-4xl sm:text-5xl text-[#F4F1EA] mb-4">
          {t.notFoundTitle}
        </h1>
        <p className="font-montserrat font-light text-sm text-[#A9A49A] max-w-md mb-10 leading-relaxed">
          {t.notFoundDesc}
        </p>
        <a
          href="https://kurginian.pro"
          className="inline-flex items-center gap-2.5 border border-white/[0.14] px-7 py-3.5 font-montserrat text-[11px] uppercase tracking-[0.24em] text-[#F4F1EA] hover:border-[#D4AF37]/60 hover:text-[#D4AF37] transition-colors"
        >
          {t.backHome}
          <ArrowUpRightIcon className="w-3.5 h-3.5" />
        </a>
      </main>
    );
  }

  const heroPoster =
    cinemaV2?.hero_poster_url ||
    cinemaV2?.main_film?.poster_url ||
    cinemaV2?.reels?.find((r) => r.poster_url)?.poster_url ||
    meta.covers_data?.[0]?.url ||
    meta.covers?.[0] ||
    '';

  /* ==========================================================================
     STATE 2: Cinema v2 disabled — Gallery bridge or In Preparation
     ========================================================================== */
  if (!cinemaV2?.enabled) {
    return (
      <main className="min-h-[100dvh] bg-[#0D0D0F] text-[#F4F1EA] relative flex flex-col justify-between overflow-hidden">
        <header className="relative z-20 flex items-center justify-between px-6 sm:px-10 py-6">
          <a
            href="https://kurginian.pro"
            className="font-cinzel text-[11px] sm:text-xs tracking-[0.28em] text-[#F4F1EA]/90 hover:text-[#D4AF37] transition-colors"
          >
            KURGINIAN.PRO
          </a>
          {renderLangSwitcher()}
        </header>

        <section className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-16 text-center">
          <p className="font-montserrat text-[10px] uppercase tracking-[0.28em] text-[#D4AF37]/80 mb-5">
            {meta.subtitle || 'KURGINIAN.PRO'}
          </p>
          <h1 className="font-cormorant font-light text-4xl sm:text-6xl text-[#F4F1EA] mb-5">
            {meta.has_photo_gallery ? meta.title : t.preparingTitle}
          </h1>
          <p className="font-montserrat font-light text-sm text-[#A9A49A] max-w-md mb-10 leading-relaxed">
            {meta.has_photo_gallery ? t.galleryOnlyDesc : t.preparingDesc}
          </p>
          {meta.has_photo_gallery ? (
            <a
              href={galleryHref}
              className="inline-flex items-center gap-3 border border-[#D4AF37]/50 bg-[#D4AF37]/[0.08] px-8 py-4 font-montserrat text-[11px] uppercase tracking-[0.24em] text-[#F4F1EA] hover:bg-[#D4AF37]/20 transition-colors"
            >
              {t.openGallery}
              <ArrowUpRightIcon className="w-4 h-4 text-[#D4AF37]" />
            </a>
          ) : (
            <a
              href="https://kurginian.pro"
              className="inline-flex items-center gap-2.5 border border-white/[0.12] px-7 py-3.5 font-montserrat text-[11px] uppercase tracking-[0.24em] text-[#F4F1EA] hover:border-[#D4AF37]/60 hover:text-[#D4AF37] transition-colors"
            >
              {t.backHome}
            </a>
          )}
        </section>

        <footer className="relative z-10 py-8 text-center font-montserrat text-[10px] tracking-[0.24em] uppercase text-[#A9A49A]/60">
          {t.madeBy}
        </footer>
      </main>
    );
  }

  /* ==========================================================================
     STATE 3: Premiere Countdown (Europe/Paris)
     ========================================================================== */
  if (countdown.locked && cinemaV2.premiere_at) {
    const formattedPremiere = formatDateReadable(cinemaV2.premiere_at, t.locale, true);
    return (
      <main className="min-h-[100dvh] bg-[#0D0D0F] text-[#F4F1EA] relative flex flex-col justify-between overflow-hidden">
        {heroPoster && (
          <div className="absolute inset-0 z-0">
            <img
              src={heroPoster}
              alt=""
              className="w-full h-full object-cover scale-110 blur-2xl opacity-30"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0D0D0F]/70 via-[#0D0D0F]/65 to-[#0D0D0F]" />
          </div>
        )}

        <header className="relative z-20 flex items-center justify-between px-6 sm:px-10 py-6">
          <a
            href="https://kurginian.pro"
            className="font-cinzel text-[11px] sm:text-xs tracking-[0.28em] text-[#F4F1EA]/90 hover:text-[#D4AF37] transition-colors"
          >
            KURGINIAN.PRO
          </a>
          {renderLangSwitcher()}
        </header>

        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-12 text-center"
        >
          <span className="font-montserrat text-[10px] uppercase tracking-[0.32em] text-[#D4AF37] mb-5">
            {t.premiereMarker}
          </span>
          <h1 className="font-cormorant font-light text-4xl sm:text-6xl md:text-7xl text-[#F4F1EA] mb-3">
            {meta.title}
          </h1>
          {meta.subtitle && (
            <p className="font-montserrat font-light text-xs sm:text-sm tracking-[0.16em] text-[#A9A49A] mb-12">
              {meta.subtitle}
            </p>
          )}

          <div className="grid grid-cols-4 gap-3 sm:gap-6 max-w-md w-full mb-8">
            {[
              { value: pad2(countdown.days), label: t.daysShort },
              { value: pad2(countdown.hours), label: t.hoursShort },
              { value: pad2(countdown.minutes), label: t.minsShort },
              { value: pad2(countdown.seconds), label: t.secsShort },
            ].map((cell) => (
              <div
                key={cell.label}
                className="flex flex-col items-center justify-center rounded-sm border border-white/[0.08] bg-black/35 backdrop-blur-md py-4 sm:py-5"
              >
                <span className="font-cormorant font-light text-3xl sm:text-5xl text-[#F4F1EA] tabular-nums">
                  {cell.value}
                </span>
                <span className="mt-1.5 font-montserrat text-[10px] tracking-[0.24em] uppercase text-[#A9A49A]">
                  {cell.label}
                </span>
              </div>
            ))}
          </div>

          {formattedPremiere && (
            <p className="font-montserrat font-light text-xs tracking-[0.12em] text-[#F4F1EA]/80">
              {formattedPremiere}
            </p>
          )}
          <p className="mt-1.5 font-montserrat font-light text-[10px] tracking-[0.18em] uppercase text-[#A9A49A]/70">
            {t.premiereHint}
          </p>
        </motion.section>

        <footer className="relative z-10 py-8 text-center font-montserrat text-[10px] tracking-[0.24em] uppercase text-[#A9A49A]/60">
          {t.madeBy}
        </footer>
      </main>
    );
  }

  /* ==========================================================================
     STATE 4: Archive Expired (unless returning from Stripe ?success=true)
     ========================================================================== */
  if (meta.is_expired && !paymentSuccess) {
    return (
      <main className="min-h-[100dvh] bg-[#0D0D0F] text-[#F4F1EA] relative flex flex-col justify-between overflow-hidden">
        {heroPoster && (
          <div className="absolute inset-0 z-0">
            <img
              src={heroPoster}
              alt=""
              className="w-full h-full object-cover scale-110 blur-2xl opacity-25"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0D0D0F]/75 via-[#0D0D0F]/80 to-[#0D0D0F]" />
          </div>
        )}

        <header className="relative z-20 flex items-center justify-between px-6 sm:px-10 py-6">
          <a
            href="https://kurginian.pro"
            className="font-cinzel text-[11px] sm:text-xs tracking-[0.28em] text-[#F4F1EA]/90 hover:text-[#D4AF37] transition-colors"
          >
            KURGINIAN.PRO
          </a>
          {renderLangSwitcher()}
        </header>

        <motion.section
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-12"
        >
          <div className="w-full max-w-2xl text-center">
            <span className="inline-block font-montserrat text-[10px] uppercase tracking-[0.3em] text-[#D4AF37] mb-4">
              {t.expiredMarker}
            </span>
            <h1 className="font-cormorant font-light text-4xl sm:text-6xl text-[#F4F1EA] mb-2">
              {meta.title}
            </h1>
            {meta.subtitle && (
              <p className="font-montserrat font-light text-xs tracking-[0.16em] text-[#A9A49A] mb-6">
                {meta.subtitle}
              </p>
            )}
            <p className="font-montserrat font-light text-sm text-[#A9A49A] max-w-lg mx-auto mb-8 leading-relaxed">
              {t.expiredSubtitle}
            </p>

            {/* Unified access summary */}
            <div className="mx-auto mb-8 max-w-md rounded-sm border border-white/[0.08] bg-black/35 backdrop-blur-md px-5 py-4 text-left">
              <p className="font-montserrat text-[10px] uppercase tracking-[0.22em] text-[#A9A49A] mb-3">
                {t.unifiedIncludesTitle}
              </p>
              <ul className="space-y-2 font-montserrat text-xs font-light text-[#F4F1EA]">
                <li className="flex items-center gap-2.5">
                  <CheckIcon className="w-3.5 h-3.5 text-[#D4AF37] flex-shrink-0" />
                  <span>{t.includeCinema}</span>
                </li>
                {meta.has_photo_gallery && (
                  <li className="flex items-center gap-2.5">
                    <CheckIcon className="w-3.5 h-3.5 text-[#D4AF37] flex-shrink-0" />
                    <span>{t.includeGallery(meta.photo_count)}</span>
                  </li>
                )}
              </ul>
            </div>

            {renderExtensionPlans()}
          </div>
        </motion.section>

        <footer className="relative z-10 py-8 text-center font-montserrat text-[10px] tracking-[0.24em] uppercase text-[#A9A49A]/60">
          {t.madeBy}
        </footer>

        <AnimatePresence>
          {toastMessage && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full border border-white/15 bg-[#16161A]/95 px-5 py-2.5 backdrop-blur-md font-montserrat text-xs font-light tracking-[0.08em] text-[#F4F1EA] shadow-2xl"
            >
              {toastMessage}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    );
  }

  /* ==========================================================================
     STATE 5: LUXURY EUROPEAN WEDDING CINEMA EXPERIENCE
     ========================================================================== */
  const mainFilm = cinemaV2.main_film;
  const hasMainFilmContent = Boolean(
    mainFilm?.stream_url?.trim() ||
      mainFilm?.has_4k_download ||
      mainFilm?.has_mobile_download
  );
  const showMainFilmSection =
    hasMainFilmContent || Boolean(cinemaV2.main_film_coming_soon);
  const mainFilmTitle = mainFilm?.title?.trim() || `${meta.title} — Le Film`;
  const mainFilmPoster = mainFilm?.poster_url || heroPoster;
  const mainMetaLine = [
    mainFilm?.meta_badge?.trim(),
    mainFilm?.duration?.trim() &&
    !(mainFilm?.meta_badge || '').includes(mainFilm.duration.trim())
      ? mainFilm.duration.trim()
      : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const customCoupleMsg = cinemaV2.couple_message_fr?.trim() || '';
  const coupleMessage =
    lang === 'fr'
      ? customCoupleMsg || t.defaultCoupleMessage
      : !customCoupleMsg || customCoupleMsg === DEFAULT_COUPLE_MESSAGE_FR
        ? t.defaultCoupleMessage
        : customCoupleMsg;

  const reels = Array.isArray(cinemaV2.reels) ? cinemaV2.reels : [];
  const hasReels = reels.length > 0;
  const reelsGridClass =
    reels.length === 1
      ? 'max-w-[360px] mx-auto grid grid-cols-1'
      : reels.length === 2
        ? 'max-w-[780px] mx-auto grid grid-cols-1 sm:grid-cols-2 gap-10 sm:gap-12'
        : 'max-w-[1120px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10';

  const visibleExtraFiles: CinemaExtraFile[] = cinemaV2.has_extra_files
    ? cinemaV2.requires_extra_secret
      ? unlockedExtraFiles ?? []
      : cinemaV2.extra_master_files || []
    : [];

  const showFullFilmComingSoon =
    !cinemaV2.has_extra_files && Boolean(cinemaV2.full_film_coming_soon);
  const showFullFilmSection =
    visibleExtraFiles.length > 0 || showFullFilmComingSoon;
  const fullFilmTitle = cinemaV2.full_film_title?.trim() || t.fullFilmTitle;
  const fullFilmSubtitle = cinemaV2.full_film_subtitle?.trim() || '';

  const defaultMainCtaLabel =
    lang === 'fr'
      ? cinemaV2.hero_cta_fr?.trim() || t.discoverFilm
      : t.discoverFilm;

  const heroCtaTarget: { id: string; label: string } | null = hasMainFilmContent
    ? { id: 'le-film', label: defaultMainCtaLabel }
    : hasReels
      ? { id: 'reels', label: t.discoverReels }
      : showFullFilmSection
        ? { id: 'full-film', label: t.accessFullFilm }
        : showMainFilmSection
          ? { id: 'le-film', label: defaultMainCtaLabel }
          : meta.has_photo_gallery
            ? { id: 'photo-gallery', label: t.openGallery }
            : null;

  const galleryCovers: CoverData[] =
    meta.covers_data && meta.covers_data.length > 0
      ? meta.covers_data.slice(0, 3)
      : (meta.covers || []).slice(0, 3).map((url) => ({ url, focus_x: 0.5, focus_y: 0.5 }));

  const shortExpiryLabel = formatShortExpiry(meta.expires_at, t.locale);
  const fullExpiryLabel = formatDateReadable(meta.expires_at, t.locale, false);

  return (
    <div className="min-h-[100svh] md:min-h-[100dvh] bg-[#0D0D0F] text-[#F4F1EA] selection:bg-[#D4AF37]/30 selection:text-[#F4F1EA]">
      {/* ====================================================================
          SECTION 1: HERO (min-h-[100svh] mobile-stable) + WEIGHTLESS TOP BAR
          ==================================================================== */}
      <section className="relative isolate min-h-[100svh] md:min-h-[100dvh] w-full flex flex-col justify-between overflow-hidden bg-[#0D0D0F]">
        {/* Background Media */}
        <div className="absolute -inset-x-[2px] -bottom-[2px] top-0 z-0 overflow-hidden bg-[#0D0D0F]">
          {cinemaV2.hero_loop_url ? (
            <video
              autoPlay
              muted
              loop
              playsInline
              poster={heroPoster || undefined}
              src={cinemaV2.hero_loop_url}
              style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
              className="w-full h-full object-cover opacity-80 transform-gpu"
            />
          ) : heroPoster ? (
            <motion.img
              src={heroPoster}
              alt={meta.title}
              initial={prefersReducedMotion ? false : { scale: 1.02 }}
              animate={prefersReducedMotion ? undefined : { scale: 1.08 }}
              transition={{ duration: 26, ease: 'linear', repeat: Infinity, repeatType: 'reverse' }}
              style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
              className="w-full h-full object-cover opacity-80 will-change-transform transform-gpu"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-b from-[#171619] to-[#0D0D0F]" />
          )}

          {/* Soft cinematic scrim ending in solid #0D0D0F across the bottom 8% + subpixel bleed */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-[2px] -bottom-[2px] top-0"
            style={{
              background:
                'linear-gradient(to bottom, rgba(0, 0, 0, 0.55) 0%, rgba(0, 0, 0, 0.18) 42%, rgba(13, 13, 15, 0.72) 76%, #0D0D0F 92%, #0D0D0F 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-[2px] -bottom-[2px] h-1 bg-[#0D0D0F]"
          />
        </div>

        {/* Weightless Top Bar */}
        <header className="relative z-30 flex items-center justify-between gap-3 px-5 sm:px-10 pt-5 sm:pt-7">
          <a
            href="https://kurginian.pro"
            className="font-cinzel text-[11px] sm:text-xs tracking-[0.28em] text-[#F4F1EA]/90 hover:text-[#D4AF37] transition-colors"
          >
            KURGINIAN.PRO
          </a>

          <div className="relative flex items-center gap-2 sm:gap-3">
            {shortExpiryLabel && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(10);
                    setExpiryDrawerOpen((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-black/35 px-3 py-1.5 backdrop-blur-md font-montserrat text-[10px] font-light tracking-[0.14em] text-[#F4F1EA]/85 hover:border-[#D4AF37]/50 hover:text-[#F4F1EA] transition-colors"
                >
                  <CalendarIcon className="w-3 h-3 text-[#D4AF37]/85" />
                  <span className="hidden sm:inline text-[#A9A49A]">{t.archiveUntil}</span>
                  <span>{shortExpiryLabel}</span>
                </button>

                <AnimatePresence>
                  {expiryDrawerOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.98 }}
                      transition={{ duration: 0.2 }}
                      className="absolute right-0 mt-2.5 w-72 sm:w-80 rounded-sm border border-white/[0.1] bg-[#141418]/95 p-5 backdrop-blur-xl shadow-[0_24px_60px_rgba(0,0,0,0.7)] text-left"
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <p className="font-montserrat text-[10px] uppercase tracking-[0.24em] text-[#D4AF37]">
                          {meta.has_photo_gallery
                            ? t.archiveDrawerTitleBoth
                            : t.archiveDrawerTitleCinema}
                        </p>
                        <button
                          type="button"
                          onClick={() => setExpiryDrawerOpen(false)}
                          aria-label={t.closeAria}
                          className="text-[#A9A49A] hover:text-[#F4F1EA] transition-colors"
                        >
                          <CloseIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="font-cormorant text-xl font-light text-[#F4F1EA] mb-2">
                        {t.archiveUntil} {fullExpiryLabel || shortExpiryLabel}
                      </p>
                      <p className="font-montserrat text-[11px] font-light leading-relaxed text-[#A9A49A] mb-4">
                        {meta.has_photo_gallery
                          ? t.archiveDrawerNoteBoth
                          : t.archiveDrawerNoteCinema}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(10);
                          setExpiryDrawerOpen(false);
                          setExtendModalOpen(true);
                        }}
                        className="w-full border border-[#D4AF37]/55 bg-[#D4AF37]/[0.1] py-2.5 font-montserrat text-[10px] uppercase tracking-[0.24em] text-[#F4F1EA] hover:bg-[#D4AF37]/20 transition-colors"
                      >
                        {t.extendCta}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {renderLangSwitcher()}
          </div>
        </header>

        {/* Hero Lower-Third Editorial Title */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.0, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 mt-auto flex flex-col items-center text-center px-6 pb-14 sm:pb-20 pt-24"
        >
          <h1 className="font-cormorant font-light text-4xl sm:text-6xl md:text-7xl tracking-[0.02em] leading-[1.06] text-[#F4F1EA] max-w-4xl">
            {meta.title}
          </h1>

          {meta.subtitle && (
            <p className="mt-4 font-montserrat font-light text-xs sm:text-sm tracking-[0.18em] text-[#A9A49A] max-w-xl">
              {meta.subtitle}
            </p>
          )}

          {heroCtaTarget && (
            <button
              type="button"
              onClick={() => scrollToSection(heroCtaTarget.id)}
              className="group mt-9 inline-flex items-center gap-3 rounded-full border border-[#F4F1EA]/25 bg-black/30 px-8 py-3.5 backdrop-blur-md font-montserrat text-[11px] font-normal uppercase tracking-[0.24em] text-[#F4F1EA] hover:border-[#D4AF37]/70 hover:text-[#D4AF37] transition-all duration-300"
            >
              <span>{heroCtaTarget.label}</span>
              <ChevronDownIcon className="w-3.5 h-3.5 text-[#D4AF37] transition-transform duration-300 group-hover:translate-y-0.5" />
            </button>
          )}
        </motion.div>
      </section>

      {/* ====================================================================
          SECTION 2: LE FILM (16:9, 4K) — Conditional / Coming Soon
          ==================================================================== */}
      {showMainFilmSection && (
        <section
          id="le-film"
          className="relative z-10 -mt-[2px] w-full bg-[#0D0D0F] scroll-mt-8 px-5 sm:px-8 pt-16 sm:pt-24 pb-20 sm:pb-28"
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-5xl mx-auto"
          >
            {hasMainFilmContent ? (
              <>
                <div className="text-center mb-10 sm:mb-12">
                  <p className="font-montserrat text-[10px] font-normal uppercase tracking-[0.32em] text-[#D4AF37]/85 mb-3">
                    {t.leFilmMarker}
                  </p>
                  <h2 className="font-cormorant font-light text-3xl sm:text-5xl tracking-[0.015em] text-[#F4F1EA]">
                    {mainFilmTitle}
                  </h2>
                  {mainMetaLine && (
                    <p className="mt-3 font-montserrat font-light text-[11px] sm:text-xs tracking-[0.2em] text-[#A9A49A]">
                      {mainMetaLine}
                    </p>
                  )}
                </div>

                {/* Custom 16:9 Cinema Frame (Player or Clean Poster without Play) */}
                {(mainFilm?.stream_url?.trim() || mainFilmPoster) && (
                  <div className="relative aspect-video w-full overflow-hidden rounded-sm border border-white/[0.08] bg-[#131316] shadow-[0_32px_90px_rgba(0,0,0,0.65)]">
                    {mainFilm?.stream_url?.trim() ? (
                      <>
                        <video
                          ref={(el) => {
                            videoRefs.current['main_film'] = el;
                          }}
                          src={mainFilm.stream_url}
                          poster={mainFilmPoster || undefined}
                          controls={Boolean(activePlayers['main_film'])}
                          playsInline
                          preload="metadata"
                          onPlay={() => pauseOtherVideos('main_film')}
                          className="w-full h-full object-contain bg-black"
                        />

                        {!activePlayers['main_film'] && (
                          <button
                            type="button"
                            onClick={() => handleStartVideo('main_film')}
                            aria-label={t.playAria}
                            className="group absolute inset-0 z-10 flex items-center justify-center bg-black/25 hover:bg-black/15 transition-colors duration-500"
                          >
                            {mainFilmPoster && (
                              <img
                                src={mainFilmPoster}
                                alt={mainFilmTitle}
                                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                              />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/15 to-black/25" />
                            <span className="relative z-10 flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-full border border-[#F4F1EA]/35 bg-black/35 text-[#F4F1EA] backdrop-blur-md transition-all duration-300 group-hover:scale-105 group-hover:border-[#D4AF37]/80 group-hover:text-[#D4AF37]">
                              <PlayIcon className="w-6 h-6 sm:w-7 sm:h-7 ml-1" />
                            </span>
                          </button>
                        )}
                      </>
                    ) : (
                      <img
                        src={mainFilmPoster}
                        alt={mainFilmTitle}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                )}

                {/* Main Film Download Controls */}
                {(mainFilm?.has_4k_download || mainFilm?.has_mobile_download) && (
                  <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5 sm:gap-4">
                    {mainFilm.has_4k_download && (
                      <button
                        type="button"
                        disabled={downloadingKey !== null}
                        onClick={() => handleDownload('main_4k', 'main_4k')}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-3 rounded-sm border border-[#D4AF37]/55 bg-[#D4AF37]/[0.1] px-8 py-3.5 font-montserrat text-[11px] font-normal uppercase tracking-[0.22em] text-[#F4F1EA] hover:bg-[#D4AF37]/[0.18] hover:border-[#D4AF37] transition-all disabled:opacity-55"
                      >
                        {downloadingKey === 'main_4k' ? (
                          <>
                            <SpinnerIcon className="w-4 h-4 text-[#D4AF37]" />
                            <span>{t.preparingDownload}</span>
                          </>
                        ) : (
                          <>
                            <DownloadIcon className="w-4 h-4 text-[#D4AF37]" />
                            <span>{t.download4k}</span>
                          </>
                        )}
                      </button>
                    )}

                    {mainFilm.has_mobile_download && (
                      <button
                        type="button"
                        disabled={downloadingKey !== null}
                        onClick={() => handleDownload('main_mobile', 'main_mobile')}
                        className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-sm border border-white/[0.1] bg-white/[0.02] px-7 py-3.5 font-montserrat text-[11px] font-light uppercase tracking-[0.2em] text-[#A9A49A] hover:border-white/25 hover:text-[#F4F1EA] transition-all disabled:opacity-55"
                      >
                        {downloadingKey === 'main_mobile' ? (
                          <>
                            <SpinnerIcon className="w-4 h-4" />
                            <span>{t.preparingDownload}</span>
                          </>
                        ) : (
                          <>
                            <DownloadIcon className="w-4 h-4" />
                            <span>{t.downloadMobile}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : (
              /* Restrained Coming Soon status card for Le Film */
              <div className="max-w-2xl mx-auto rounded-sm border border-white/[0.08] bg-white/[0.015] px-6 sm:px-10 py-10 sm:py-12 text-center">
                <div className="mx-auto mb-5 flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.1] bg-black/30 text-[#D4AF37]/80">
                  <ClockIcon className="w-4 h-4" />
                </div>
                <p className="font-montserrat text-[10px] font-normal uppercase tracking-[0.32em] text-[#D4AF37]/80 mb-2.5">
                  {t.leFilmMarker}
                </p>
                <h2 className="font-cormorant font-light text-2xl sm:text-3xl text-[#F4F1EA] mb-3">
                  {mainFilm?.title?.trim() || t.mainFilmComingSoonTitle}
                </h2>
                <p className="font-montserrat font-light text-xs sm:text-sm tracking-[0.04em] text-[#A9A49A] leading-relaxed">
                  {t.mainFilmComingSoonDesc}
                </p>
              </div>
            )}
          </motion.div>
        </section>
      )}

      {/* ====================================================================
          SECTION 3: VERTICAL REELS (9:16)
          ==================================================================== */}
      {hasReels && (
        <section
          id="reels"
          className={`scroll-mt-8 px-5 sm:px-8 py-16 sm:py-24 ${
            showMainFilmSection
              ? 'border-t border-white/[0.06]'
              : 'relative z-10 -mt-[2px] bg-[#0D0D0F]'
          }`}
        >
          <div className="max-w-6xl mx-auto">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              className="text-center mb-12 sm:mb-16"
            >
              <p className="font-montserrat text-[10px] font-normal uppercase tracking-[0.32em] text-[#D4AF37]/85 mb-3">
                {t.reelsMarker}
              </p>
              <h2 className="font-cormorant font-light text-3xl sm:text-5xl text-[#F4F1EA]">
                {t.reelsTitle}
              </h2>
              <p className="mt-2.5 font-cormorant italic font-light text-lg sm:text-xl text-[#A9A49A]">
                {t.reelsSubtitle}
              </p>
            </motion.div>

            <div className={reelsGridClass}>
              {reels.map((reel, index) => {
                const playerKey = `reel:${reel.id || index}`;
                const dlKey = `reel:${reel.id}`;
                const isPlaying = Boolean(activePlayers[playerKey]);

                return (
                  <motion.article
                    key={reel.id || index}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{
                      duration: 0.75,
                      delay: prefersReducedMotion ? 0 : Math.min(index * 0.1, 0.3),
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="flex flex-col"
                  >
                    {/* 9:16 Vertical Frame */}
                    <div className="relative aspect-[9/16] w-full overflow-hidden rounded-sm border border-white/[0.08] bg-[#131316] shadow-[0_24px_70px_rgba(0,0,0,0.55)]">
                      {reel.stream_url ? (
                        <>
                          <video
                            ref={(el) => {
                              videoRefs.current[playerKey] = el;
                            }}
                            src={reel.stream_url}
                            poster={reel.poster_url || undefined}
                            controls={isPlaying}
                            playsInline
                            preload="metadata"
                            onPlay={() => pauseOtherVideos(playerKey)}
                            className="w-full h-full object-cover bg-black"
                          />

                          {!isPlaying && (
                            <button
                              type="button"
                              onClick={() => handleStartVideo(playerKey)}
                              aria-label={`${t.playAria}: ${reel.title}`}
                              className="group absolute inset-0 z-10 flex items-center justify-center bg-black/20 hover:bg-black/10 transition-colors duration-500"
                            >
                              {reel.poster_url && (
                                <img
                                  src={reel.poster_url}
                                  alt={reel.title}
                                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                                />
                              )}
                              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />
                              <span className="relative z-10 flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border border-[#F4F1EA]/35 bg-black/35 text-[#F4F1EA] backdrop-blur-md transition-all duration-300 group-hover:scale-105 group-hover:border-[#D4AF37]/80 group-hover:text-[#D4AF37]">
                                <PlayIcon className="w-5 h-5 sm:w-6 sm:h-6 ml-0.5" />
                              </span>
                              {reel.duration && (
                                <span className="absolute bottom-3.5 right-3.5 z-10 rounded-full border border-white/15 bg-black/50 px-2.5 py-0.5 backdrop-blur-md font-montserrat text-[10px] font-light tracking-[0.16em] text-[#F4F1EA]/90 tabular-nums">
                                  {reel.duration}
                                </span>
                              )}
                            </button>
                          )}
                        </>
                      ) : (
                        reel.poster_url && (
                          <img
                            src={reel.poster_url}
                            alt={reel.title}
                            className="w-full h-full object-cover"
                          />
                        )
                      )}
                    </div>

                    {/* Editorial Reel Caption & Download */}
                    <div className="mt-5 flex flex-col items-center text-center px-1">
                      {reel.format_label && (
                        <span className="font-montserrat text-[10px] font-light tracking-[0.2em] text-[#A9A49A]/70 mb-1.5">
                          {reel.format_label}
                        </span>
                      )}
                      <h3 className="font-cormorant font-light text-2xl sm:text-[28px] leading-snug text-[#F4F1EA]">
                        {reel.title}
                      </h3>
                      {reel.caption && (
                        <p className="mt-1.5 font-cormorant italic font-light text-base sm:text-lg text-[#A9A49A] leading-relaxed max-w-xs">
                          {reel.caption}
                        </p>
                      )}
                      {reel.has_download && (
                        <button
                          type="button"
                          disabled={downloadingKey !== null}
                          onClick={() => handleDownload(dlKey, 'reel', reel.id)}
                          className="mt-5 inline-flex items-center justify-center gap-2.5 rounded-sm border border-white/[0.11] bg-white/[0.02] px-6 py-2.5 font-montserrat text-[10px] font-normal uppercase tracking-[0.22em] text-[#F4F1EA]/90 hover:border-[#D4AF37]/60 hover:text-[#D4AF37] transition-all disabled:opacity-55"
                        >
                          {downloadingKey === dlKey ? (
                            <>
                              <SpinnerIcon className="w-3.5 h-3.5 text-[#D4AF37]" />
                              <span>{t.preparingDownload}</span>
                            </>
                          ) : (
                            <>
                              <DownloadIcon className="w-3.5 h-3.5 text-[#D4AF37]/90" />
                              <span>{t.downloadReel}</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ====================================================================
          SECTION 3.5: LE FILM COMPLET / EXTRA MASTER FILES (Conditional / Coming Soon)
          ==================================================================== */}
      {showFullFilmSection && (
        <section
          id="full-film"
          className={`scroll-mt-8 px-5 sm:px-8 py-16 sm:py-24 ${
            showMainFilmSection || hasReels
              ? 'border-t border-white/[0.06]'
              : 'relative z-10 -mt-[2px] bg-[#0D0D0F]'
          }`}
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-3xl mx-auto"
          >
            {visibleExtraFiles.length > 0 ? (
              <>
                <div className="text-center mb-10 sm:mb-12">
                  <p className="font-montserrat text-[10px] font-normal uppercase tracking-[0.32em] text-[#D4AF37]/85 mb-3">
                    {t.extraMarker}
                  </p>
                  <h2 className="font-cormorant font-light text-3xl sm:text-5xl text-[#F4F1EA]">
                    {fullFilmTitle}
                  </h2>
                  {fullFilmSubtitle && (
                    <p className="mt-2.5 font-cormorant italic font-light text-lg sm:text-xl text-[#A9A49A]">
                      {fullFilmSubtitle}
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  {visibleExtraFiles.map((file) => {
                    const dlKey = `extra:${file.id}`;
                    const quality = (file.quality || '').trim();
                    const subtitle = (file.subtitle || '').trim();
                    const is4kQuality = /4k/i.test(quality);

                    return (
                      <div
                        key={file.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-sm border border-white/[0.08] bg-white/[0.018] px-5 sm:px-7 py-5 hover:border-white/[0.15] transition-colors"
                      >
                        <div className="min-w-0 text-left">
                          <div className="flex flex-wrap items-center gap-2.5">
                            {quality && (
                              <span
                                className={`inline-flex items-center rounded-sm border px-2 py-0.5 font-montserrat text-[10px] uppercase tracking-[0.18em] ${
                                  is4kQuality
                                    ? 'border-[#D4AF37]/55 bg-[#D4AF37]/[0.08] text-[#D4AF37] font-medium'
                                    : 'border-white/20 bg-white/[0.03] text-[#F4F1EA]/85 font-light'
                                }`}
                              >
                                {quality}
                              </span>
                            )}
                            <span className="font-cormorant font-light text-xl sm:text-2xl text-[#F4F1EA] leading-snug">
                              {file.label}
                            </span>
                          </div>
                          {subtitle && (
                            <p className="mt-1.5 font-montserrat font-light text-xs tracking-[0.06em] text-[#A9A49A]">
                              {subtitle}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={downloadingKey !== null}
                          onClick={() => handleDownload(dlKey, 'extra', file.id, extraSecret)}
                          className={`w-full sm:w-auto flex-shrink-0 inline-flex items-center justify-center gap-2.5 rounded-sm border px-6 py-3 font-montserrat text-[10px] uppercase tracking-[0.22em] transition-all disabled:opacity-55 ${
                            is4kQuality
                              ? 'border-[#D4AF37]/55 bg-[#D4AF37]/[0.1] text-[#F4F1EA] hover:bg-[#D4AF37]/[0.18] hover:border-[#D4AF37]'
                              : 'border-white/[0.12] bg-white/[0.02] text-[#F4F1EA]/90 hover:border-[#D4AF37]/60 hover:text-[#D4AF37]'
                          }`}
                        >
                          {downloadingKey === dlKey ? (
                            <>
                              <SpinnerIcon className="w-3.5 h-3.5 text-[#D4AF37]" />
                              <span>{t.preparingDownload}</span>
                            </>
                          ) : (
                            <>
                              <DownloadIcon className="w-3.5 h-3.5 text-[#D4AF37]" />
                              <span>{t.downloadFile}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              /* Restrained Coming Soon card for Le Film Complet */
              <div className="max-w-2xl mx-auto rounded-sm border border-white/[0.08] bg-white/[0.015] px-6 sm:px-10 py-10 sm:py-12 text-center">
                <div className="mx-auto mb-5 flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.1] bg-black/30 text-[#D4AF37]/80">
                  <ClockIcon className="w-4 h-4" />
                </div>
                <p className="font-montserrat text-[10px] font-normal uppercase tracking-[0.32em] text-[#D4AF37]/80 mb-2.5">
                  {t.extraMarker}
                </p>
                <h2 className="font-cormorant font-light text-2xl sm:text-3xl text-[#F4F1EA] mb-2">
                  {fullFilmTitle}
                </h2>
                {fullFilmSubtitle && (
                  <p className="mb-3 font-cormorant italic font-light text-base sm:text-lg text-[#A9A49A]/90">
                    {fullFilmSubtitle}
                  </p>
                )}
                <p className="font-montserrat font-light text-xs sm:text-sm tracking-[0.04em] text-[#A9A49A] leading-relaxed">
                  {t.fullFilmComingSoonDesc}
                </p>
              </div>
            )}
          </motion.div>
        </section>
      )}

      {/* ====================================================================
          SECTION 4: VOTRE GALERIE PHOTO (Conditional Bridge)
          ==================================================================== */}
      {meta.has_photo_gallery && (
        <section
          id="photo-gallery"
          className={`scroll-mt-8 px-5 sm:px-8 py-16 sm:py-24 ${
            showMainFilmSection || hasReels || showFullFilmSection
              ? 'border-t border-white/[0.06]'
              : ''
          }`}
        >
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-3xl mx-auto rounded-sm border border-white/[0.08] bg-white/[0.018] px-6 sm:px-12 py-12 sm:py-14 text-center"
          >
            {/* Compact Editorial 3-Cover Fan */}
            {galleryCovers.length > 0 && (
              <div className="relative mx-auto mb-10 flex h-36 sm:h-44 w-64 sm:w-80 items-center justify-center">
                {galleryCovers.map((cover, idx) => {
                  const total = galleryCovers.length;
                  const offset = total === 1 ? 0 : idx - (total - 1) / 2;
                  const rotateDeg = offset * 7;
                  const translateX = offset * 48;
                  const translateY = Math.abs(offset) * 8;
                  const zIndex = idx === 1 || total === 1 ? 20 : 10;

                  return (
                    <div
                      key={`${cover.url}-${idx}`}
                      style={{
                        transform: `translateX(${translateX}px) translateY(${translateY}px) rotate(${rotateDeg}deg)`,
                        zIndex,
                      }}
                      className="absolute h-32 w-24 sm:h-40 sm:w-28 overflow-hidden rounded-sm border border-white/15 bg-[#151518] shadow-[0_14px_34px_rgba(0,0,0,0.65)] transition-transform duration-500"
                    >
                      <img
                        src={cover.url}
                        alt=""
                        style={{
                          objectPosition: `${Math.round((cover.focus_x ?? 0.5) * 100)}% ${Math.round((cover.focus_y ?? 0.5) * 100)}%`,
                        }}
                        className="h-full w-full object-cover"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            <p className="font-montserrat text-[10px] font-normal uppercase tracking-[0.32em] text-[#D4AF37]/85 mb-3">
              {t.galleryMarker}
            </p>
            <h2 className="font-cormorant font-light text-3xl sm:text-4xl text-[#F4F1EA]">
              {t.galleryTitle}
            </h2>
            <p className="mt-3 font-montserrat font-light text-xs sm:text-sm tracking-[0.06em] text-[#A9A49A]">
              {t.galleryPhotosMeta(meta.photo_count)}
            </p>
            {fullExpiryLabel && (
              <p className="mt-1.5 font-montserrat font-light text-[11px] tracking-[0.12em] text-[#A9A49A]/70">
                {t.archiveUntil} {fullExpiryLabel}
              </p>
            )}

            <a
              href={galleryHref}
              onClick={() => triggerHaptic(10)}
              className="mt-8 inline-flex items-center gap-3 rounded-sm border border-[#F4F1EA]/20 bg-white/[0.03] px-8 py-3.5 font-montserrat text-[11px] font-normal uppercase tracking-[0.24em] text-[#F4F1EA] hover:border-[#D4AF37]/70 hover:text-[#D4AF37] transition-all"
            >
              <span>{t.openGallery}</span>
              <ArrowUpRightIcon className="w-4 h-4 text-[#D4AF37]" />
            </a>
          </motion.div>
        </section>
      )}

      {/* ====================================================================
          SECTION 5: FINALE & FOOTER
          ==================================================================== */}
      <footer className="px-5 sm:px-8 pt-16 sm:pt-24 pb-12 border-t border-white/[0.06]">
        <div className="max-w-3xl mx-auto text-center">
          <div className="mx-auto mb-8 h-px w-12 bg-[#D4AF37]/45" />

          <p className="font-cormorant italic font-light text-2xl sm:text-3xl leading-relaxed text-[#F4F1EA]/90 max-w-2xl mx-auto">
            {coupleMessage}
          </p>

          <button
            type="button"
            onClick={handleShare}
            className="mt-9 inline-flex items-center gap-2.5 rounded-full border border-white/[0.12] bg-white/[0.02] px-7 py-3 font-montserrat text-[10px] font-normal uppercase tracking-[0.24em] text-[#F4F1EA]/85 hover:border-[#D4AF37]/60 hover:text-[#D4AF37] transition-colors"
          >
            <ShareIcon className="w-3.5 h-3.5 text-[#D4AF37]/90" />
            <span>{t.sharePage}</span>
          </button>

          <div className="mt-16 pt-8 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-4">
            <a
              href="https://kurginian.pro"
              className="font-cinzel text-[10px] tracking-[0.28em] text-[#A9A49A] hover:text-[#D4AF37] transition-colors"
            >
              {t.madeBy}
            </a>

            <div className="flex items-center gap-5">
              <a
                href="https://kurginian.pro"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="KURGINIAN.PRO Website"
                className="inline-flex items-center gap-1.5 font-montserrat text-[10px] font-light tracking-[0.2em] uppercase text-[#A9A49A] hover:text-[#F4F1EA] transition-colors"
              >
                <GlobeIcon className="w-3.5 h-3.5" />
                <span>kurginian.pro</span>
              </a>
              <a
                href="https://www.instagram.com/hdart26"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram @hdart26"
                className="inline-flex items-center gap-1.5 font-montserrat text-[10px] font-light tracking-[0.2em] uppercase text-[#A9A49A] hover:text-[#F4F1EA] transition-colors"
              >
                <InstagramIcon className="w-3.5 h-3.5" />
                <span>@hdart26</span>
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* ====================================================================
          STRIPE EXTENSION MODAL
          ==================================================================== */}
      <AnimatePresence>
        {extendModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            onClick={() => setExtendModalOpen(false)}
          >
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-2xl rounded-sm border border-white/[0.1] bg-[#131317] p-6 sm:p-9 shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
            >
              <button
                type="button"
                onClick={() => setExtendModalOpen(false)}
                aria-label={t.closeAria}
                className="absolute top-5 right-5 text-[#A9A49A] hover:text-[#F4F1EA] transition-colors"
              >
                <CloseIcon className="w-4 h-4" />
              </button>

              <div className="text-center mb-7">
                <p className="font-montserrat text-[10px] uppercase tracking-[0.28em] text-[#D4AF37] mb-2">
                  KURGINIAN.PRO
                </p>
                <h3 className="font-cormorant font-light text-3xl sm:text-4xl text-[#F4F1EA] mb-2">
                  {t.extendModalTitle}
                </h3>
                <p className="font-montserrat font-light text-xs sm:text-sm text-[#A9A49A] max-w-md mx-auto leading-relaxed">
                  {t.extendModalDesc}
                </p>
              </div>

              <div className="mb-7 rounded-sm border border-white/[0.07] bg-white/[0.02] px-4 py-3.5">
                <ul className="flex flex-col sm:flex-row sm:items-center sm:justify-center gap-2 sm:gap-6 font-montserrat text-xs font-light text-[#F4F1EA]/90">
                  <li className="flex items-center gap-2">
                    <CheckIcon className="w-3.5 h-3.5 text-[#D4AF37] flex-shrink-0" />
                    <span>{t.includeCinema}</span>
                  </li>
                  {meta.has_photo_gallery && (
                    <li className="flex items-center gap-2">
                      <CheckIcon className="w-3.5 h-3.5 text-[#D4AF37] flex-shrink-0" />
                      <span>{t.includeGallery(meta.photo_count)}</span>
                    </li>
                  )}
                </ul>
              </div>

              {renderExtensionPlans()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ====================================================================
          STRIPE PAYMENT SUCCESS MODAL (?success=true)
          ==================================================================== */}
      <AnimatePresence>
        {paymentSuccess && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            onClick={() => setPaymentSuccess(false)}
          >
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.3 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-md rounded-sm border border-[#D4AF37]/45 bg-[#141311] p-8 text-center shadow-[0_28px_80px_rgba(212,175,55,0.14)]"
            >
              <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-[#D4AF37]/50 bg-[#D4AF37]/10 text-[#D4AF37]">
                <CheckIcon className="w-5 h-5" />
              </div>
              <h3 className="font-cormorant font-light text-3xl text-[#F4F1EA] mb-3">
                {t.successTitle}
              </h3>
              <p className="font-montserrat font-light text-xs sm:text-sm text-[#A9A49A] leading-relaxed mb-7">
                {t.successDesc}
              </p>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(10);
                  setPaymentSuccess(false);
                }}
                className="w-full border border-[#D4AF37]/60 bg-[#D4AF37]/15 py-3 font-montserrat text-[10px] uppercase tracking-[0.26em] text-[#F4F1EA] hover:bg-[#D4AF37]/25 transition-colors"
              >
                {t.successContinue}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ====================================================================
          SUBTLE TOAST (Link copied / Download error)
          ==================================================================== */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full border border-white/15 bg-[#16161A]/95 px-5 py-2.5 backdrop-blur-md font-montserrat text-xs font-light tracking-[0.1em] text-[#F4F1EA] shadow-2xl"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
