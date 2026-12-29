import { Image as ImageIcon, Video, Music, X } from 'lucide-react';
import type { UploadedMediaItem } from '../types';

interface FilePreviewProps {
  media: UploadedMediaItem;
  onRemove: (id: string) => void;
}

export function FilePreview({ media, onRemove }: FilePreviewProps) {
  const getIcon = () => {
    switch (media.mediaType) {
      case 'image':
        return <ImageIcon className="w-4 h-4 text-cyan-400" />;
      case 'video':
        return <Video className="w-4 h-4 text-purple-400" />;
      case 'audio':
        return <Music className="w-4 h-4 text-teal-400" />;
    }
  };

  return (
    <div className="relative group inline-flex items-center gap-2.5 p-2 pr-3 rounded-xl bg-slate-900/90 dark:bg-navy-900/90 border border-slate-800 dark:border-navy-750 text-xs shadow-md">
      {/* Thumbnail or icon */}
      <div className="w-9 h-9 rounded-lg bg-slate-800 dark:bg-navy-800 flex items-center justify-center overflow-hidden shrink-0 border border-slate-700/60">
        {media.previewUrl && media.mediaType === 'image' ? (
          <img
            src={media.previewUrl}
            alt="Preview"
            className="w-full h-full object-cover"
          />
        ) : (
          getIcon()
        )}
      </div>

      {/* File Info */}
      <div className="overflow-hidden max-w-[160px] sm:max-w-[200px]">
        <p className="font-medium text-slate-200 dark:text-slate-100 truncate text-xs" title={media.name}>
          {media.name}
        </p>
        <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
          <span className="capitalize">{media.mediaType}</span>
          <span>•</span>
          <span className="font-mono">{media.sizeFormatted}</span>
        </div>
      </div>

      {/* Remove Button */}
      <button
        type="button"
        onClick={() => onRemove(media.id)}
        className="p-1 rounded-md text-slate-400 hover:text-rose-400 hover:bg-slate-800 dark:hover:bg-navy-800 transition-colors ml-1 cursor-pointer"
        aria-label={`Remove file ${media.name}`}
        title="Remove file"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
