import React, { useState, useRef, useEffect } from 'react';
import { X, AlertCircle, CheckCircle2, Clock, RefreshCw } from 'lucide-react';
import { GalleryItem, TranslationItem } from '../types';
import { BubbleOverlay } from './BubbleOverlay';
import { LoadingSpinner } from './LoadingSpinner';

interface MangaPageProps {
  item: GalleryItem;
  onDelete: (id: string) => void;
  onRetry: (id: string) => void;
  onUpdateBubble: (galleryId: string, bubbleId: string, updates: Partial<TranslationItem>) => void;
  globalFontScale: number;
}

export const MangaPage: React.FC<MangaPageProps> = ({ item, onDelete, onRetry, onUpdateBubble, globalFontScale }) => {
  // We need to track the *rendered* dimensions of the image, not the natural dimensions.
  // This ensures that the mouse drag delta (in pixels) corresponds 1:1 with the overlay movement (in percentage converted back to pixels).
  const [renderedBounds, setRenderedBounds] = useState<{ width: number; height: number } | null>(null);
  const imageRef = useRef<HTMLImageElement>(null);

  const updateDimensions = () => {
    if (imageRef.current) {
      const { offsetWidth, offsetHeight } = imageRef.current;
      setRenderedBounds(prev => {
        // Only update if dimensions actually changed to avoid render loops
        if (prev && prev.width === offsetWidth && prev.height === offsetHeight) return prev;
        return { width: offsetWidth, height: offsetHeight };
      });
    }
  };

  useEffect(() => {
    // Initial check in case image is already loaded
    if (imageRef.current?.complete) {
      updateDimensions();
    }

    const resizeObserver = new ResizeObserver(() => {
      updateDimensions();
    });

    if (imageRef.current) {
      resizeObserver.observe(imageRef.current);
    }

    window.addEventListener('resize', updateDimensions);
    
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateDimensions);
    };
  }, [item.src]);

  const canRetry = item.status === 'error' || item.status === 'complete';

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden mb-8 animate-in slide-in-from-top-4 duration-500">
      {/* Header Bar */}
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-slate-500">
            ID: {item.id.slice(-6)}
          </span>
          {item.status === 'queued' && (
             <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full flex items-center gap-1">
               <Clock className="w-3 h-3" /> 排队中...
             </span>
          )}
          {item.status === 'analyzing' && (
             <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full flex items-center gap-1">
               处理中...
             </span>
          )}
          {item.status === 'complete' && (
             <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full flex items-center gap-1">
               <CheckCircle2 className="w-3 h-3" /> 完成 ({item.translations.length} 处)
             </span>
          )}
          {item.status === 'error' && (
             <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full flex items-center gap-1">
               <AlertCircle className="w-3 h-3" /> 失败
             </span>
          )}
        </div>
        
        <div className="flex items-center gap-1">
          {canRetry && (
            <button
              onClick={() => onRetry(item.id)}
              className="p-1.5 hover:bg-slate-200 rounded-full text-slate-400 hover:text-indigo-600 transition-colors mr-1"
              title="重新翻译"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}
          <button 
            onClick={() => onDelete(item.id)}
            className="p-1.5 hover:bg-slate-200 rounded-full text-slate-400 hover:text-red-500 transition-colors"
            title="删除"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Image Area */}
      <div className="relative min-h-[200px] bg-slate-100 flex items-center justify-center">
        {/* 
          Container: Changed to w-full to ensure it fills the 1.5x wider container.
          Removed 'inline-block' so it behaves like a layout block that follows the container's width.
        */}
        <div className="relative w-full">
            <img 
              ref={imageRef}
              src={item.src} 
              alt="Manga" 
              // Changed: Use w-full and remove max-h limit to let the image grow to fill the 1.5x width
              className="w-full h-auto block" 
              onLoad={updateDimensions}
            />
            
            {/* Overlays */}
            {renderedBounds && item.translations.map((t) => (
              <BubbleOverlay 
                key={t.id} 
                item={t} 
                imageWidth={renderedBounds.width}
                imageHeight={renderedBounds.height}
                onUpdate={(updates) => onUpdateBubble(item.id, t.id, updates)}
                globalScale={globalFontScale}
              />
            ))}
        </div>

        {/* Loading Overlay */}
        {item.status === 'analyzing' && (
          <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] flex items-center justify-center z-20">
             <LoadingSpinner />
          </div>
        )}
        
        {/* Queued Overlay */}
        {item.status === 'queued' && (
          <div className="absolute inset-0 bg-white/30 flex items-center justify-center z-20">
             <div className="bg-white/80 backdrop-blur-sm px-4 py-2 rounded-full shadow-sm text-slate-500 flex items-center gap-2">
                <Clock className="w-4 h-4 animate-pulse" /> 等待翻译中...
             </div>
          </div>
        )}

        {/* Error Overlay */}
        {item.status === 'error' && (
          <div className="absolute inset-0 bg-white/80 flex flex-col items-center justify-center z-20 text-center p-4">
             <AlertCircle className="w-10 h-10 text-red-400 mb-2" />
             <p className="text-slate-600 font-medium">翻译出错</p>
             <p className="text-sm text-slate-400">{item.errorMessage}</p>
          </div>
        )}
      </div>
    </div>
  );
};