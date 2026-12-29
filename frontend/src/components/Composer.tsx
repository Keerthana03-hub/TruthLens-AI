import React, { useState, useRef, useCallback } from 'react';
import {
  Send,
  Image as ImageIcon,
  Video,
  Music,
  Link as LinkIcon,
  Upload,
  AlertCircle,
  X,
  ListFilter,
} from 'lucide-react';
import type { UploadedMediaItem, MediaType, ExtractedClaim } from '../types';
import { FilePreview } from './FilePreview';
import { UrlPreviewCard } from './UrlPreviewCard';
import { ClaimReviewModal } from './ClaimReviewModal';
import { extractClaims } from '../api/service';

interface ComposerProps {
  onSendMessage: (payload: {
    text: string;
    media: UploadedMediaItem[];
    url?: string;
  }) => void;
  onSendCustomClaims?: (claims: ExtractedClaim[], query: string) => void;
  isLoading: boolean;
  initialPrompt?: string;
}

export function Composer({
  onSendMessage,
  onSendCustomClaims,
  isLoading,
  initialPrompt = '',
}: ComposerProps) {
  const [inputText, setInputText] = useState(initialPrompt);
  const [attachedMedia, setAttachedMedia] = useState<UploadedMediaItem[]>([]);
  const [urlInputMode, setUrlInputMode] = useState(false);
  const [urlValue, setUrlValue] = useState('');
  const [urlError, setUrlError] = useState<string | undefined>(undefined);
  const [confirmedUrl, setConfirmedUrl] = useState<string | undefined>(undefined);
  const [validationWarning, setValidationWarning] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isExtractingClaims, setIsExtractingClaims] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [extractedClaimsList, setExtractedClaimsList] = useState<ExtractedClaim[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const acceptedTypesRef = useRef<string>('');

  const [prevPrompt, setPrevPrompt] = useState(initialPrompt);
  if (initialPrompt !== prevPrompt) {
    setPrevPrompt(initialPrompt);
    setInputText(initialPrompt);
  }

  // URL format validator
  const validateUrl = (rawUrl: string): boolean => {
    if (!rawUrl.trim()) return false;
    try {
      const parsed = new URL(rawUrl.trim());
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  };

  const handleAddUrl = () => {
    const trimmed = urlValue.trim();
    if (!trimmed) {
      setUrlError('Please enter a URL');
      return;
    }

    if (!validateUrl(trimmed)) {
      setUrlError('Invalid URL. Please enter a valid address beginning with http:// or https://');
      return;
    }

    setConfirmedUrl(trimmed);
    setUrlValue('');
    setUrlError(undefined);
    setUrlInputMode(false);
  };

  // Format file size
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Validate and handle file additions
  const processFiles = (files: FileList | File[]) => {
    setValidationWarning(null);
    const newItems: UploadedMediaItem[] = [];

    const allowedImageExts = ['png', 'jpg', 'jpeg', 'webp'];
    const allowedVideoExts = ['mp4', 'mov', 'webm'];
    const allowedAudioExts = ['mp3', 'wav', 'm4a', 'webm'];

    Array.from(files).forEach((file) => {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';

      let mediaType: MediaType | null = null;
      let maxSizeMb = 10;

      if (allowedImageExts.includes(ext) || file.type.startsWith('image/')) {
        mediaType = 'image';
        maxSizeMb = 10;
      } else if (allowedVideoExts.includes(ext) || file.type.startsWith('video/')) {
        mediaType = 'video';
        maxSizeMb = 50;
      } else if (allowedAudioExts.includes(ext) || file.type.startsWith('audio/')) {
        mediaType = 'audio';
        maxSizeMb = 20;
      }

      if (!mediaType) {
        setValidationWarning(
          `Unsupported file format: "${file.name}". Supported: PNG, JPG, WEBP, MP4, MOV, WEBM, MP3, WAV, M4A.`
        );
        return;
      }

      if (file.size > maxSizeMb * 1024 * 1024) {
        setValidationWarning(
          `File "${file.name}" exceeds the ${maxSizeMb}MB maximum limit for ${mediaType} files.`
        );
        return;
      }

      const previewUrl = mediaType === 'image' ? URL.createObjectURL(file) : undefined;

      newItems.push({
        id: `media-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        file,
        previewUrl,
        mediaType,
        name: file.name,
        sizeFormatted: formatFileSize(file.size),
      });
    });

    if (newItems.length > 0) {
      setAttachedMedia((prev) => [...prev, ...newItems]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(e.target.files);
      // Reset input value so re-selecting same file triggers change
      e.target.value = '';
    }
  };

  const handleTriggerUpload = (accept: string) => {
    acceptedTypesRef.current = accept;
    if (fileInputRef.current) {
      fileInputRef.current.accept = accept;
      fileInputRef.current.click();
    }
  };

  const handleRemoveMedia = (id: string) => {
    setAttachedMedia((prev) => prev.filter((item) => item.id !== id));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleSubmit = () => {
    if (isLoading) return;

    const textToSend = inputText.trim();
    if (!textToSend && attachedMedia.length === 0 && !confirmedUrl) {
      setValidationWarning('Please enter a claim statement, article URL, or upload media to verify.');
      return;
    }

    onSendMessage({
      text: textToSend,
      media: attachedMedia,
      url: confirmedUrl,
    });

    // Reset composer state
    setInputText('');
    setAttachedMedia([]);
    setConfirmedUrl(undefined);
    setUrlError(undefined);
    setValidationWarning(null);
  };

  // Drag and Drop handlers
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  }, []);

  const handleReviewClaims = async () => {
    const queryText = inputText.trim() || confirmedUrl || '';
    if (!queryText) return;
    setIsExtractingClaims(true);
    const res = await extractClaims(queryText, confirmedUrl ? 'url' : 'text', confirmedUrl);
    setIsExtractingClaims(false);
    if (res.success && res.data && res.data.claims.length > 0) {
      setExtractedClaimsList(res.data.claims);
      setReviewModalOpen(true);
    } else {
      setValidationWarning(res.error || 'No distinct claims could be segmented from input.');
    }
  };

  const handleConfirmCustomClaims = (editedClaims: ExtractedClaim[]) => {
    setReviewModalOpen(false);
    if (onSendCustomClaims) {
      onSendCustomClaims(editedClaims, inputText.trim() || confirmedUrl || 'Multi-claim verification');
    } else {
      handleSubmit();
    }
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`rounded-2xl transition-all duration-200 border shadow-md dark:shadow-2xl relative ${
        isDragOver
          ? 'border-cyan-400 bg-cyan-950/20 ring-2 ring-cyan-400/30'
          : 'bg-white dark:bg-navy-900/95 border-slate-200 dark:border-navy-750'
      }`}
    >
      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        multiple
        className="hidden"
        aria-hidden="true"
      />

      {/* Validation Warning Notice */}
      {validationWarning && (
        <div className="mx-4 mt-3 p-2.5 rounded-xl bg-amber-950/40 border border-amber-800/60 text-xs text-amber-300 flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
            <span>{validationWarning}</span>
          </div>
          <button
            onClick={() => setValidationWarning(null)}
            className="text-amber-400 hover:text-amber-200 p-0.5 cursor-pointer"
            aria-label="Dismiss warning"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Attached Media Previews Bar */}
      {attachedMedia.length > 0 && (
        <div className="p-3 pb-0 flex flex-wrap gap-2">
          {attachedMedia.map((item) => (
            <FilePreview key={item.id} media={item} onRemove={handleRemoveMedia} />
          ))}
        </div>
      )}

      {/* Attached URL Preview Bar */}
      {confirmedUrl && (
        <div className="p-3 pb-0">
          <UrlPreviewCard
            url={confirmedUrl}
            isValid={true}
            onRemove={() => setConfirmedUrl(undefined)}
          />
        </div>
      )}

      {/* Dedicated URL Input Mode Modal / Inset */}
      {urlInputMode && (
        <div className="p-3 bg-slate-950/60 dark:bg-navy-950/80 border-b border-slate-800/80 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-cyan-400 flex items-center gap-1.5">
              <LinkIcon className="w-3.5 h-3.5" />
              Analyze News Article or Social Media Post URL
            </span>
            <button
              onClick={() => {
                setUrlInputMode(false);
                setUrlError(undefined);
              }}
              className="text-slate-400 hover:text-slate-200 p-1"
              aria-label="Close URL input mode"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="url"
              value={urlValue}
              onChange={(e) => {
                setUrlValue(e.target.value);
                if (urlError) setUrlError(undefined);
              }}
              placeholder="https://example.com/breaking-news-article"
              className="flex-1 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 font-mono"
            />
            <button
              type="button"
              onClick={handleAddUrl}
              className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium cursor-pointer transition-colors"
            >
              Attach Link
            </button>
          </div>

          {urlError && (
            <span className="text-xs text-rose-500 dark:text-rose-400 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" />
              {urlError}
            </span>
          )}
        </div>
      )}

      {/* Drag & Drop Overlay Text */}
      {isDragOver && (
        <div className="p-8 text-center text-cyan-600 dark:text-cyan-400 font-medium text-sm flex items-center justify-center gap-2">
          <Upload className="w-5 h-5 animate-bounce" />
          <span>Drop media files here for investigative inspection...</span>
        </div>
      )}

      {/* Textarea Area */}
      {!isDragOver && (
        <div className="p-3 sm:p-4">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            rows={2}
            placeholder="Paste a claim, viral headline, social media post, or link to investigate..."
            className="w-full bg-transparent border-0 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-0 resize-none min-h-[50px] leading-relaxed"
            aria-label="Claim or news statement input"
          />

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-navy-800">
            {/* Multimodal Upload & Tool Buttons */}
            <div className="flex items-center gap-1 sm:gap-1.5 text-xs text-slate-600 dark:text-slate-400">
              <button
                type="button"
                onClick={() => handleTriggerUpload('.png,.jpg,.jpeg,.webp')}
                className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-navy-800 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Upload image (PNG, JPG, WEBP • Max 10MB)"
                aria-label="Upload image"
              >
                <ImageIcon className="w-4 h-4 text-cyan-500" />
                <span className="hidden sm:inline">Image</span>
              </button>

              <button
                type="button"
                onClick={() => handleTriggerUpload('.mp4,.mov,.webm')}
                className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-navy-800 hover:text-purple-600 dark:hover:text-purple-400 transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Upload video clip (MP4, MOV, WEBM • Max 50MB)"
                aria-label="Upload video"
              >
                <Video className="w-4 h-4 text-purple-500" />
                <span className="hidden sm:inline">Video</span>
              </button>

              <button
                type="button"
                onClick={() => handleTriggerUpload('.mp3,.wav,.m4a,.webm')}
                className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-navy-800 hover:text-teal-600 dark:hover:text-teal-400 transition-colors flex items-center gap-1.5 cursor-pointer"
                title="Upload voice note or audio (MP3, WAV, M4A • Max 20MB)"
                aria-label="Upload audio"
              >
                <Music className="w-4 h-4 text-teal-500" />
                <span className="hidden sm:inline">Audio</span>
              </button>

              <button
                type="button"
                onClick={() => setUrlInputMode((prev) => !prev)}
                className={`p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
                  urlInputMode || confirmedUrl
                    ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-300'
                    : 'hover:bg-slate-100 dark:hover:bg-navy-800 hover:text-cyan-600 dark:hover:text-cyan-400'
                }`}
                title="Attach article or post URL"
                aria-label="Attach article link"
              >
                <LinkIcon className="w-4 h-4 text-cyan-500" />
                <span className="hidden sm:inline">URL Link</span>
              </button>
            </div>

            {/* Analyze / Send Button */}
            <div className="flex items-center gap-2">
              {(inputText.trim().length > 25 || confirmedUrl) && (
                <button
                  type="button"
                  onClick={handleReviewClaims}
                  disabled={isLoading || isExtractingClaims}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700/80 text-cyan-700 dark:text-cyan-400 hover:text-cyan-800 dark:hover:text-cyan-300 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  title="Segment text into individual verifiable claims to inspect or edit before checking"
                >
                  <ListFilter className="w-3.5 h-3.5" />
                  <span>{isExtractingClaims ? 'Segmenting...' : 'Review Claims'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSubmit}
                disabled={isLoading || (!inputText.trim() && attachedMedia.length === 0 && !confirmedUrl)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-lg shadow-cyan-600/20 transition-all cursor-pointer"
                aria-label="Analyze claim with TruthLens AI"
              >
                {isLoading ? (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Investigating...</span>
                  </span>
                ) : (
                  <>
                    <span>Analyze</span>
                    <Send className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 7 Claim Review Modal */}
      <ClaimReviewModal
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        claims={extractedClaimsList}
        onConfirmVerify={handleConfirmCustomClaims}
        isVerifying={isLoading}
      />
    </div>
  );
}
