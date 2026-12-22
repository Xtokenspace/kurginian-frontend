'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

// ==============================================================================
// TYPES (1-to-1 with routers/cinema.py)
// ==============================================================================
export interface CinemaMainFilmConfig {
  title: string;
  meta_badge: string;
  duration: string;
  poster_url: string;
  stream_url: string;
  download_4k_source: 'yandex' | 'r2' | '';
  download_4k_file: string;
  download_4k_name: string;
  download_mobile_r2_key: string;
  download_mobile_name: string;
}

export interface CinemaReelConfig {
  id: string;
  title: string;
  caption: string;
  duration: string;
  format_label: string;
  poster_url: string;
  stream_url: string;
  download_source: 'r2' | 'yandex' | '';
  download_file: string;
  download_name: string;
}

export interface CinemaExtraMasterFileConfig {
  id: string;
  label: string;
  quality: string;
  subtitle: string;
  source: 'yandex' | 'r2';
  file: string;
  download_name: string;
}

export interface CinemaV2Config {
  enabled: boolean;
  default_lang: 'fr' | 'en' | 'ru';
  hero_poster_url: string;
  hero_loop_url: string;
  hero_cta_fr: string;
  couple_message_fr: string;
  premiere_at: string;
  yandex_public_url: string;
  main_film_coming_soon: boolean;
  full_film_coming_soon: boolean;
  full_film_title: string;
  full_film_subtitle: string;
  main_film: CinemaMainFilmConfig;
  reels: CinemaReelConfig[];
  extra_master_files: CinemaExtraMasterFileConfig[];
  extra_files_secret: string;
}

interface YandexFileEntry {
  name: string;
  size: number;
  size_human: string;
  mime_type: string;
}

interface YandexFilesResponse {
  status: 'success' | 'not_found';
  source_mode: string;
  folder_path: string;
  files: YandexFileEntry[];
  message?: string;
}

interface UploadAssetResponse {
  status: 'success';
  url: string;
  r2_key: string;
  size_bytes: number;
}

export interface StudioCinemaPanelProps {
  slug: string;
  eventTitle: string;
  eventSubtitle: string;
  projectExpiry: string | null;
  photoCount: number;
  onTitleSubtitleSync: (title: string, subtitle: string) => void;
  onQuickExtend2Months: () => void | Promise<void>;
  onCinemaStatusChange?: (info: { enabled: boolean; cinemaUrl: string }) => void;
}

export interface CreateCinemaProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (slug: string) => void;
}

// ==============================================================================
// CONSTANTS & HELPERS
// ==============================================================================
const MAX_UPLOAD_BYTES = 95 * 1024 * 1024;
const SLUG_REGEX = /^[A-Za-z0-9._-]+$/;
const RESERVED_SLUGS = new Set([
  'global_orders',
  '3d_catalog',
  'accounting',
  'studio_releases',
]);

function getApiUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';
}

function getAdminPassword(): string {
  if (typeof window === 'undefined') return '';
  return sessionStorage.getItem('super_admin_pwd') || '';
}

function generateShortId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 8)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  return `${prefix}_${rand}`;
}

function defaultCinemaConfig(mainTitle = ''): CinemaV2Config {
  return {
    enabled: false,
    default_lang: 'fr',
    hero_poster_url: '',
    hero_loop_url: '',
    hero_cta_fr: 'Découvrir le film',
    couple_message_fr: 'Merci pour votre confiance et pour ces instants inoubliables.',
    premiere_at: '',
    yandex_public_url: '',
    main_film_coming_soon: false,
    full_film_coming_soon: false,
    full_film_title: '',
    full_film_subtitle: '',
    main_film: {
      title: mainTitle,
      meta_badge: '16:9 · 4K · 50p',
      duration: '',
      poster_url: '',
      stream_url: '',
      download_4k_source: 'yandex',
      download_4k_file: '',
      download_4k_name: '',
      download_mobile_r2_key: '',
      download_mobile_name: '',
    },
    reels: [],
    extra_master_files: [],
    extra_files_secret: '',
  };
}

function normalizeConfigFromServer(raw: Partial<CinemaV2Config> | undefined | null): CinemaV2Config {
  const base = defaultCinemaConfig();
  if (!raw || typeof raw !== 'object') return base;

  const lang = raw.default_lang === 'en' || raw.default_lang === 'ru' ? raw.default_lang : 'fr';
  const mf = raw.main_film || base.main_film;
  const dl4kSrc =
    mf.download_4k_source === 'yandex' || mf.download_4k_source === 'r2' || mf.download_4k_source === ''
      ? mf.download_4k_source
      : 'yandex';

  const reels: CinemaReelConfig[] = Array.isArray(raw.reels)
    ? raw.reels.map((r, idx) => ({
        id: (r?.id || '').trim() || generateShortId(`reel${idx + 1}`),
        title: r?.title || '',
        caption: r?.caption || '',
        duration: r?.duration || '',
        format_label: r?.format_label || '9:16 · 1080×1920',
        poster_url: r?.poster_url || '',
        stream_url: r?.stream_url || '',
        download_source:
          r?.download_source === 'r2' || r?.download_source === 'yandex' || r?.download_source === ''
            ? r.download_source
            : 'r2',
        download_file: r?.download_file || '',
        download_name: r?.download_name || '',
      }))
    : [];

  const extras: CinemaExtraMasterFileConfig[] = Array.isArray(raw.extra_master_files)
    ? raw.extra_master_files.map((item, idx) => ({
        id: (item?.id || '').trim() || generateShortId(`extra${idx + 1}`),
        label: item?.label || '',
        quality: item?.quality || '',
        subtitle: item?.subtitle || '',
        source: item?.source === 'r2' ? 'r2' : 'yandex',
        file: item?.file || '',
        download_name: item?.download_name || '',
      }))
    : [];

  return {
    enabled: Boolean(raw.enabled),
    default_lang: lang,
    hero_poster_url: raw.hero_poster_url || '',
    hero_loop_url: raw.hero_loop_url || '',
    hero_cta_fr: raw.hero_cta_fr ?? base.hero_cta_fr,
    couple_message_fr: raw.couple_message_fr ?? base.couple_message_fr,
    premiere_at: raw.premiere_at || '',
    yandex_public_url: raw.yandex_public_url || '',
    main_film_coming_soon: Boolean(raw.main_film_coming_soon),
    full_film_coming_soon: Boolean(raw.full_film_coming_soon),
    full_film_title: raw.full_film_title || '',
    full_film_subtitle: raw.full_film_subtitle || '',
    main_film: {
      title: mf.title || '',
      meta_badge: mf.meta_badge || base.main_film.meta_badge,
      duration: mf.duration || '',
      poster_url: mf.poster_url || '',
      stream_url: mf.stream_url || '',
      download_4k_source: dl4kSrc,
      download_4k_file: mf.download_4k_file || '',
      download_4k_name: mf.download_4k_name || '',
      download_mobile_r2_key: mf.download_mobile_r2_key || '',
      download_mobile_name: mf.download_mobile_name || '',
    },
    reels,
    extra_master_files: extras,
    extra_files_secret: raw.extra_files_secret || '',
  };
}

function toDatetimeLocalValue(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/);
  return match ? match[1] : trimmed;
}

function extractR2KeyFromUrl(url: string, slug: string): string | null {
  const trimmed = (url || '').trim();
  if (!trimmed || !slug) return null;
  if (trimmed.startsWith(`${slug}/`)) {
    return trimmed.split(/[?#]/)[0];
  }
  try {
    const parsed = new URL(trimmed);
    const cleanedPath = decodeURIComponent(parsed.pathname).replace(/^\/+/, '');
    if (cleanedPath.startsWith(`${slug}/`)) {
      return cleanedPath;
    }
    const marker = `/${slug}/`;
    const idx = parsed.pathname.indexOf(marker);
    if (idx >= 0) {
      return decodeURIComponent(parsed.pathname.slice(idx + 1));
    }
  } catch {
    const idx = trimmed.indexOf(`${slug}/`);
    if (idx >= 0) {
      return trimmed.slice(idx).split(/[?#]/)[0];
    }
  }
  return null;
}

function basenameFromPath(path: string): string {
  const cleaned = (path || '').split(/[?#]/)[0];
  const parts = cleaned.split('/');
  return parts[parts.length - 1] || '';
}

function buildSafeDownloadName(originalFileName: string, fallback: string): string {
  const base = originalFileName.replace(/\\/g, '/').split('/').pop() || '';
  const cleaned = base.replace(/[\r\n\x00"]/g, '').trim();
  return cleaned || fallback;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function formatDateForFrenchMessage(rawExpiry: string | null, isoFallback: string | null): string {
  if (rawExpiry && rawExpiry !== 'Загрузка...' && rawExpiry !== 'Не задано') {
    return rawExpiry;
  }
  if (isoFallback) {
    const d = new Date(isoFallback);
    if (!Number.isNaN(d.getTime())) {
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yyyy = d.getFullYear();
      return `${dd}.${mm}.${yyyy}`;
    }
  }
  return '';
}

// ==============================================================================
// MONOCHROME SVG ICONS (STRICT NO-EMOJI STANDARD)
// ==============================================================================
function SpinnerIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <span
      className={`inline-block border-2 border-current border-t-transparent rounded-full animate-spin ${className}`}
      aria-hidden="true"
    />
  );
}

function FilmIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3.375 19.5h17.25m-17.25 0a1.125 1.125 0 01-1.125-1.125M3.375 19.5h1.5C5.496 19.5 6 18.996 6 18.375m-3.75 0V5.625m0 12.75v-1.5c0-.621.504-1.125 1.125-1.125m18.375 2.625V5.625m0 12.75c0 .621-.504 1.125-1.125 1.125m1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125m0 3.75h-1.5A1.125 1.125 0 0118 18.375M20.625 4.5H3.375m17.25 0c.621 0 1.125.504 1.125 1.125M20.625 4.5h-1.5C18.504 4.5 18 5.004 18 5.625m3.75 0v1.5c0 .621-.504 1.125-1.125 1.125M3.375 4.5c-.621 0-1.125.504-1.125 1.125M3.375 4.5h1.5C5.496 4.5 6 5.004 6 5.625m-3.75 0v1.5c0 .621.504 1.125 1.125 1.125m0 0h1.5m-1.5 0c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125m1.5-3.75C5.496 8.25 6 7.746 6 7.125v-1.5M4.875 8.25C5.496 8.25 6 8.754 6 9.375v1.5m0-5.25v5.25m0-5.25C6 5.004 6.504 4.5 7.125 4.5h9.75c.621 0 1.125.504 1.125 1.125m1.125 2.625h1.5m-1.5 0A1.125 1.125 0 0118 7.125v-1.5m1.5 2.625c-.621 0-1.125.504-1.125 1.125v1.5m2.625-4.5c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125M18 5.625v5.25m0-5.25C18 5.004 18.504 4.5 19.125 4.5H20.625"
      />
    </svg>
  );
}

function UploadIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
    </svg>
  );
}

function CloudIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15a4.5 4.5 0 004.5 4.5H18a3.75 3.75 0 001.332-7.257 3 3 0 00-3.758-3.848 5.25 5.25 0 00-10.233 2.33A4.502 4.502 0 002.25 15z" />
    </svg>
  );
}

function CopyIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" />
    </svg>
  );
}

function CheckIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
    </svg>
  );
}

function ExternalLinkIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
    </svg>
  );
}

function PlusIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
    </svg>
  );
}

function TrashIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
    </svg>
  );
}

function ChevronIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
    </svg>
  );
}

function ArrowUpIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 15.75l7.5-7.5 7.5 7.5" />
    </svg>
  );
}

function ArrowDownIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
    </svg>
  );
}

function CloseIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

function MessageIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
    </svg>
  );
}

// ==============================================================================
// REUSABLE FILE UPLOAD TRIGGER BUTTON
// ==============================================================================
interface AssetUploadButtonProps {
  label: string;
  accept: string;
  isUploading: boolean;
  disabled?: boolean;
  onSelectFile: (file: File) => void;
}

function AssetUploadButton({
  label,
  accept,
  isUploading,
  disabled = false,
  onSelectFile,
}: AssetUploadButtonProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = '';
          if (picked) onSelectFile(picked);
        }}
      />
      <button
        type="button"
        disabled={disabled || isUploading}
        onClick={() => inputRef.current?.click()}
        className="shrink-0 px-3 py-2.5 bg-white/5 hover:bg-lux-gold hover:text-black border border-white/15 hover:border-lux-gold text-[10px] font-bold uppercase tracking-widest text-gray-200 transition-all flex items-center gap-1.5 disabled:opacity-40"
      >
        {isUploading ? <SpinnerIcon className="w-3 h-3" /> : <UploadIcon className="w-3.5 h-3.5" />}
        <span>{isUploading ? 'Загрузка...' : label}</span>
      </button>
    </>
  );
}

// ==============================================================================
// EXPORT 2: CREATE STANDALONE CINEMA PROJECT MODAL
// ==============================================================================
export function CreateCinemaProjectModal({
  isOpen,
  onClose,
  onCreated,
}: CreateCinemaProjectModalProps) {
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [months, setMonths] = useState<number>(2);
  const [vipPassword, setVipPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const cleanSlugInput = (raw: string) =>
    raw
      .trim()
      .replace(/\s+/g, '-')
      .replace(/[^A-Za-z0-9._-]/g, '');

  const normalizedSlug = slug.trim();
  const isSlugValid =
    normalizedSlug.length > 0 &&
    normalizedSlug.length <= 128 &&
    SLUG_REGEX.test(normalizedSlug) &&
    !normalizedSlug.includes('..') &&
    normalizedSlug !== '.' &&
    !RESERVED_SLUGS.has(normalizedSlug);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const finalSlug = cleanSlugInput(slug);
    if (!finalSlug || !SLUG_REGEX.test(finalSlug) || finalSlug.includes('..') || RESERVED_SLUGS.has(finalSlug)) {
      setErrorMsg('Введите корректный код проекта (латиница, цифры, дефис, точка или _).');
      return;
    }

    const finalTitle = title.trim();
    if (!finalTitle) {
      setErrorMsg('Укажите имена пары (например, Narek & Diana).');
      return;
    }

    const pwd = getAdminPassword();
    if (!pwd) {
      setErrorMsg('Сессия администратора истекла. Перезайдите в /studio.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/cinema/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: pwd,
          slug: finalSlug,
          title: finalTitle,
          subtitle: subtitle.trim(),
          months: Math.max(1, Number(months) || 2),
          vip_password: vipPassword.trim(),
        }),
      });

      if (res.status === 409) {
        setErrorMsg(`Проект с кодом «${finalSlug}» уже существует. Выберите другой slug или откройте существующий проект.`);
        return;
      }

      if (!res.ok) {
        let detail = `Ошибка сервера (${res.status})`;
        try {
          const errJson = await res.json();
          if (errJson?.detail) detail = String(errJson.detail);
        } catch {
          // ignore JSON parse error
        }
        setErrorMsg(detail);
        return;
      }

      const data = await res.json();
      const createdSlug = String(data?.slug || finalSlug);

      setSlug('');
      setTitle('');
      setSubtitle('');
      setMonths(2);
      setVipPassword('');
      setErrorMsg('');

      onCreated(createdSlug);
    } catch {
      setErrorMsg('Ошибка сети при создании проекта. Проверьте соединение с сервером.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
      className="fixed inset-0 z-[210] bg-black/85 backdrop-blur-lg flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#0a0a0a] border border-lux-gold/30 rounded-sm shadow-2xl p-6 md:p-7 my-auto"
      >
        <div className="flex items-start justify-between gap-4 pb-4 mb-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-sm bg-lux-gold/10 border border-lux-gold/30 flex items-center justify-center text-lux-gold shrink-0">
              <FilmIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-cinzel text-lg text-lux-gold uppercase tracking-widest">
                Новый Cinema-проект
              </h3>
              <p className="text-[11px] text-gray-400 font-mono mt-0.5">
                Standalone видео-проект без фотогалереи
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 text-gray-500 hover:text-white transition-colors disabled:opacity-40"
            aria-label="Закрыть"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
              Код проекта (slug) *
            </label>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(cleanSlugInput(e.target.value))}
              placeholder="n-d-12-09-2026"
              autoFocus
              className="w-full bg-[#111] border border-white/15 focus:border-lux-gold p-2.5 text-white font-mono text-xs outline-none transition-colors placeholder:text-gray-600"
            />
            <div className="flex items-center justify-between gap-2 mt-1.5 text-[10px] font-mono">
              <span className="text-gray-500">Разрешено: латиница, цифры, - . _</span>
              {normalizedSlug ? (
                <span className={isSlugValid ? 'text-lux-gold' : 'text-red-400'}>
                  cinema.kurginian.pro/{normalizedSlug}
                </span>
              ) : null}
            </div>
          </div>

          <div>
            <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
              Имена пары *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Narek & Diana"
              className="w-full bg-[#111] border border-white/15 focus:border-lux-gold p-2.5 text-white font-cinzel text-sm tracking-wider outline-none transition-colors placeholder:text-gray-600"
            />
          </div>

          <div>
            <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
              Дата и локация
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="12 Septembre 2026 · Valence, France"
              className="w-full bg-[#111] border border-white/15 focus:border-lux-gold p-2.5 text-white text-xs outline-none transition-colors placeholder:text-gray-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
                Срок хранения (мес.)
              </label>
              <input
                type="number"
                min={1}
                max={120}
                value={months}
                onChange={(e) => setMonths(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-full bg-[#111] border border-white/15 focus:border-lux-gold p-2.5 text-white font-mono text-xs outline-none transition-colors"
              />
              <p className="text-[10px] text-gray-500 font-mono mt-1">По умолчанию: 2 мес.</p>
            </div>

            <div>
              <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
                VIP-пароль (опционально)
              </label>
              <input
                type="text"
                value={vipPassword}
                onChange={(e) => setVipPassword(e.target.value.toUpperCase())}
                placeholder="Пусто = автогенерация"
                className="w-full bg-[#111] border border-white/15 focus:border-lux-gold p-2.5 text-lux-gold font-mono text-xs tracking-widest uppercase outline-none transition-colors placeholder:text-gray-600 placeholder:normal-case placeholder:tracking-normal"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-500/10 border border-red-500/35 text-red-300 text-xs font-mono rounded-sm">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2.5 border border-white/15 text-xs uppercase tracking-widest text-gray-400 hover:text-white transition-colors disabled:opacity-40"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !isSlugValid || !title.trim()}
              className="px-6 py-2.5 bg-lux-gold text-black font-bold text-xs uppercase tracking-widest hover:bg-white transition-all shadow-gold-glow disabled:opacity-40 flex items-center gap-2"
            >
              {isSubmitting ? <SpinnerIcon className="w-3.5 h-3.5" /> : <PlusIcon className="w-3.5 h-3.5" />}
              <span>{isSubmitting ? 'Создание...' : 'Создать и открыть'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==============================================================================
// EXPORT 1: STUDIO CINEMA V2 CONTROL PANEL
// ==============================================================================
export default function StudioCinemaPanel({
  slug,
  eventTitle,
  eventSubtitle,
  projectExpiry,
  photoCount,
  onTitleSubtitleSync,
  onQuickExtend2Months,
  onCinemaStatusChange,
}: StudioCinemaPanelProps) {
  const [config, setConfig] = useState<CinemaV2Config>(() => defaultCinemaConfig(eventTitle));
  const [isLoadingConfig, setIsLoadingConfig] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [serverTitle, setServerTitle] = useState('');
  const [serverSubtitle, setServerSubtitle] = useState('');
  const [serverPhotoCount, setServerPhotoCount] = useState(0);
  const [serverExpiresAt, setServerExpiresAt] = useState<string | null>(null);
  const [cinemaUrl, setCinemaUrl] = useState('');
  const [galleryUrl, setGalleryUrl] = useState('');
  const [hasGlobalYandexRoot, setHasGlobalYandexRoot] = useState(false);

  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [uploadFeedback, setUploadFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [isFetchingYandex, setIsFetchingYandex] = useState(false);
  const [yandexResult, setYandexResult] = useState<YandexFilesResponse | null>(null);
  const [yandexError, setYandexError] = useState('');
  const [yandexActionNote, setYandexActionNote] = useState('');

  const [mobileHelperNote, setMobileHelperNote] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isExtendingLocal, setIsExtendingLocal] = useState(false);

  const [isLocalhost, setIsLocalhost] = useState(false);
  const loadSeqRef = useRef(0);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const host = window.location.hostname;
      setIsLocalhost(host === 'localhost' || host === '127.0.0.1');
    }
  }, []);

  const loadConfig = useCallback(async (targetSlug: string) => {
    const pwd = getAdminPassword();
    if (!pwd || !targetSlug) return;

    const seq = ++loadSeqRef.current;
    setIsLoadingConfig(true);
    setLoadError('');
    setSaveFeedback(null);
    setUploadFeedback(null);
    setYandexResult(null);
    setYandexError('');
    setYandexActionNote('');
    setMobileHelperNote('');
    setIsDirty(false);

    try {
      const res = await fetch(`${getApiUrl()}/api/admin/cinema/${encodeURIComponent(targetSlug)}/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pwd }),
      });

      if (seq !== loadSeqRef.current) return;

      if (!res.ok) {
        let detail = `Ошибка загрузки конфигурации (${res.status})`;
        try {
          const errJson = await res.json();
          if (errJson?.detail) detail = String(errJson.detail);
        } catch {
          // ignore
        }
        if (seq !== loadSeqRef.current) return;
        setLoadError(detail);
        return;
      }

      const data = await res.json();
      if (seq !== loadSeqRef.current) return;

      setConfig(normalizeConfigFromServer(data?.cinema_v2));
      setServerTitle(String(data?.title || ''));
      setServerSubtitle(String(data?.subtitle || ''));
      setServerPhotoCount(Number(data?.photo_count || 0));
      setServerExpiresAt(data?.expires_at ? String(data.expires_at) : null);
      setCinemaUrl(String(data?.cinema_url || ''));
      setGalleryUrl(String(data?.gallery_url || `https://kurginian.pro/weddings/${targetSlug}`));
      setHasGlobalYandexRoot(Boolean(data?.has_global_yandex_root));
    } catch {
      if (seq !== loadSeqRef.current) return;
      setLoadError('Ошибка сети при загрузке настроек Luxury Cinema v2.');
    } finally {
      if (seq === loadSeqRef.current) {
        setIsLoadingConfig(false);
      }
    }
  }, []);

  useEffect(() => {
    loadConfig(slug);
  }, [slug, loadConfig]);

  // Config mutators
  const updateConfig = (updater: (prev: CinemaV2Config) => CinemaV2Config) => {
    setConfig((prev) => updater(prev));
    setIsDirty(true);
    setSaveFeedback(null);
  };

  const updateMainFilm = (patch: Partial<CinemaMainFilmConfig>) => {
    updateConfig((prev) => ({
      ...prev,
      main_film: { ...prev.main_film, ...patch },
    }));
  };

  // Upload asset to R2 (<= 95 MB)
  const uploadAsset = async (
    slotKey: string,
    kind: 'poster' | 'loop' | 'reel' | 'film',
    file: File,
    onSuccess: (res: UploadAssetResponse, origFile: File) => void
  ) => {
    setUploadFeedback(null);

    if (file.size > MAX_UPLOAD_BYTES) {
      setUploadFeedback({
        type: 'error',
        text: `Файл «${file.name}» превышает лимит 95 МБ. Загрузите тяжёлый файл через cinema_upload.bat или Яндекс.Диск.`,
      });
      return;
    }

    const pwd = getAdminPassword();
    if (!pwd) {
      setUploadFeedback({ type: 'error', text: 'Сессия администратора не найдена. Перезайдите в /studio.' });
      return;
    }

    setUploadingSlot(slotKey);
    try {
      const formData = new FormData();
      formData.append('password', pwd);
      formData.append('kind', kind);
      formData.append('file', file);

      const res = await fetch(`${getApiUrl()}/api/admin/cinema/${encodeURIComponent(slug)}/upload-asset`, {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        let detail = `Ошибка загрузки (${res.status})`;
        try {
          const errJson = await res.json();
          if (errJson?.detail) detail = String(errJson.detail);
        } catch {
          // ignore
        }
        setUploadFeedback({ type: 'error', text: detail });
        return;
      }

      const payload = (await res.json()) as UploadAssetResponse;
      onSuccess(payload, file);
      setUploadFeedback({
        type: 'success',
        text: `Загружено в R2: ${file.name} (${(payload.size_bytes / (1024 * 1024)).toFixed(1)} МБ). Не забудьте нажать «Сохранить Luxury Cinema».`,
      });
    } catch {
      setUploadFeedback({ type: 'error', text: 'Ошибка сети при загрузке файла в R2.' });
    } finally {
      setUploadingSlot(null);
    }
  };

  // Fetch Yandex Disk folder listing
  const fetchYandexFiles = async () => {
    const pwd = getAdminPassword();
    if (!pwd) return;

    setIsFetchingYandex(true);
    setYandexError('');
    setYandexActionNote('');
    try {
      const res = await fetch(`${getApiUrl()}/api/admin/cinema/${encodeURIComponent(slug)}/yandex-files`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: pwd,
          yandex_public_url: config.yandex_public_url.trim(),
        }),
      });

      if (!res.ok) {
        let detail = `Ошибка обращения к Яндекс.Диску (${res.status})`;
        try {
          const errJson = await res.json();
          if (errJson?.detail) detail = String(errJson.detail);
        } catch {
          // ignore
        }
        setYandexError(detail);
        setYandexResult(null);
        return;
      }

      const data = (await res.json()) as YandexFilesResponse;
      setYandexResult(data);
    } catch {
      setYandexError('Ошибка сети при получении списка файлов с Яндекс.Диска.');
      setYandexResult(null);
    } finally {
      setIsFetchingYandex(false);
    }
  };

  // 1-click Yandex file assignments
  const assignYandexMainClip4k = (filename: string) => {
    updateMainFilm({
      download_4k_source: 'yandex',
      download_4k_file: filename,
      download_4k_name: filename,
    });
    setYandexActionNote(`Файл «${filename}» назначен как Клип 4K.`);
  };

  const assignYandexExtraFile = (filename: string, quality: '4K' | '1080p', label: string) => {
    updateConfig((prev) => {
      const existingIdx = prev.extra_master_files.findIndex(
        (item) => item.source === 'yandex' && item.file === filename
      );
      if (existingIdx >= 0) {
        const next = [...prev.extra_master_files];
        next[existingIdx] = {
          ...next[existingIdx],
          label,
          quality,
          download_name: next[existingIdx].download_name || filename,
        };
        return { ...prev, extra_master_files: next };
      }
      return {
        ...prev,
        extra_master_files: [
          ...prev.extra_master_files,
          {
            id: generateShortId('extra'),
            label,
            quality,
            subtitle: '',
            source: 'yandex',
            file: filename,
            download_name: filename,
          },
        ],
      };
    });
    setYandexActionNote(`Файл «${filename}» добавлен в «Полный фильм» (${quality}).`);
  };

  // Extract R2 key from main film stream_url for Version mobile
  const handleUseStreamForMobile = () => {
    setMobileHelperNote('');
    const extracted = extractR2KeyFromUrl(config.main_film.stream_url, slug);
    if (!extracted) {
      setMobileHelperNote(
        `Не удалось извлечь R2-ключ. Укажите ссылку вида https://cdn.kurginian.pro/${slug}/...`
      );
      return;
    }
    const baseName = basenameFromPath(extracted) || `${slug}_mobile_1080p.mp4`;
    updateMainFilm({
      download_mobile_r2_key: extracted,
      download_mobile_name: config.main_film.download_mobile_name.trim() || baseName,
    });
    setMobileHelperNote(`Ключ для Version mobile заполнен: ${extracted}`);
  };

  // Reels CRUD
  const addReel = () => {
    updateConfig((prev) => ({
      ...prev,
      reels: [
        ...prev.reels,
        {
          id: generateShortId('reel'),
          title: '',
          caption: '',
          duration: '',
          format_label: '9:16 · 1080×1920',
          poster_url: '',
          stream_url: '',
          download_source: 'r2',
          download_file: '',
          download_name: '',
        },
      ],
    }));
  };

  const updateReel = (id: string, patch: Partial<CinemaReelConfig>) => {
    updateConfig((prev) => ({
      ...prev,
      reels: prev.reels.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const moveReel = (index: number, direction: -1 | 1) => {
    updateConfig((prev) => {
      const targetIdx = index + direction;
      if (targetIdx < 0 || targetIdx >= prev.reels.length) return prev;
      const next = [...prev.reels];
      const [moved] = next.splice(index, 1);
      next.splice(targetIdx, 0, moved);
      return { ...prev, reels: next };
    });
  };

  const removeReel = (id: string) => {
    updateConfig((prev) => ({
      ...prev,
      reels: prev.reels.filter((r) => r.id !== id),
    }));
  };

  // Extra master files CRUD
  const addExtraFile = () => {
    updateConfig((prev) => ({
      ...prev,
      extra_master_files: [
        ...prev.extra_master_files,
        {
          id: generateShortId('extra'),
          label: 'Film Complet',
          quality: '4K',
          subtitle: '',
          source: 'yandex',
          file: '',
          download_name: '',
        },
      ],
    }));
  };

  const updateExtraFile = (id: string, patch: Partial<CinemaExtraMasterFileConfig>) => {
    updateConfig((prev) => ({
      ...prev,
      extra_master_files: prev.extra_master_files.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  };

  const moveExtraFile = (index: number, direction: -1 | 1) => {
    updateConfig((prev) => {
      const targetIdx = index + direction;
      if (targetIdx < 0 || targetIdx >= prev.extra_master_files.length) return prev;
      const next = [...prev.extra_master_files];
      const [moved] = next.splice(index, 1);
      next.splice(targetIdx, 0, moved);
      return { ...prev, extra_master_files: next };
    });
  };

  const removeExtraFile = (id: string) => {
    updateConfig((prev) => ({
      ...prev,
      extra_master_files: prev.extra_master_files.filter((item) => item.id !== id),
    }));
  };

  // Save Luxury Cinema v2
  const handleSave = async () => {
    const pwd = getAdminPassword();
    if (!pwd) {
      setSaveFeedback({ type: 'error', text: 'Сессия администратора не найдена.' });
      return;
    }

    setIsSaving(true);
    setSaveFeedback(null);

    const effectiveTitle = eventTitle.trim() ? eventTitle : serverTitle;
    const effectiveSubtitle = eventTitle.trim() ? eventSubtitle : eventSubtitle || serverSubtitle;

    try {
      const payload: Record<string, unknown> = {
        password: pwd,
        cinema_v2: config,
      };
      if (effectiveTitle) {
        payload.title = effectiveTitle;
        payload.subtitle = effectiveSubtitle;
      }

      const res = await fetch(`${getApiUrl()}/api/admin/cinema/${encodeURIComponent(slug)}/save`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        let detail = `Ошибка сохранения (${res.status})`;
        try {
          const errJson = await res.json();
          if (errJson?.detail) detail = String(errJson.detail);
        } catch {
          // ignore
        }
        setSaveFeedback({ type: 'error', text: detail });
        return;
      }

      const data = await res.json();
      const savedConfig = normalizeConfigFromServer(data?.cinema_v2 || config);
      const savedUrl = String(data?.cinema_url || '');

      setConfig(savedConfig);
      setCinemaUrl(savedUrl);
      if (effectiveTitle) {
        setServerTitle(effectiveTitle);
        setServerSubtitle(effectiveSubtitle);
        onTitleSubtitleSync(effectiveTitle, effectiveSubtitle);
      }
      if (onCinemaStatusChange) {
        onCinemaStatusChange({ enabled: savedConfig.enabled, cinemaUrl: savedUrl });
      }
      setIsDirty(false);
      setSaveFeedback({ type: 'success', text: 'Сохранено!' });
    } catch {
      setSaveFeedback({ type: 'error', text: 'Ошибка сети при сохранении Luxury Cinema.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2200);
    }
  };

  const effectivePhotoCount = photoCount > 0 ? photoCount : serverPhotoCount;
  const effectiveCinemaUrl = cinemaUrl || `https://cinema.kurginian.pro/${slug}`;
  const effectiveGalleryUrl = galleryUrl || `https://kurginian.pro/weddings/${slug}`;
  const trimmedExtraSecret = config.extra_files_secret.trim();
  const vipCinemaUrl = trimmedExtraSecret
    ? `${effectiveCinemaUrl}?access=${encodeURIComponent(trimmedExtraSecret)}`
    : '';

  const buildWhatsAppMessageFr = () => {
    const pairName = (eventTitle || serverTitle || '').trim();
    const greeting = pairName ? `Bonjour ${pairName},` : 'Bonjour,';
    const expiryLabel = formatDateForFrenchMessage(projectExpiry, serverExpiresAt);

    const lines: string[] = [
      greeting,
      '',
      'Votre espace cinéma privé est prêt. Vous pouvez découvrir votre film et télécharger vos vidéos en haute qualité ici :',
      effectiveCinemaUrl,
    ];

    if (effectivePhotoCount > 0) {
      lines.push('');
      if (expiryLabel) {
        lines.push(`Votre galerie photo reste également ouverte jusqu'au ${expiryLabel} :`);
      } else {
        lines.push('Votre galerie photo reste également accessible ici :');
      }
      lines.push(effectiveGalleryUrl);
    }

    lines.push('', 'Très belle découverte à vous,', 'Kurginian Studio');
    return lines.join('\n');
  };

  const handleQuickExtendClick = async () => {
    setIsExtendingLocal(true);
    try {
      await onQuickExtend2Months();
    } finally {
      setIsExtendingLocal(false);
    }
  };

  return (
    <section className="bg-[#0a0a0a] border border-lux-gold/30 rounded-sm p-6 mb-8 shadow-gold-glow">
      {/* ==================== ШАПКА ПУЛЬТА ==================== */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-6 border-b border-white/10">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-sm bg-lux-gold/10 border border-lux-gold/35 flex items-center justify-center text-lux-gold shrink-0 mt-0.5">
            <FilmIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="font-cinzel text-xl text-lux-gold tracking-widest uppercase">
                Luxury Cinema v2
              </h3>
              <span
                className={`px-2 py-0.5 text-[10px] font-mono uppercase tracking-widest border rounded-sm ${
                  config.enabled
                    ? 'bg-lux-gold/15 border-lux-gold/40 text-lux-gold'
                    : 'bg-white/5 border-white/10 text-gray-500'
                }`}
              >
                {config.enabled ? 'Активен' : 'Выключен'}
              </span>
              {isDirty && (
                <span className="px-2 py-0.5 text-[10px] font-mono uppercase tracking-widest bg-amber-500/10 border border-amber-500/35 text-amber-300 rounded-sm">
                  Не сохранено
                </span>
              )}
            </div>
            <p className="text-xs text-gray-400 font-mono mt-1">
              Персональный онлайн-кинозал пары: Hero, Клип 4K, Vertical Reels 9:16 и Полный фильм
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {/* Главный переключатель Включить Cinema v2 */}
          <button
            type="button"
            role="switch"
            aria-checked={config.enabled}
            onClick={() => updateConfig((prev) => ({ ...prev, enabled: !prev.enabled }))}
            className="flex items-center gap-3 px-3.5 py-2 bg-[#111] border border-white/10 hover:border-lux-gold/40 rounded-sm transition-colors"
          >
            <span className="text-[11px] font-bold uppercase tracking-widest text-gray-200">
              Включить Cinema v2
            </span>
            <span
              className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                config.enabled ? 'bg-lux-gold' : 'bg-white/15'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-black transition-transform ${
                  config.enabled ? 'translate-x-4' : 'translate-x-1'
                }`}
              />
            </span>
          </button>

          {/* Язык по умолчанию */}
          <div className="flex items-center gap-2 bg-[#111] border border-white/10 p-1 rounded-sm">
            <span className="text-[10px] text-gray-500 uppercase tracking-widest px-2 font-mono">
              Язык
            </span>
            {(['fr', 'en', 'ru'] as const).map((lng) => (
              <button
                key={lng}
                type="button"
                onClick={() => updateConfig((prev) => ({ ...prev, default_lang: lng }))}
                className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest rounded-sm transition-all ${
                  config.default_lang === lng
                    ? 'bg-lux-gold text-black'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {lng}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ==================== СВОРАЧИВАЕМАЯ МИНИ-ПАМЯТКА (3 ШАГА) ==================== */}
      <div className="mt-5 bg-[#111] border border-white/10 rounded-sm">
        <button
          type="button"
          onClick={() => setIsGuideOpen((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-white/[0.02] transition-colors"
        >
          <span className="text-[11px] font-mono uppercase tracking-widest text-lux-gold">
            Порядок работы (3 шага)
          </span>
          <ChevronIcon
            className={`w-4 h-4 text-gray-400 transition-transform ${isGuideOpen ? 'rotate-180' : ''}`}
          />
        </button>
        {isGuideOpen && (
          <ol className="px-4 pb-4 pt-1 space-y-2 border-t border-white/5 text-xs text-gray-300 font-mono list-decimal list-inside">
            <li>
              Тяжёлые 4K-файлы (Клип 4K, Полный фильм 4K/1080p) загрузить на Яндекс.Диск в{' '}
              <span className="text-lux-gold">Films/{slug}/</span> → нажать «Подтянуть файлы с Яндекса».
            </li>
            <li>
              Постеры JPG и Vertical Reels 9:16 (до 95 МБ) загрузить кнопками прямо здесь (в R2).
            </li>
            <li>
              Веб-версию Клипа 1080p (&gt; 95 МБ) загрузить через{' '}
              <span className="text-white">cinema_upload.bat</span> (или до 95 МБ прямо здесь) → нажать
              «Сохранить Luxury Cinema» и при сдаче «+2 мес.».
            </li>
          </ol>
        )}
      </div>

      {/* ==================== ЗАГРУЗКА / ОШИБКА ==================== */}
      {isLoadingConfig ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-gray-400">
          <SpinnerIcon className="w-7 h-7 text-lux-gold" />
          <span className="text-xs font-mono uppercase tracking-widest">
            Загрузка конфигурации Cinema v2...
          </span>
        </div>
      ) : loadError ? (
        <div className="mt-6 p-5 bg-red-500/10 border border-red-500/35 rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs font-mono text-red-300">{loadError}</p>
          <button
            type="button"
            onClick={() => loadConfig(slug)}
            className="px-4 py-2 border border-red-400/50 text-xs uppercase tracking-widest text-red-200 hover:bg-red-500/20 transition-colors"
          >
            Повторить
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {/* Глобальный статус загрузки ассетов */}
          {uploadFeedback && (
            <div
              className={`p-3 rounded-sm border text-xs font-mono flex items-center justify-between gap-3 ${
                uploadFeedback.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                  : 'bg-red-500/10 border-red-500/35 text-red-300'
              }`}
            >
              <span>{uploadFeedback.text}</span>
              <button
                type="button"
                onClick={() => setUploadFeedback(null)}
                className="text-current opacity-60 hover:opacity-100"
                aria-label="Скрыть уведомление"
              >
                <CloseIcon className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* ==================== БЛОК 1: HERO, ПОСЛАНИЕ И ПРЕМЬЕРА ==================== */}
          <div className="bg-[#111] border border-white/10 rounded-sm p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-white/5 pb-3">
              <div>
                <span className="text-[10px] font-mono text-lux-gold uppercase tracking-widest">
                  Блок 1
                </span>
                <h4 className="font-cinzel text-base text-white uppercase tracking-wider mt-0.5">
                  Hero, Послание и Премьера
                </h4>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 space-y-4">
                <div>
                  <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
                    Постер Hero (16:9 JPG/WebP)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={config.hero_poster_url}
                      onChange={(e) =>
                        updateConfig((prev) => ({ ...prev, hero_poster_url: e.target.value }))
                      }
                      placeholder="https://cdn.kurginian.pro/..."
                      className="flex-1 bg-[#0a0a0a] border border-white/10 focus:border-lux-gold p-2.5 text-white font-mono text-xs outline-none transition-colors placeholder:text-gray-600"
                    />
                    <AssetUploadButton
                      label="Загрузить JPG"
                      accept=".jpg,.jpeg,.webp,.png"
                      isUploading={uploadingSlot === 'hero_poster'}
                      disabled={uploadingSlot !== null && uploadingSlot !== 'hero_poster'}
                      onSelectFile={(file) =>
                        uploadAsset('hero_poster', 'poster', file, (res) => {
                          updateConfig((prev) => ({ ...prev, hero_poster_url: res.url }));
                        })
                      }
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
                    Фоновый Hero-луп (опционально, 5 сек MP4 без звука)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={config.hero_loop_url}
                      onChange={(e) =>
                        updateConfig((prev) => ({ ...prev, hero_loop_url: e.target.value }))
                      }
                      placeholder="https://cdn.kurginian.pro/.../loop.mp4"
                      className="flex-1 bg-[#0a0a0a] border border-white/10 focus:border-lux-gold p-2.5 text-white font-mono text-xs outline-none transition-colors placeholder:text-gray-600"
                    />
                    <AssetUploadButton
                      label="Загрузить MP4"
                      accept=".mp4,.mov,.webm"
                      isUploading={uploadingSlot === 'hero_loop'}
                      disabled={uploadingSlot !== null && uploadingSlot !== 'hero_loop'}
                      onSelectFile={(file) =>
                        uploadAsset('hero_loop', 'loop', file, (res) => {
                          updateConfig((prev) => ({ ...prev, hero_loop_url: res.url }));
                        })
                      }
                    />
                  </div>
                </div>
              </div>

              {/* Мини-превью Hero постера */}
              <div className="lg:col-span-4">
                <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1.5">
                  Превью Hero (16:9)
                </label>
                <div className="aspect-video w-full bg-[#0a0a0a] border border-white/10 rounded-sm overflow-hidden flex items-center justify-center">
                  {config.hero_poster_url.trim() ? (
                    <img
                      src={config.hero_poster_url}
                      alt="Hero Poster Preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] font-mono text-gray-600 uppercase tracking-widest">
                      Постер не выбран
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
                  Кнопка Hero CTA (FR)
                </label>
                <input
                  type="text"
                  value={config.hero_cta_fr}
                  onChange={(e) =>
                    updateConfig((prev) => ({ ...prev, hero_cta_fr: e.target.value }))
                  }
                  placeholder="Découvrir le film"
                  className="w-full bg-[#0a0a0a] border border-white/10 focus:border-lux-gold p-2.5 text-white text-xs outline-none transition-colors placeholder:text-gray-600"
                />
              </div>

              <div>
                <label className="block text-[10px] text-lux-gold uppercase tracking-widest mb-1.5 font-bold">
                  Дата и время премьеры (Europe/Paris)
                </label>
                <div className="flex gap-2">
                  <input
                    type="datetime-local"
                    value={toDatetimeLocalValue(config.premiere_at)}
                    onChange={(e) =>
                      updateConfig((prev) => ({ ...prev, premiere_at: e.target.value }))
                    }
                    className="flex-1 bg-[#0a0a0a] border border-lux-gold/30 focus:border-lux-gold p-2.5 text-lux-gold font-mono text-xs outline-none transition-colors [color-scheme:dark]"
                  />
                  <button
                    type="button"
                    disabled={!config.premiere_at}
                    onClick={() => updateConfig((prev) => ({ ...prev, premiere_at: '' }))}
                    className="px-3 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] uppercase tracking-widest text-gray-300 disabled:opacity-35 transition-colors"
                  >
                    Сбросить
                  </button>
                </div>
                <p className="text-[10px] text-gray-500 font-mono mt-1">
                  Оставьте пустым для мгновенного доступа без отсчёта
                </p>
              </div>
            </div>

            <div>
              <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
                Послание паре (FR)
              </label>
              <textarea
                rows={2}
                value={config.couple_message_fr}
                onChange={(e) =>
                  updateConfig((prev) => ({ ...prev, couple_message_fr: e.target.value }))
                }
                placeholder="Merci pour votre confiance et pour ces instants inoubliables."
                className="w-full bg-[#0a0a0a] border border-white/10 focus:border-lux-gold p-2.5 text-white text-xs outline-none transition-colors placeholder:text-gray-600 resize-y"
              />
            </div>
          </div>

          {/* ==================== БЛОК 2: ЯНДЕКС.ДИСК (Films/{slug}/) ==================== */}
          <div className="bg-[#111] border border-white/10 rounded-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
              <div>
                <span className="text-[10px] font-mono text-lux-gold uppercase tracking-widest">
                  Блок 2
                </span>
                <h4 className="font-cinzel text-base text-white uppercase tracking-wider mt-0.5">
                  Яндекс.Диск (Films/{slug}/)
                </h4>
              </div>

              {hasGlobalYandexRoot ? (
                <span className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-500/10 border border-emerald-500/35 text-emerald-400 text-[10px] font-mono uppercase tracking-wider rounded-sm">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Авторежим активен: Films/{slug}/
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 px-3 py-1 bg-amber-500/10 border border-amber-500/35 text-amber-300 text-[10px] font-mono rounded-sm">
                  Задайте YANDEX_FILMS_ROOT_URL в .env для авторежима Films/{slug}/
                </span>
              )}
            </div>

            <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-end">
              <div className="flex-1">
                <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
                  Своя отдельная ссылка Яндекса (опционально)
                </label>
                <input
                  type="text"
                  value={config.yandex_public_url}
                  onChange={(e) =>
                    updateConfig((prev) => ({ ...prev, yandex_public_url: e.target.value }))
                  }
                  placeholder={`Оставить пустым для авторежима Films/${slug}/`}
                  className="w-full bg-[#0a0a0a] border border-white/10 focus:border-lux-gold p-2.5 text-white font-mono text-xs outline-none transition-colors placeholder:text-gray-600"
                />
              </div>

              <button
                type="button"
                disabled={isFetchingYandex}
                onClick={fetchYandexFiles}
                className="px-5 py-2.5 bg-lux-gold/15 hover:bg-lux-gold hover:text-black border border-lux-gold/50 text-lux-gold text-xs font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {isFetchingYandex ? (
                  <SpinnerIcon className="w-3.5 h-3.5" />
                ) : (
                  <CloudIcon className="w-4 h-4" />
                )}
                <span>{isFetchingYandex ? 'Поиск файлов...' : 'Подтянуть файлы с Яндекса'}</span>
              </button>
            </div>

            {yandexError && (
              <div className="p-3 bg-red-500/10 border border-red-500/35 text-red-300 text-xs font-mono rounded-sm">
                {yandexError}
              </div>
            )}

            {yandexActionNote && (
              <div className="p-2.5 bg-lux-gold/10 border border-lux-gold/30 text-lux-gold text-xs font-mono rounded-sm flex items-center justify-between gap-2">
                <span>{yandexActionNote}</span>
                <button
                  type="button"
                  onClick={() => setYandexActionNote('')}
                  className="opacity-70 hover:opacity-100"
                  aria-label="Скрыть"
                >
                  <CloseIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {yandexResult && yandexResult.status === 'not_found' && (
              <div className="p-4 bg-amber-500/10 border border-amber-500/35 rounded-sm text-xs font-mono text-amber-200 space-y-1">
                <p className="font-bold">Папка пока не найдена на Яндекс.Диске.</p>
                <p className="text-amber-200/80">
                  Создайте папку <span className="text-white">Films/{slug}</span> в корне Яндекс.Диска,
                  загрузите туда 4K-файлы и нажмите «Подтянуть файлы с Яндекса» повторно.
                </p>
              </div>
            )}

            {yandexResult && yandexResult.status === 'success' && (
              <div className="bg-[#0a0a0a] border border-white/10 rounded-sm overflow-hidden">
                <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between text-[10px] font-mono text-gray-400 uppercase tracking-widest">
                  <span>
                    Найдено файлов: {yandexResult.files.length} ({yandexResult.folder_path || '/'})
                  </span>
                  <span>Назначение в 1 клик</span>
                </div>

                {yandexResult.files.length === 0 ? (
                  <div className="p-4 text-xs font-mono text-gray-500">
                    Папка существует, но в ней пока нет файлов.
                  </div>
                ) : (
                  <div className="divide-y divide-white/5">
                    {yandexResult.files.map((f) => {
                      const isAssignedClip =
                        config.main_film.download_4k_source === 'yandex' &&
                        config.main_film.download_4k_file === f.name;
                      const assignedExtra = config.extra_master_files.find(
                        (ex) => ex.source === 'yandex' && ex.file === f.name
                      );

                      return (
                        <div
                          key={f.name}
                          className="p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-white/[0.02]"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs text-white break-all">{f.name}</span>
                              <span className="px-1.5 py-0.5 bg-white/5 border border-white/10 text-[10px] font-mono text-gray-400 rounded-sm">
                                {f.size_human}
                              </span>
                              {isAssignedClip && (
                                <span className="px-1.5 py-0.5 bg-lux-gold/15 border border-lux-gold/40 text-[10px] font-mono text-lux-gold rounded-sm">
                                  Клип 4K
                                </span>
                              )}
                              {assignedExtra && (
                                <span className="px-1.5 py-0.5 bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-mono text-emerald-300 rounded-sm">
                                  {assignedExtra.label || 'Фильм'} {assignedExtra.quality}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => assignYandexMainClip4k(f.name)}
                              className="px-2.5 py-1.5 bg-lux-gold/10 hover:bg-lux-gold hover:text-black border border-lux-gold/40 text-lux-gold text-[10px] font-bold uppercase tracking-wider transition-all"
                            >
                              → Клип 4K
                            </button>
                            <button
                              type="button"
                              onClick={() => assignYandexExtraFile(f.name, '4K', 'Film Complet')}
                              className="px-2.5 py-1.5 bg-white/5 hover:bg-white hover:text-black border border-white/15 text-gray-200 text-[10px] font-bold uppercase tracking-wider transition-all"
                            >
                              → Фильм 4K
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                assignYandexExtraFile(f.name, '1080p', 'Film Complet (1080p)')
                              }
                              className="px-2.5 py-1.5 bg-white/5 hover:bg-white hover:text-black border border-white/15 text-gray-300 text-[10px] font-bold uppercase tracking-wider transition-all"
                            >
                              → Фильм 1080p
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ==================== БЛОК 3: ГЛАВНЫЙ КЛИП (LE FILM, 16:9) ==================== */}
          <div className="bg-[#111] border border-white/10 rounded-sm p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
              <div>
                <span className="text-[10px] font-mono text-lux-gold uppercase tracking-widest">
                  Блок 3
                </span>
                <h4 className="font-cinzel text-base text-white uppercase tracking-wider mt-0.5">
                  Главный Клип (Le Film · 16:9)
                </h4>
              </div>

              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none text-xs text-gray-300">
                <input
                  type="checkbox"
                  checked={config.main_film_coming_soon}
                  onChange={(e) =>
                    updateConfig((prev) => ({
                      ...prev,
                      main_film_coming_soon: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-[#D4AF37] bg-[#0a0a0a] border-white/20"
                />
                <span>Клип ещё в монтаже (показать тизер «En cours de montage»)</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
                  Заголовок клипа
                </label>
                <input
                  type="text"
                  value={config.main_film.title}
                  onChange={(e) => updateMainFilm({ title: e.target.value })}
                  placeholder="Narek & Diana — Le Film"
                  className="w-full bg-[#0a0a0a] border border-white/10 focus:border-lux-gold p-2.5 text-white text-xs outline-none transition-colors placeholder:text-gray-600"
                />
              </div>

              <div>
                <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
                  Технический бейдж (meta_badge)
                </label>
                <input
                  type="text"
                  value={config.main_film.meta_badge}
                  onChange={(e) => updateMainFilm({ meta_badge: e.target.value })}
                  placeholder="16:9 · 4K · 50p · 03:34"
                  className="w-full bg-[#0a0a0a] border border-white/10 focus:border-lux-gold p-2.5 text-white font-mono text-xs outline-none transition-colors placeholder:text-gray-600"
                />
              </div>

              <div>
                <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
                  Длительность
                </label>
                <input
                  type="text"
                  value={config.main_film.duration}
                  onChange={(e) => updateMainFilm({ duration: e.target.value })}
                  placeholder="03:34"
                  className="w-full bg-[#0a0a0a] border border-white/10 focus:border-lux-gold p-2.5 text-white font-mono text-xs outline-none transition-colors placeholder:text-gray-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8 space-y-4">
                {/* Постер клипа */}
                <div>
                  <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
                    Постер клипа (16:9 JPG)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={config.main_film.poster_url}
                      onChange={(e) => updateMainFilm({ poster_url: e.target.value })}
                      placeholder="https://cdn.kurginian.pro/..."
                      className="flex-1 bg-[#0a0a0a] border border-white/10 focus:border-lux-gold p-2.5 text-white font-mono text-xs outline-none transition-colors placeholder:text-gray-600"
                    />
                    <AssetUploadButton
                      label="Загрузить JPG"
                      accept=".jpg,.jpeg,.webp,.png"
                      isUploading={uploadingSlot === 'main_poster'}
                      disabled={uploadingSlot !== null && uploadingSlot !== 'main_poster'}
                      onSelectFile={(file) =>
                        uploadAsset('main_poster', 'poster', file, (res) => {
                          updateMainFilm({ poster_url: res.url });
                        })
                      }
                    />
                  </div>
                </div>

                {/* Веб-поток 1080p */}
                <div>
                  <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
                    Веб-версия 1080p для плеера в R2 (stream_url)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={config.main_film.stream_url}
                      onChange={(e) => updateMainFilm({ stream_url: e.target.value })}
                      placeholder={`https://cdn.kurginian.pro/${slug}/cinema/film/clip_1080p.mp4`}
                      className="flex-1 bg-[#0a0a0a] border border-white/10 focus:border-lux-gold p-2.5 text-white font-mono text-xs outline-none transition-colors placeholder:text-gray-600"
                    />
                    <AssetUploadButton
                      label="Загрузить MP4 (≤95MB)"
                      accept=".mp4,.mov,.webm"
                      isUploading={uploadingSlot === 'main_stream'}
                      disabled={uploadingSlot !== null && uploadingSlot !== 'main_stream'}
                      onSelectFile={(file) =>
                        uploadAsset('main_stream', 'film', file, (res, origFile) => {
                          updateMainFilm({
                            stream_url: res.url,
                            download_mobile_r2_key: res.r2_key,
                            download_mobile_name:
                              config.main_film.download_mobile_name.trim() ||
                              buildSafeDownloadName(origFile.name, `${slug}_mobile_1080p.mp4`),
                          });
                        })
                      }
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={!config.main_film.stream_url.trim()}
                      onClick={handleUseStreamForMobile}
                      className="px-3 py-1.5 bg-white/5 hover:bg-lux-gold/20 border border-white/15 hover:border-lux-gold/50 text-[10px] font-mono uppercase tracking-wider text-gray-200 hover:text-lux-gold transition-colors disabled:opacity-35"
                    >
                      Также для Version mobile
                    </button>
                    {mobileHelperNote && (
                      <span className="text-[11px] font-mono text-lux-gold">{mobileHelperNote}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Превью постера клипа */}
              <div className="lg:col-span-4">
                <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1.5">
                  Превью Клипа (16:9)
                </label>
                <div className="aspect-video w-full bg-[#0a0a0a] border border-white/10 rounded-sm overflow-hidden flex items-center justify-center">
                  {config.main_film.poster_url.trim() ? (
                    <img
                      src={config.main_film.poster_url}
                      alt="Main Film Poster Preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] font-mono text-gray-600 uppercase tracking-widest">
                      Постер не выбран
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Скачивание 4K Master + Version mobile */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-white/5">
              {/* 4K Master */}
              <div className="bg-[#0a0a0a] border border-white/10 p-4 rounded-sm space-y-3">
                <div className="text-[10px] font-mono uppercase tracking-widest text-lux-gold">
                  Скачивание 4K Master (Télécharger en 4K)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                      Источник
                    </label>
                    <select
                      value={config.main_film.download_4k_source}
                      onChange={(e) =>
                        updateMainFilm({
                          download_4k_source: e.target.value as 'yandex' | 'r2' | '',
                        })
                      }
                      className="w-full bg-[#111] border border-white/15 focus:border-lux-gold p-2 text-xs text-white font-mono outline-none"
                    >
                      <option value="yandex">yandex</option>
                      <option value="r2">r2</option>
                      <option value="">Не задано</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                      Файл (имя на Яндексе или R2 key)
                    </label>
                    <input
                      type="text"
                      value={config.main_film.download_4k_file}
                      onChange={(e) => updateMainFilm({ download_4k_file: e.target.value })}
                      placeholder="1_Clip_4K.mp4"
                      className="w-full bg-[#111] border border-white/15 focus:border-lux-gold p-2 text-xs text-white font-mono outline-none placeholder:text-gray-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                    Имя файла для клиента (download_4k_name)
                  </label>
                  <input
                    type="text"
                    value={config.main_film.download_4k_name}
                    onChange={(e) => updateMainFilm({ download_4k_name: e.target.value })}
                    placeholder="Narek_Diana_Le_Film_4K.mp4"
                    className="w-full bg-[#111] border border-white/15 focus:border-lux-gold p-2 text-xs text-white font-mono outline-none placeholder:text-gray-600"
                  />
                </div>
              </div>

              {/* Version mobile 1080p */}
              <div className="bg-[#0a0a0a] border border-white/10 p-4 rounded-sm space-y-3">
                <div className="text-[10px] font-mono uppercase tracking-widest text-gray-300">
                  Version mobile (1080p из R2)
                </div>
                <div>
                  <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                    R2 Key (download_mobile_r2_key)
                  </label>
                  <input
                    type="text"
                    value={config.main_film.download_mobile_r2_key}
                    onChange={(e) => updateMainFilm({ download_mobile_r2_key: e.target.value })}
                    placeholder={`${slug}/cinema/film/clip_1080p.mp4`}
                    className="w-full bg-[#111] border border-white/15 focus:border-lux-gold p-2 text-xs text-white font-mono outline-none placeholder:text-gray-600"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                    Имя файла для клиента (download_mobile_name)
                  </label>
                  <input
                    type="text"
                    value={config.main_film.download_mobile_name}
                    onChange={(e) => updateMainFilm({ download_mobile_name: e.target.value })}
                    placeholder="Narek_Diana_Le_Film_Mobile_1080p.mp4"
                    className="w-full bg-[#111] border border-white/15 focus:border-lux-gold p-2 text-xs text-white font-mono outline-none placeholder:text-gray-600"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* ==================== БЛОК 4: VERTICAL REELS · 9:16 ==================== */}
          <div className="bg-[#111] border border-white/10 rounded-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
              <div>
                <span className="text-[10px] font-mono text-lux-gold uppercase tracking-widest">
                  Блок 4
                </span>
                <h4 className="font-cinzel text-base text-white uppercase tracking-wider mt-0.5">
                  Vertical Reels · 9:16 ({config.reels.length})
                </h4>
              </div>

              <button
                type="button"
                onClick={addReel}
                className="px-4 py-2 bg-lux-gold/15 hover:bg-lux-gold hover:text-black border border-lux-gold/50 text-lux-gold text-xs font-bold uppercase tracking-widest transition-all flex items-center gap-1.5 self-start sm:self-auto"
              >
                <PlusIcon className="w-3.5 h-3.5" />
                <span>Добавить Reel</span>
              </button>
            </div>

            {config.reels.length === 0 ? (
              <div className="p-6 bg-[#0a0a0a] border border-dashed border-white/10 rounded-sm text-center text-xs font-mono text-gray-500">
                Vertical Reels пока не добавлены. Нажмите «+ Добавить Reel», чтобы добавить карточку 9:16.
              </div>
            ) : (
              <div className="space-y-4">
                {config.reels.map((reel, idx) => (
                  <div
                    key={reel.id}
                    className="bg-[#0a0a0a] border border-white/10 rounded-sm p-4 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/5">
                      <div className="flex items-center gap-2.5">
                        <span className="px-2 py-0.5 bg-lux-gold/15 border border-lux-gold/30 text-lux-gold text-[10px] font-mono font-bold">
                          REEL #{idx + 1}
                        </span>
                        <span className="text-[10px] font-mono text-gray-500">{reel.id}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveReel(idx, -1)}
                          className="p-1.5 border border-white/10 text-gray-400 hover:text-white hover:border-white/30 disabled:opacity-25 transition-colors"
                          title="Переместить выше"
                          aria-label="Переместить выше"
                        >
                          <ArrowUpIcon className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === config.reels.length - 1}
                          onClick={() => moveReel(idx, 1)}
                          className="p-1.5 border border-white/10 text-gray-400 hover:text-white hover:border-white/30 disabled:opacity-25 transition-colors"
                          title="Переместить ниже"
                          aria-label="Переместить ниже"
                        >
                          <ArrowDownIcon className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeReel(reel.id)}
                          className="px-2.5 py-1.5 border border-red-500/30 text-red-400 hover:bg-red-600 hover:text-white text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 transition-colors"
                        >
                          <TrashIcon className="w-3 h-3" />
                          <span>Удалить</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col md:flex-row gap-4">
                      {/* Вертикальное превью 9:16 */}
                      <div className="w-24 shrink-0">
                        <div className="aspect-[9/16] w-full bg-[#111] border border-white/10 rounded-sm overflow-hidden flex items-center justify-center">
                          {reel.poster_url.trim() ? (
                            <img
                              src={reel.poster_url}
                              alt={reel.title || `Reel ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-[9px] font-mono text-gray-600 text-center px-1">
                              9:16
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex-1 space-y-3 min-w-0">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                              Название
                            </label>
                            <input
                              type="text"
                              value={reel.title}
                              onChange={(e) => updateReel(reel.id, { title: e.target.value })}
                              placeholder="Le Silence"
                              className="w-full bg-[#111] border border-white/10 focus:border-lux-gold p-2 text-xs text-white outline-none placeholder:text-gray-600"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                              Длительность
                            </label>
                            <input
                              type="text"
                              value={reel.duration}
                              onChange={(e) => updateReel(reel.id, { duration: e.target.value })}
                              placeholder="00:40"
                              className="w-full bg-[#111] border border-white/10 focus:border-lux-gold p-2 text-xs text-white font-mono outline-none placeholder:text-gray-600"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                              Формат
                            </label>
                            <input
                              type="text"
                              value={reel.format_label}
                              onChange={(e) => updateReel(reel.id, { format_label: e.target.value })}
                              placeholder="9:16 · 1080×1920"
                              className="w-full bg-[#111] border border-white/10 focus:border-lux-gold p-2 text-xs text-white font-mono outline-none placeholder:text-gray-600"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                            Подпись (caption)
                          </label>
                          <input
                            type="text"
                            value={reel.caption}
                            onChange={(e) => updateReel(reel.id, { caption: e.target.value })}
                            placeholder="Les instants qui passent presque en silence."
                            className="w-full bg-[#111] border border-white/10 focus:border-lux-gold p-2 text-xs text-white outline-none placeholder:text-gray-600"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                            Постер 9:16 (poster_url)
                          </label>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={reel.poster_url}
                              onChange={(e) => updateReel(reel.id, { poster_url: e.target.value })}
                              placeholder="https://cdn.kurginian.pro/..."
                              className="flex-1 bg-[#111] border border-white/10 focus:border-lux-gold p-2 text-xs text-white font-mono outline-none placeholder:text-gray-600"
                            />
                            <AssetUploadButton
                              label="Загрузить JPG 9:16"
                              accept=".jpg,.jpeg,.webp,.png"
                              isUploading={uploadingSlot === `reel_poster_${reel.id}`}
                              disabled={
                                uploadingSlot !== null &&
                                uploadingSlot !== `reel_poster_${reel.id}`
                              }
                              onSelectFile={(file) =>
                                uploadAsset(`reel_poster_${reel.id}`, 'poster', file, (res) => {
                                  updateReel(reel.id, { poster_url: res.url });
                                })
                              }
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                            Видео Reel MP4 (stream_url)
                          </label>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={reel.stream_url}
                              onChange={(e) => updateReel(reel.id, { stream_url: e.target.value })}
                              placeholder="https://cdn.kurginian.pro/..."
                              className="flex-1 bg-[#111] border border-white/10 focus:border-lux-gold p-2 text-xs text-white font-mono outline-none placeholder:text-gray-600"
                            />
                            <AssetUploadButton
                              label="Загрузить Reel MP4 (R2)"
                              accept=".mp4,.mov,.webm"
                              isUploading={uploadingSlot === `reel_video_${reel.id}`}
                              disabled={
                                uploadingSlot !== null &&
                                uploadingSlot !== `reel_video_${reel.id}`
                              }
                              onSelectFile={(file) =>
                                uploadAsset(`reel_video_${reel.id}`, 'reel', file, (res, origFile) => {
                                  updateReel(reel.id, {
                                    stream_url: res.url,
                                    download_source: 'r2',
                                    download_file: res.r2_key,
                                    download_name:
                                      reel.download_name.trim() ||
                                      buildSafeDownloadName(
                                        origFile.name,
                                        `${slug}_reel_${idx + 1}.mp4`
                                      ),
                                  });
                                })
                              }
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-white/5">
                          <div>
                            <label className="block text-[10px] text-gray-600 uppercase tracking-widest mb-1">
                              Источник скачивания
                            </label>
                            <select
                              value={reel.download_source}
                              onChange={(e) =>
                                updateReel(reel.id, {
                                  download_source: e.target.value as 'r2' | 'yandex' | '',
                                })
                              }
                              className="w-full bg-[#111] border border-white/10 focus:border-lux-gold p-2 text-[11px] text-gray-300 font-mono outline-none"
                            >
                              <option value="r2">r2</option>
                              <option value="yandex">yandex</option>
                              <option value="">Отключено</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] text-gray-600 uppercase tracking-widest mb-1">
                              R2 Key / Файл Яндекса
                            </label>
                            <input
                              type="text"
                              value={reel.download_file}
                              onChange={(e) =>
                                updateReel(reel.id, { download_file: e.target.value })
                              }
                              placeholder={`${slug}/cinema/reel/...`}
                              className="w-full bg-[#111] border border-white/10 focus:border-lux-gold p-2 text-[11px] text-gray-300 font-mono outline-none placeholder:text-gray-600"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-gray-600 uppercase tracking-widest mb-1">
                              Имя при скачивании
                            </label>
                            <input
                              type="text"
                              value={reel.download_name}
                              onChange={(e) =>
                                updateReel(reel.id, { download_name: e.target.value })
                              }
                              placeholder="Reel_Le_Silence.mp4"
                              className="w-full bg-[#111] border border-white/10 focus:border-lux-gold p-2 text-[11px] text-gray-300 font-mono outline-none placeholder:text-gray-600"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ==================== БЛОК 5: ПОЛНЫЙ СВАДЕБНЫЙ ФИЛЬМ ==================== */}
          <div className="bg-[#111] border border-white/10 rounded-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
              <div>
                <span className="text-[10px] font-mono text-lux-gold uppercase tracking-widest">
                  Блок 5
                </span>
                <h4 className="font-cinzel text-base text-white uppercase tracking-wider mt-0.5">
                  Полный свадебный фильм (Le Film Complet — опционально)
                </h4>
              </div>

              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none text-xs text-gray-300">
                <input
                  type="checkbox"
                  checked={config.full_film_coming_soon}
                  onChange={(e) =>
                    updateConfig((prev) => ({
                      ...prev,
                      full_film_coming_soon: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 accent-[#D4AF37] bg-[#0a0a0a] border-white/20"
                />
                <span>Полный фильм ещё в монтаже</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
                  Заголовок секции (full_film_title)
                </label>
                <input
                  type="text"
                  value={config.full_film_title}
                  onChange={(e) =>
                    updateConfig((prev) => ({ ...prev, full_film_title: e.target.value }))
                  }
                  placeholder="Le Film Complet"
                  className="w-full bg-[#0a0a0a] border border-white/10 focus:border-lux-gold p-2.5 text-white text-xs outline-none placeholder:text-gray-600"
                />
              </div>

              <div>
                <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
                  Подзаголовок (full_film_subtitle)
                </label>
                <input
                  type="text"
                  value={config.full_film_subtitle}
                  onChange={(e) =>
                    updateConfig((prev) => ({ ...prev, full_film_subtitle: e.target.value }))
                  }
                  placeholder="Film intégral de votre journée"
                  className="w-full bg-[#0a0a0a] border border-white/10 focus:border-lux-gold p-2.5 text-white text-xs outline-none placeholder:text-gray-600"
                />
              </div>

              <div>
                <label className="block text-[10px] text-gray-400 uppercase tracking-widest mb-1.5">
                  Секретный ключ доступа (?access=...)
                </label>
                <input
                  type="text"
                  value={config.extra_files_secret}
                  onChange={(e) =>
                    updateConfig((prev) => ({ ...prev, extra_files_secret: e.target.value }))
                  }
                  placeholder="Пусто = видят все по ссылке"
                  className="w-full bg-[#0a0a0a] border border-white/10 focus:border-lux-gold p-2.5 text-lux-gold font-mono text-xs outline-none placeholder:text-gray-600"
                />
                <p className="text-[10px] text-gray-500 font-mono mt-1">
                  Оставьте пустым для открытого доступа; заполните — откроется только по ?access=...
                </p>
              </div>
            </div>

            <div className="pt-2 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-gray-400">
                  Файлы полного фильма / доп. мастер-файлы ({config.extra_master_files.length})
                </span>
                <button
                  type="button"
                  onClick={addExtraFile}
                  className="px-3.5 py-1.5 bg-white/5 hover:bg-lux-gold hover:text-black border border-white/15 hover:border-lux-gold text-[10px] font-bold uppercase tracking-widest text-gray-200 transition-all flex items-center gap-1.5"
                >
                  <PlusIcon className="w-3 h-3" />
                  <span>Добавить файл</span>
                </button>
              </div>

              {config.extra_master_files.length === 0 ? (
                <div className="p-5 bg-[#0a0a0a] border border-dashed border-white/10 rounded-sm text-center text-xs font-mono text-gray-500">
                  Файлы не добавлены. Можно добавить вручную или в 1 клик из Блока 2 (Яндекс.Диск).
                </div>
              ) : (
                <div className="space-y-3">
                  {config.extra_master_files.map((item, idx) => (
                    <div
                      key={item.id}
                      className="bg-[#0a0a0a] border border-white/10 rounded-sm p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/5">
                        <span className="text-[10px] font-mono text-lux-gold uppercase tracking-widest">
                          Файл #{idx + 1}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveExtraFile(idx, -1)}
                            className="p-1.5 border border-white/10 text-gray-400 hover:text-white disabled:opacity-25 transition-colors"
                            aria-label="Переместить выше"
                          >
                            <ArrowUpIcon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === config.extra_master_files.length - 1}
                            onClick={() => moveExtraFile(idx, 1)}
                            className="p-1.5 border border-white/10 text-gray-400 hover:text-white disabled:opacity-25 transition-colors"
                            aria-label="Переместить ниже"
                          >
                            <ArrowDownIcon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeExtraFile(item.id)}
                            className="px-2.5 py-1.5 border border-red-500/30 text-red-400 hover:bg-red-600 hover:text-white text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 transition-colors"
                          >
                            <TrashIcon className="w-3 h-3" />
                            <span>Удалить</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                            Название кнопки (label)
                          </label>
                          <input
                            type="text"
                            value={item.label}
                            onChange={(e) => updateExtraFile(item.id, { label: e.target.value })}
                            placeholder="Film Complet"
                            className="w-full bg-[#111] border border-white/10 focus:border-lux-gold p-2 text-xs text-white outline-none placeholder:text-gray-600"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                            Качество (quality)
                          </label>
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={item.quality}
                              onChange={(e) => updateExtraFile(item.id, { quality: e.target.value })}
                              placeholder="4K / 1080p"
                              className="flex-1 min-w-0 bg-[#111] border border-white/10 focus:border-lux-gold p-2 text-xs text-white font-mono outline-none placeholder:text-gray-600"
                            />
                            <button
                              type="button"
                              onClick={() => updateExtraFile(item.id, { quality: '4K' })}
                              className={`px-2 py-1 text-[10px] font-mono border transition-colors ${
                                item.quality === '4K'
                                  ? 'border-lux-gold bg-lux-gold/20 text-lux-gold'
                                  : 'border-white/10 text-gray-400 hover:text-white'
                              }`}
                            >
                              4K
                            </button>
                            <button
                              type="button"
                              onClick={() => updateExtraFile(item.id, { quality: '1080p' })}
                              className={`px-2 py-1 text-[10px] font-mono border transition-colors ${
                                item.quality === '1080p'
                                  ? 'border-lux-gold bg-lux-gold/20 text-lux-gold'
                                  : 'border-white/10 text-gray-400 hover:text-white'
                              }`}
                            >
                              1080p
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                            Подпись (subtitle)
                          </label>
                          <input
                            type="text"
                            value={item.subtitle}
                            onChange={(e) => updateExtraFile(item.id, { subtitle: e.target.value })}
                            placeholder="Version intégrale · 01:15:00"
                            className="w-full bg-[#111] border border-white/10 focus:border-lux-gold p-2 text-xs text-white outline-none placeholder:text-gray-600"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                            Источник (source)
                          </label>
                          <select
                            value={item.source}
                            onChange={(e) =>
                              updateExtraFile(item.id, {
                                source: e.target.value === 'r2' ? 'r2' : 'yandex',
                              })
                            }
                            className="w-full bg-[#111] border border-white/10 focus:border-lux-gold p-2 text-xs text-white font-mono outline-none"
                          >
                            <option value="yandex">yandex</option>
                            <option value="r2">r2</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                            Файл (Яндекс или R2 Key)
                          </label>
                          <input
                            type="text"
                            value={item.file}
                            onChange={(e) => updateExtraFile(item.id, { file: e.target.value })}
                            placeholder="2_Film_Complet_4K.mp4"
                            className="w-full bg-[#111] border border-white/10 focus:border-lux-gold p-2 text-xs text-white font-mono outline-none placeholder:text-gray-600"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1">
                            Имя при скачивании
                          </label>
                          <input
                            type="text"
                            value={item.download_name}
                            onChange={(e) =>
                              updateExtraFile(item.id, { download_name: e.target.value })
                            }
                            placeholder="Narek_Diana_Film_Complet_4K.mp4"
                            className="w-full bg-[#111] border border-white/10 focus:border-lux-gold p-2 text-xs text-white font-mono outline-none placeholder:text-gray-600"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ==================== БЛОК 6: СОХРАНЕНИЕ И ГОТОВЫЕ ССЫЛКИ ДЛЯ ПАРЫ ==================== */}
          <div className="bg-[#111] border border-lux-gold/25 rounded-sm p-5 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-white/10">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleSave}
                  className="px-7 py-3 bg-lux-gold text-black font-bold text-xs uppercase tracking-widest hover:bg-white transition-all shadow-gold-glow disabled:opacity-50 flex items-center gap-2"
                >
                  {isSaving ? <SpinnerIcon className="w-3.5 h-3.5" /> : <CheckIcon className="w-4 h-4" />}
                  <span>{isSaving ? 'Сохранение...' : 'Сохранить Luxury Cinema'}</span>
                </button>

                <button
                  type="button"
                  disabled={isExtendingLocal}
                  onClick={handleQuickExtendClick}
                  className="px-4 py-3 bg-emerald-500/10 hover:bg-emerald-500 hover:text-black border border-emerald-500/40 text-emerald-300 text-xs font-bold uppercase tracking-widest transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  {isExtendingLocal ? <SpinnerIcon className="w-3.5 h-3.5" /> : <PlusIcon className="w-3.5 h-3.5" />}
                  <span>+2 мес. (Сдача фильма)</span>
                </button>
              </div>

              {saveFeedback && (
                <div
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-sm text-xs font-mono border ${
                    saveFeedback.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                      : 'bg-red-500/10 border-red-500/35 text-red-300'
                  }`}
                >
                  {saveFeedback.type === 'success' && <CheckIcon className="w-3.5 h-3.5" />}
                  <span>{saveFeedback.text}</span>
                </div>
              )}
            </div>

            {/* Отправить клиенту (1 клик) */}
            <div className="space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h4 className="font-cinzel text-sm text-lux-gold uppercase tracking-widest">
                  Отправить клиенту (1 клик)
                </h4>
                {!config.enabled && (
                  <span className="text-[10px] font-mono text-amber-300">
                    Включите «Cinema v2» и сохраните, чтобы ссылка открывалась для пары
                  </span>
                )}
              </div>

              {/* Ссылка на Кинозал */}
              <div className="bg-[#0a0a0a] border border-white/10 p-3.5 rounded-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-gray-500 mb-0.5">
                    Ссылка на Кинозал
                  </div>
                  <div className="font-mono text-xs text-white break-all">{effectiveCinemaUrl}</div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy('cinema', effectiveCinemaUrl)}
                    className="px-3 py-2 bg-white/5 hover:bg-lux-gold hover:text-black border border-white/15 text-[10px] font-bold uppercase tracking-widest text-gray-200 transition-all flex items-center gap-1.5"
                  >
                    {copiedKey === 'cinema' ? (
                      <CheckIcon className="w-3.5 h-3.5" />
                    ) : (
                      <CopyIcon className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedKey === 'cinema' ? 'Скопировано' : 'Копировать'}</span>
                  </button>
                  <a
                    href={effectiveCinemaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 bg-white/5 hover:bg-white hover:text-black border border-white/15 text-[10px] font-bold uppercase tracking-widest text-gray-200 transition-all flex items-center gap-1.5"
                  >
                    <ExternalLinkIcon className="w-3.5 h-3.5" />
                    <span>Открыть</span>
                  </a>
                  {isLocalhost && (
                    <a
                      href={`/cinema/${slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2 bg-lux-gold/10 hover:bg-lux-gold hover:text-black border border-lux-gold/40 text-[10px] font-bold uppercase tracking-widest text-lux-gold transition-all flex items-center gap-1.5"
                    >
                      <ExternalLinkIcon className="w-3.5 h-3.5" />
                      <span>Локальный просмотр</span>
                    </a>
                  )}
                </div>
              </div>

              {/* VIP-ссылка (?access=...) */}
              {vipCinemaUrl && (
                <div className="bg-[#0a0a0a] border border-lux-gold/25 p-3.5 rounded-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-widest text-lux-gold mb-0.5">
                      VIP-ссылка с доступом к Полному фильму (?access=...)
                    </div>
                    <div className="font-mono text-xs text-lux-gold/90 break-all">{vipCinemaUrl}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('vip_cinema', vipCinemaUrl)}
                    className="shrink-0 px-3.5 py-2 bg-lux-gold/15 hover:bg-lux-gold hover:text-black border border-lux-gold/40 text-[10px] font-bold uppercase tracking-widest text-lux-gold transition-all flex items-center gap-1.5"
                  >
                    {copiedKey === 'vip_cinema' ? (
                      <CheckIcon className="w-3.5 h-3.5" />
                    ) : (
                      <CopyIcon className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedKey === 'vip_cinema'
                        ? 'Скопировано'
                        : 'Копировать VIP-ссылку (?access=...)'}
                    </span>
                  </button>
                </div>
              )}

              {/* Ссылка на Фотогалерею (если есть фото) */}
              {effectivePhotoCount > 0 && (
                <div className="bg-[#0a0a0a] border border-white/10 p-3.5 rounded-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono uppercase tracking-widest text-gray-500 mb-0.5">
                      Фотогалерея ({effectivePhotoCount} фото)
                    </div>
                    <div className="font-mono text-xs text-gray-300 break-all">
                      {effectiveGalleryUrl}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy('gallery', effectiveGalleryUrl)}
                      className="px-3 py-2 bg-white/5 hover:bg-lux-gold hover:text-black border border-white/15 text-[10px] font-bold uppercase tracking-widest text-gray-200 transition-all flex items-center gap-1.5"
                    >
                      {copiedKey === 'gallery' ? (
                        <CheckIcon className="w-3.5 h-3.5" />
                      ) : (
                        <CopyIcon className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedKey === 'gallery' ? 'Скопировано' : 'Копировать'}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Кнопка готового сообщения WhatsApp (FR) */}
              <div className="pt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleCopy('whatsapp_fr', buildWhatsAppMessageFr())}
                  className="px-5 py-2.5 bg-white/5 hover:bg-lux-gold hover:text-black border border-lux-gold/40 text-lux-gold text-xs font-bold uppercase tracking-widest transition-all flex items-center gap-2"
                >
                  {copiedKey === 'whatsapp_fr' ? (
                    <CheckIcon className="w-4 h-4" />
                  ) : (
                    <MessageIcon className="w-4 h-4" />
                  )}
                  <span>
                    {copiedKey === 'whatsapp_fr'
                      ? 'Сообщение WhatsApp (FR) скопировано!'
                      : 'Копировать сообщение WhatsApp (FR)'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
