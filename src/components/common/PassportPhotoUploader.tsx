import React, { useRef, useState } from 'react';
import { Camera, Trash2, Upload } from 'lucide-react';
import { apiClient } from '../../services/apiClient';

interface PassportPhotoUploaderProps {
  value?: string;
  initials?: string;
  studentName?: string;
  onChange: (dataUrl: string | undefined) => void;
  compact?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  helperText?: string;
}

const TARGET_WIDTH = 280;
const TARGET_HEIGHT = 360; // Standard 7:9 (35mm x 45mm) passport photo aspect ratio

export const PassportPhotoUploader: React.FC<PassportPhotoUploaderProps> = ({
  value,
  initials,
  studentName,
  onChange,
  compact = false,
  readOnly = false,
  disabled = false,
  helperText = 'Passport size (35×45 mm). Auto-cropped cleanly for ID & Report Cards.',
}) => {
  const computedInitials =
    initials ||
    (studentName
      ? studentName
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part.charAt(0))
          .join('')
          .toUpperCase()
      : 'ST');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file (JPG, PNG, or WEBP).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image is too large (max 10 MB).');
      return;
    }

    setProcessing(true);
    const reader = new FileReader();
    reader.onerror = () => {
      setProcessing(false);
      setError('Could not read the selected image file.');
    };
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => {
        setProcessing(false);
        setError('Selected file could not be decoded as an image.');
      };
      img.onload = async () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = TARGET_WIDTH;
          canvas.height = TARGET_HEIGHT;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            setProcessing(false);
            setError('Browser image processing is unavailable.');
            return;
          }

          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT);

          const targetRatio = TARGET_WIDTH / TARGET_HEIGHT;
          const imgRatio = img.width / img.height;

          let sx = 0;
          let sy = 0;
          let sWidth = img.width;
          let sHeight = img.height;

          if (imgRatio > targetRatio) {
            sWidth = img.height * targetRatio;
            sx = (img.width - sWidth) / 2;
          } else {
            sHeight = img.width / targetRatio;
            // Bias slightly higher for portrait faces when vertically cropping
            sy = Math.max(0, (img.height - sHeight) * 0.28);
          }

          ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, TARGET_WIDTH, TARGET_HEIGHT);
          let dataUrl = canvas.toDataURL('image/jpeg', 0.84);
          if (dataUrl.length > 260000) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.68);
          }

          // Prefer storing a lightweight /uploads/... server URL rather than a base64 blob
          let resolvedUrl = dataUrl;
          try {
            const safeName = (studentName || 'passport')
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '_')
              .slice(0, 32);
            const uploaded = await apiClient.uploadServerFile({
              filename: `${safeName}_photo.jpg`,
              data_base64: dataUrl,
              mime_type: 'image/jpeg',
            });
            if (uploaded.success && uploaded.url) {
              resolvedUrl = uploaded.url;
            }
          } catch {
            // Fall back cleanly to DataURL when offline
          }

          setProcessing(false);
          onChange(resolvedUrl);
        } catch {
          setProcessing(false);
          setError('Failed to process passport photo.');
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className={`flex ${compact ? 'items-center gap-3' : 'flex-col sm:flex-row sm:items-center gap-4'}`}>
      <div
        className={`${
          compact ? 'w-[70px] h-[90px]' : 'w-[84px] h-[108px]'
        } rounded-lg border border-slate-300 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center relative`}
        title={studentName ? `${studentName} Passport Photo` : 'Passport Photo (35x45mm)'}
      >
        {value ? (
          <img
            src={value}
            alt={studentName ? `${studentName} passport photo` : 'Passport photo'}
            decoding="async"
            className="w-full h-full object-cover object-top"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-slate-400 p-2 text-center">
            <span className="font-bold text-slate-600 text-sm uppercase">{computedInitials}</span>
            <span className="text-[9px] uppercase tracking-wide mt-0.5 leading-tight">35×45 mm</span>
          </div>
        )}
      </div>

      {!readOnly && (
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              disabled={disabled || processing}
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={disabled || processing}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              {value ? <Camera className="w-3.5 h-3.5" /> : <Upload className="w-3.5 h-3.5" />}
              <span>{processing ? 'Cropping...' : value ? 'Change Passport Photo' : 'Add Passport Photo'}</span>
            </button>

            {value && (
              <button
                type="button"
                disabled={disabled || processing}
                onClick={() => {
                  setError(null);
                  onChange(undefined);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 disabled:opacity-60 text-rose-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            )}
          </div>

          <p className="text-[11px] text-slate-500 leading-snug">{helperText}</p>
          {error && <p className="text-[11px] text-rose-600 font-medium">{error}</p>}
        </div>
      )}
    </div>
  );
};
