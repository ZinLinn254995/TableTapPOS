import { useEffect, useRef, useState } from 'react';
import {
  Check,
  FolderOpen,
  Images,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  type CurrencyCode,
  type GalleryImage,
} from '../types';
import { t } from '../i18n';
import {
  deleteGalleryImage,
  getGalleryItemRef,
  getGalleryRef,
  hideSampleGalleryPreset,
  isGalleryRef,
  renameSampleGalleryPreset,
  updateGalleryImageLabel,
  uploadGalleryImage,
} from '../services/firestoreService';
import { compressImageFile, type CompressedImageResult } from '../utils/imageUpload';
import { BottomSheet } from './BottomSheet';
import { FoodImage } from './FoodImage';

export const PENDING_GALLERY_REF = 'pending://upload';

function formatUploadError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Operation failed.');
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return 'Unable to save photo right now. Make sure your shop status is set to Open in Settings and try again.';
  }
  return raw;
}

interface ImagePickerFieldProps {
  restaurantId?: string;
  restaurantIsActive?: boolean;
  currency?: CurrencyCode;
  ownerId: string;
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  galleryImages: GalleryImage[];
  loadingGallery?: boolean;
  onGalleryUpdated: (nextImages: GalleryImage[]) => void;
  onOpenGalleryManager?: () => void;
  pendingUpload?: CompressedImageResult | null;
  onPendingUploadChange?: (img: CompressedImageResult | null) => void;
  allowCustomUpload?: boolean;
  maxUploadedPhotos?: number;
  planName?: string;
  onOpenUpgrade?: (reason?: string) => void;
}

export function ImagePickerField({
  restaurantId,
  restaurantIsActive = true,
  currency = 'MMK',
  ownerId,
  label,
  value,
  onChange,
  galleryImages,
  loadingGallery = false,
  onGalleryUpdated,
  onOpenGalleryManager,
  pendingUpload = null,
  onPendingUploadChange,
  allowCustomUpload = true,
  maxUploadedPhotos = -1,
  planName = 'Current Plan',
  onOpenUpgrade,
}: ImagePickerFieldProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isPendingSelected = value === PENDING_GALLERY_REF && Boolean(pendingUpload);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const uploadedCount = galleryImages.filter((img) => !img.isSample).length;
  const uploadQuotaReached = maxUploadedPhotos >= 0 && uploadedCount >= maxUploadedPhotos;
  const uploadBlocked = !allowCustomUpload || uploadQuotaReached;

  const selectedGalleryItem =
    galleryImages.find((img) => getGalleryItemRef(img) === value) || null;
  const isUploadedRef = isGalleryRef(value) || (selectedGalleryItem !== null && !selectedGalleryItem.isSample);
  const selectedLabel = isPendingSelected
    ? pendingUpload?.label || 'Uploaded Cover'
    : selectedGalleryItem?.label || (isUploadedRef ? 'Gallery Photo' : 'Selected Photo');
  const previewSrc = isPendingSelected && pendingUpload ? pendingUpload.dataUrl : value;

  function triggerUploadClick() {
    if (!allowCustomUpload) {
      const msg = `Custom photo uploads are disabled on ${planName}. Upgrade to Pro to upload your own photos.`;
      setUploadError(msg);
      onOpenUpgrade?.(msg);
      return;
    }
    if (uploadQuotaReached) {
      const msg = `${planName} allows up to ${maxUploadedPhotos} uploaded photos (${uploadedCount}/${maxUploadedPhotos} used). Upgrade to Pro for more.`;
      setUploadError(msg);
      onOpenUpgrade?.(msg);
      return;
    }
    fileInputRef.current?.click();
  }

  async function handleFilePicked(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || uploading) return;

    if (!allowCustomUpload || uploadQuotaReached) {
      triggerUploadClick();
      return;
    }

    if (restaurantId && !restaurantIsActive) {
      setUploadError('Set your shop status to Open in Settings before uploading new photos.');
      return;
    }

    setUploading(true);
    setUploadError(null);
    try {
      const compressed = await compressImageFile(file);
      if (!restaurantId) {
        if (onPendingUploadChange) {
          onPendingUploadChange(compressed);
          onChange(PENDING_GALLERY_REF);
        }
        return;
      }

      const created = await uploadGalleryImage(restaurantId, ownerId, compressed, currency);
      onGalleryUpdated([created, ...galleryImages]);
      onChange(getGalleryRef(created.restaurantId, created.id));
    } catch (err) {
      setUploadError(formatUploadError(err));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2.5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFilePicked}
        className="hidden"
      />

      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6]">
          {label}
        </label>
        <div className="flex items-center gap-1.5">
          {onOpenGalleryManager && (
            <button
              type="button"
              onClick={onOpenGalleryManager}
              className="min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#4A4E59] dark:text-[#C8CCD6] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <FolderOpen className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>{t.manageGalleryBtn}</span>
            </button>
          )}
          <button
            type="button"
            disabled={uploading}
            onClick={triggerUploadClick}
            className={`min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60 ${
              uploadBlocked
                ? 'bg-[#ECEAE3] dark:bg-[#13161D] text-[#646873] dark:text-[#9499A6] border border-[#E5E3DC] dark:border-white/[0.08]'
                : 'text-[#0B0D11] bg-amber-500 hover:bg-amber-400'
            }`}
          >
            {uploading ? (
              <Loader2 className="w-3 h-3 animate-spin shrink-0" />
            ) : (
              <Upload className="w-3 h-3 shrink-0" />
            )}
            <span>{uploading ? t.uploadingPhoto : t.uploadNewPhoto}</span>
          </button>
        </div>
      </div>

      {/* Selected Photo Preview + Unified Gallery Grid */}
      <div className="p-2.5 rounded-2xl bg-[#F5F4F0] dark:bg-[#1B1F29]/70 border border-[#E5E3DC] dark:border-white/[0.08] space-y-2.5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-11 h-11 rounded-xl overflow-hidden bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] shrink-0">
              <FoodImage src={previewSrc} alt={selectedLabel} fallbackTitle={selectedLabel} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] truncate">
                {selectedLabel}
              </p>
              <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                {isPendingSelected
                  ? 'Will be saved to your gallery'
                  : selectedGalleryItem?.isSample
                    ? 'Starter photo in your gallery'
                    : 'From your photo gallery'}
              </p>
            </div>
          </div>

          <span className="font-mono text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] px-2 py-1 rounded-lg bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] tabular-nums shrink-0">
            {galleryImages.length + (pendingUpload ? 1 : 0)} photos
          </span>
        </div>

        {loadingGallery && galleryImages.length === 0 ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="aspect-[4/3] rounded-xl bg-[#ECEAE3] dark:bg-[#13161D] animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-56 overflow-y-auto pr-0.5">
            {/* Quick Upload Tile inside Gallery */}
            <button
              type="button"
              disabled={uploading}
              onClick={triggerUploadClick}
              className="aspect-[4/3] rounded-xl border-2 border-dashed border-amber-500/45 dark:border-amber-400/40 bg-white/80 dark:bg-[#13161D] hover:bg-amber-500/10 text-[#141720] dark:text-[#F5F3EE] flex flex-col items-center justify-center gap-1 p-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 text-amber-600 dark:text-amber-400 animate-spin" />
              ) : (
                <Plus className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              )}
              <span className="text-[11px] font-bold leading-tight text-center">
                {uploading ? 'Saving...' : uploadBlocked ? 'Limit' : 'Upload'}
              </span>
            </button>

            {pendingUpload && (
              <button
                type="button"
                onClick={() => onChange(PENDING_GALLERY_REF)}
                title={pendingUpload.label}
                className={`relative aspect-[4/3] rounded-xl overflow-hidden border-2 bg-white dark:bg-[#13161D] transition-all cursor-pointer group ${
                  value === PENDING_GALLERY_REF
                    ? 'border-amber-500 dark:border-amber-400 ring-2 ring-amber-500/20'
                    : 'border-transparent hover:border-[#D8D4CA] dark:hover:border-white/20'
                }`}
              >
                <FoodImage
                  src={pendingUpload.dataUrl}
                  alt={pendingUpload.label}
                  fallbackTitle={pendingUpload.label}
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-1.5 py-1">
                  <p className="text-[10px] font-medium text-white truncate text-left">
                    {pendingUpload.label}
                  </p>
                </div>
                {value === PENDING_GALLERY_REF && (
                  <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-amber-500 text-[#0B0D11] flex items-center justify-center shadow-xs">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
              </button>
            )}

            {galleryImages.map((img) => {
              const refUrl = getGalleryItemRef(img);
              const selected = value === refUrl;
              return (
                <button
                  key={`${img.restaurantId}_${img.id}`}
                  type="button"
                  onClick={() => onChange(refUrl)}
                  title={img.label}
                  className={`relative aspect-[4/3] rounded-xl overflow-hidden border-2 bg-white dark:bg-[#13161D] transition-all cursor-pointer group ${
                    selected
                      ? 'border-amber-500 dark:border-amber-400 ring-2 ring-amber-500/20'
                      : 'border-transparent hover:border-[#D8D4CA] dark:hover:border-white/20'
                  }`}
                >
                  <FoodImage src={img.dataUrl} alt={img.label} fallbackTitle={img.label} />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-1.5 py-1">
                    <p className="text-[10px] font-medium text-white truncate text-left">
                      {img.label}
                    </p>
                  </div>
                  {selected && (
                    <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-amber-500 text-[#0B0D11] flex items-center justify-center shadow-xs">
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                  )}
                </button>
              );
            })}

            {galleryImages.length === 0 && !pendingUpload && (
              <div className="col-span-2 sm:col-span-3 flex items-center px-2.5 py-2 text-[11px] text-[#646873] dark:text-[#9499A6] leading-relaxed">
                Your gallery is empty. Upload photos here to reuse them across dishes & shop covers.
              </div>
            )}
          </div>
        )}

        {uploadError && (
          <p className="text-[11px] text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2 leading-relaxed">
            {uploadError}
          </p>
        )}
      </div>
    </div>
  );
}

interface PhotoGallerySheetProps {
  open: boolean;
  onClose: () => void;
  restaurantId: string;
  restaurantIsActive?: boolean;
  currency?: CurrencyCode;
  ownerId: string;
  galleryImages: GalleryImage[];
  loadingGallery?: boolean;
  onGalleryUpdated: (nextImages: GalleryImage[]) => void;
  onSampleHidden?: (sampleId: string) => void;
  onSelectImage?: (imageRef: string) => void;
  selectedUrl?: string;
  allowCustomUpload?: boolean;
  maxUploadedPhotos?: number;
  planName?: string;
  onOpenUpgrade?: (reason?: string) => void;
}

export function PhotoGallerySheet({
  open,
  onClose,
  restaurantId,
  restaurantIsActive = true,
  currency = 'MMK',
  ownerId,
  galleryImages,
  loadingGallery = false,
  onGalleryUpdated,
  onSampleHidden,
  onSelectImage,
  selectedUrl,
  allowCustomUpload = true,
  maxUploadedPhotos = -1,
  planName = 'Current Plan',
  onOpenUpgrade,
}: PhotoGallerySheetProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingLabel, setEditingLabel] = useState('');
  const [savingLabelId, setSavingLabelId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const uploadedCount = galleryImages.filter((img) => !img.isSample).length;
  const uploadQuotaReached = maxUploadedPhotos >= 0 && uploadedCount >= maxUploadedPhotos;

  useEffect(() => {
    if (!open) {
      setErrorMsg(null);
      setEditingId(null);
      setConfirmDeleteId(null);
    }
  }, [open]);

  function handleSheetUploadClick() {
    if (!allowCustomUpload) {
      const msg = `Custom photo uploads are not included on ${planName}.`;
      setErrorMsg(msg);
      onOpenUpgrade?.(msg);
      return;
    }
    if (uploadQuotaReached) {
      const msg = `${planName} upload limit reached (${uploadedCount}/${maxUploadedPhotos} photos). Delete old photos or upgrade to Pro.`;
      setErrorMsg(msg);
      onOpenUpgrade?.(msg);
      return;
    }
    fileInputRef.current?.click();
  }

  async function handleFilesSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0 || uploading) return;

    if (!allowCustomUpload || uploadQuotaReached) {
      handleSheetUploadClick();
      return;
    }

    if (!restaurantIsActive) {
      setErrorMsg('Please set your shop status to Open in Settings before uploading new photos.');
      return;
    }

    const remainingSlots =
      maxUploadedPhotos >= 0 ? Math.max(0, maxUploadedPhotos - uploadedCount) : files.length;
    const filesToUpload = files.slice(0, remainingSlots);
    const trimmedByQuota = filesToUpload.length < files.length;

    setUploading(true);
    setErrorMsg(null);
    let currentList = [...galleryImages];

    try {
      for (let i = 0; i < filesToUpload.length; i++) {
        setUploadProgress(
          filesToUpload.length > 1
            ? `Uploading ${i + 1} of ${filesToUpload.length}...`
            : 'Compressing & saving...'
        );
        const compressed = await compressImageFile(filesToUpload[i]);
        const created = await uploadGalleryImage(restaurantId, ownerId, compressed, currency);
        currentList = [created, ...currentList];
        onGalleryUpdated(currentList);
      }
      if (trimmedByQuota) {
        setErrorMsg(
          `Uploaded ${filesToUpload.length} photo(s). Reached your ${planName} limit of ${maxUploadedPhotos} uploaded photos.`
        );
      }
    } catch (err) {
      setErrorMsg(formatUploadError(err));
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  }

  async function handleSaveRename(img: GalleryImage) {
    if (savingLabelId || !editingLabel.trim()) return;
    setSavingLabelId(img.id);
    setErrorMsg(null);
    try {
      if (img.isSample) {
        const created = await renameSampleGalleryPreset(img, editingLabel, restaurantId, currency);
        if (img.sampleId) {
          onSampleHidden?.(img.sampleId);
        }
        onGalleryUpdated(galleryImages.map((item) => (item.id === img.id ? created : item)));
        if (selectedUrl === getGalleryItemRef(img) && onSelectImage) {
          onSelectImage(getGalleryItemRef(created));
        }
      } else {
        const updated = await updateGalleryImageLabel(img, editingLabel);
        onGalleryUpdated(
          galleryImages.map((item) => (item.id === img.id ? { ...item, label: updated } : item))
        );
      }
      setEditingId(null);
    } catch (err) {
      setErrorMsg(formatUploadError(err));
    } finally {
      setSavingLabelId(null);
    }
  }

  async function handleDelete(img: GalleryImage) {
    if (deletingId) return;
    setDeletingId(img.id);
    setErrorMsg(null);
    try {
      if (img.isSample && img.sampleId) {
        await hideSampleGalleryPreset(
          ownerId,
          img.sampleId,
          restaurantId,
          restaurantIsActive,
          currency
        );
        onSampleHidden?.(img.sampleId);
      } else {
        await deleteGalleryImage(img.restaurantId, img.id);
      }
      onGalleryUpdated(galleryImages.filter((item) => item.id !== img.id));
      setConfirmDeleteId(null);
    } catch (err) {
      setErrorMsg(formatUploadError(err));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      maxWidthClass="sm:max-w-2xl"
      handleStyle="bar"
      ariaLabel={t.photoGalleryTitle}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFilesSelected}
        className="hidden"
      />

      <div
        data-sheet-drag-handle="true"
        className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-3 shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400 border border-amber-500/25 flex items-center justify-center shrink-0">
            <Images className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
              {t.photoGalleryTitle}
            </h3>
            <p className="text-xs text-[#646873] dark:text-[#9499A6] truncate">
              {galleryImages.length} {galleryImages.length === 1 ? 'photo saved' : 'photos saved'} · Reusable across dishes & covers
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-label={t.close}
          onClick={onClose}
          className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] dark:hover:bg-[#232836] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-5 overflow-y-auto overscroll-contain space-y-4 flex-1">
        {/* Upload Callout Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08]">
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#141720] dark:text-[#F5F3EE]">
              Add photos to your gallery
            </p>
            <p className="text-[11px] text-[#646873] dark:text-[#9499A6] mt-0.5 leading-relaxed">
              {uploadProgress ||
                (maxUploadedPhotos >= 0
                  ? `${uploadedCount} / ${maxUploadedPhotos} custom photos uploaded on ${planName}.`
                  : 'Upload your own photos or remove any starter photos you no longer need.')}
            </p>
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={handleSheetUploadClick}
            className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-60 rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Upload className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{uploading ? t.uploadingPhoto : t.uploadPhotosBtn}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl p-3 leading-relaxed">
            {errorMsg}
          </div>
        )}

        {loadingGallery && galleryImages.length === 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="aspect-[4/3] rounded-2xl bg-[#ECEAE3] dark:bg-[#1B1F29] animate-pulse"
              />
            ))}
          </div>
        ) : galleryImages.length === 0 ? (
          <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-[#D8D4CA] dark:border-white/[0.12] space-y-2">
            <Images className="w-7 h-7 text-[#7C808B] dark:text-[#7A808E] mx-auto" />
            <p className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
              Your photo gallery is empty
            </p>
            <p className="text-xs text-[#646873] dark:text-[#9499A6] max-w-xs mx-auto leading-relaxed">
              Upload your own dish and restaurant photos here, or upload directly while adding a menu item.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {galleryImages.map((img) => {
              const refUrl = getGalleryItemRef(img);
              const isSelected = selectedUrl === refUrl;
              const isEditing = editingId === img.id;
              const isConfirmDelete = confirmDeleteId === img.id;

              return (
                <div
                  key={`${img.restaurantId}_${img.id}`}
                  className={`bg-white dark:bg-[#13161D] border rounded-2xl overflow-hidden flex flex-col transition-all ${
                    isSelected
                      ? 'border-amber-500 dark:border-amber-400 ring-2 ring-amber-500/20'
                      : 'border-[#E5E3DC] dark:border-white/[0.08]'
                  }`}
                >
                  <div className="relative aspect-[4/3] bg-[#ECEAE3] dark:bg-[#1B1F29] overflow-hidden">
                    <FoodImage src={img.dataUrl} alt={img.label} fallbackTitle={img.label} />
                    {img.isSample && (
                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-black/60 text-white text-[10px] font-medium">
                        Sample
                      </span>
                    )}
                    {isSelected && (
                      <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-amber-500 text-[#0B0D11] flex items-center justify-center shadow-xs">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </div>

                  <div className="p-2.5 space-y-2 flex-1 flex flex-col justify-between">
                    {isEditing ? (
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.GALLERY_LABEL_MAX}
                          value={editingLabel}
                          onChange={(e) => setEditingLabel(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleSaveRename(img);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                            }
                          }}
                          autoFocus
                          className="flex-1 min-w-0 h-8 px-2 text-xs bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-lg focus:outline-none focus:border-amber-500"
                        />
                        <button
                          type="button"
                          disabled={savingLabelId === img.id}
                          onClick={() => handleSaveRename(img)}
                          aria-label="Save name"
                          className="w-8 h-8 rounded-lg bg-amber-500 text-[#0B0D11] flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-1.5 min-w-0">
                        <p className="text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] truncate">
                          {img.label}
                        </p>
                        {!img.isSample && (
                          <span className="font-mono text-[10px] text-[#7C808B] dark:text-[#7A808E] shrink-0">
                            {img.width}×{img.height}
                          </span>
                        )}
                      </div>
                    )}

                    {isConfirmDelete ? (
                      <div className="flex items-center gap-1 pt-0.5">
                        <button
                          type="button"
                          disabled={deletingId === img.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className="flex-1 h-8 text-[11px] font-semibold text-[#4A4E59] dark:text-[#C8CCD6] bg-[#ECEAE3] dark:bg-[#1B1F29] rounded-lg cursor-pointer"
                        >
                          {t.cancel}
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === img.id}
                          onClick={() => handleDelete(img)}
                          className="flex-1 h-8 text-[11px] font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-lg cursor-pointer"
                        >
                          {deletingId === img.id ? '...' : 'Delete'}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-1 pt-0.5">
                        {onSelectImage ? (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectImage(refUrl);
                              onClose();
                            }}
                            className="flex-1 h-8 px-2 text-[11px] font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-lg transition-colors cursor-pointer"
                          >
                            {isSelected ? 'Selected' : 'Use Photo'}
                          </button>
                        ) : (
                          <span className="text-[11px] text-[#7C808B] dark:text-[#7A808E]">
                            Ready to use
                          </span>
                        )}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label="Rename photo"
                            onClick={() => {
                              setEditingId(img.id);
                              setEditingLabel(img.label);
                              setConfirmDeleteId(null);
                            }}
                            className="w-8 h-8 rounded-lg text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE] hover:bg-[#F5F4F0] dark:hover:bg-[#1B1F29] flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Delete photo"
                            onClick={() => {
                              setConfirmDeleteId(img.id);
                              setEditingId(null);
                            }}
                            className="w-8 h-8 rounded-lg text-[#646873] dark:text-[#9499A6] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="px-5 py-3.5 pb-safe border-t border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0] dark:bg-[#0B0D11] flex items-center justify-end shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[42px] px-5 py-2 text-xs font-bold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:bg-[#ECEAE3] rounded-xl cursor-pointer transition-colors"
        >
          {t.close}
        </button>
      </div>
    </BottomSheet>
  );
}
