import React, { useState, useEffect, useCallback } from 'react';
import { Upload, Clipboard, FileUp, Sparkles, Plus, Minus, Type } from 'lucide-react';
import { analyzeMangaPage } from './services/geminiService';
import { GalleryItem, TranslationItem } from './types';
import { MangaPage } from './components/MangaPage';

const STORAGE_KEY = 'manga_translatr_gallery';

const App: React.FC = () => {
  // Initialize from localStorage
  const [gallery, setGallery] = useState<GalleryItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error("Failed to load gallery from storage", e);
      return [];
    }
  });

  const [globalFontScale, setGlobalFontScale] = useState(1);
  const [queue, setQueue] = useState<{id: string; src: string}[]>([]);
  const [activeCount, setActiveCount] = useState(0);

  // Sync gallery to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(gallery));
    } catch (e) {
      if (e instanceof DOMException && e.name === 'QuotaExceededError') {
        console.warn("Storage quota exceeded. Some history might not be saved.");
      }
    }
  }, [gallery]);

  // Recovery: On mount, re-queue any items that were left unfinished
  useEffect(() => {
    const pendingItems = gallery
      .filter(item => item.status === 'queued' || item.status === 'analyzing')
      .map(item => ({ id: item.id, src: item.src }));
    
    if (pendingItems.length > 0) {
      setQueue(prev => [...prev, ...pendingItems]);
    }
  }, []); // Run once on mount

  // Core processing logic separated from UI
  const processItem = useCallback(async (id: string, base64: string) => {
    setGallery(prev => prev.map(item => 
      item.id === id ? { ...item, status: 'analyzing', errorMessage: undefined } : item
    ));

    try {
      const base64Data = base64.split(',')[1];
      const results = await analyzeMangaPage(base64Data);
      
      setGallery(prev => prev.map(item => 
        item.id === id 
          ? { ...item, status: 'complete', translations: results }
          : item
      ));
    } catch (error: any) {
      console.error(error);
      setGallery(prev => prev.map(item => 
        item.id === id 
          ? { 
              ...item, 
              status: 'error', 
              errorMessage: error.message || '识别失败，请检查网络或图片' 
            }
          : item
      ));
    }
  }, []);

  // Queue Processor
  useEffect(() => {
    const processNext = async () => {
      if (queue.length > 0 && activeCount < 2) {
        const nextItem = queue[0];
        setQueue(prev => prev.slice(1));
        setActiveCount(prev => prev + 1);
        try {
          await processItem(nextItem.id, nextItem.src);
        } finally {
          setActiveCount(prev => prev - 1);
        }
      }
    };
    processNext();
  }, [queue, activeCount, processItem]);

  const addImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      const newId = Date.now().toString() + Math.random().toString(36).substring(7);
      
      const newItem: GalleryItem = {
        id: newId,
        src: result,
        translations: [],
        status: 'queued',
        timestamp: Date.now()
      };

      setGallery(prev => [newItem, ...prev]);
      setQueue(prev => [...prev, { id: newId, src: result }]);
    };
    reader.readAsDataURL(file);
  };

  const handleRetry = (id: string) => {
    const item = gallery.find(i => i.id === id);
    if (!item) return;
    if (item.status === 'queued' || item.status === 'analyzing') return;

    setGallery(prev => prev.map(g => 
      g.id === id ? { ...g, status: 'queued', translations: [], errorMessage: undefined } : g
    ));
    setQueue(prev => [...prev, { id: item.id, src: item.src }]);
  };

  const handlePaste = useCallback((e: ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.indexOf('image') !== -1) {
        const file = item.getAsFile();
        if (file) addImage(file);
      }
    }
  }, []);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files) as File[];
    files.filter(f => f.type.startsWith('image/')).forEach(addImage);
  };

  const handleDelete = (id: string) => {
    setGallery(prev => prev.filter(item => item.id !== id));
    setQueue(prev => prev.filter(item => item.id !== id));
  };

  const handleUpdateBubble = (galleryId: string, bubbleId: string, updates: Partial<TranslationItem>) => {
    setGallery(prev => prev.map(item => {
      if (item.id !== galleryId) return item;
      return {
        ...item,
        translations: item.translations.map(t => 
          t.id === bubbleId ? { ...t, ...updates } : t
        )
      };
    }));
  };

  const adjustGlobalFont = (delta: number) => {
    setGlobalFontScale(prev => {
      const newVal = prev + delta;
      return Math.max(0.5, Math.min(3.0, Number(newVal.toFixed(1))));
    });
  };

  useEffect(() => {
    window.addEventListener('paste', handlePaste as unknown as EventListener);
    return () => window.removeEventListener('paste', handlePaste as unknown as EventListener);
  }, [handlePaste]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200 shadow-sm">
        <div className="max-w-[1400px] mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-indigo-600" />
            <h1 className="text-xl font-bold bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent hidden sm:block">
              MangaTranslatr
            </h1>
          </div>

          <div className="flex items-center gap-3 sm:gap-6">
            <div className="flex items-center gap-2 bg-slate-100/80 rounded-lg p-1 border border-slate-200">
              <div className="px-2 text-slate-400">
                <Type className="w-4 h-4" />
              </div>
              <button 
                onClick={() => adjustGlobalFont(-0.1)} 
                className="p-1.5 hover:bg-white hover:shadow-sm rounded-md text-slate-600 transition-all active:scale-95"
                title="减小字号"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono font-medium w-12 text-center text-slate-600">
                {Math.round(globalFontScale * 100)}%
              </span>
              <button 
                onClick={() => adjustGlobalFont(0.1)} 
                className="p-1.5 hover:bg-white hover:shadow-sm rounded-md text-slate-600 transition-all active:scale-95"
                title="增大字号"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="h-6 w-px bg-slate-200 hidden sm:block"></div>

            <div className="flex items-center gap-3">
               <label className="cursor-pointer bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg transition-colors flex items-center gap-2 shadow-sm shadow-indigo-200 active:transform active:scale-95">
                 <Plus className="w-4 h-4" />
                 <span className="hidden sm:inline font-medium">添加图片</span>
                 <input 
                   type="file" 
                   className="hidden" 
                   accept="image/*" 
                   multiple
                   onChange={(e) => {
                     if (e.target.files) {
                       Array.from(e.target.files).forEach(addImage);
                     }
                     e.target.value = '';
                   }}
                 />
               </label>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto p-4 md:p-8 min-h-[calc(100vh-4rem)]">
        {gallery.length === 0 && (
          <div 
            className="h-[60vh] border-4 border-dashed border-slate-200 rounded-3xl flex flex-col items-center justify-center bg-white hover:border-indigo-300 hover:bg-slate-50 transition-all cursor-pointer group animate-in fade-in zoom-in duration-500"
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => document.getElementById('main-upload')?.click()}
          >
            <div className="w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
              <Upload className="w-10 h-10 text-indigo-500" />
            </div>
            <h2 className="text-2xl font-bold text-slate-700 mb-2">拖放或粘贴漫画截图</h2>
            <p className="text-slate-400 mb-8">数据将保存在本地浏览器中</p>
            
            <button className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-medium shadow-lg shadow-indigo-200 hover:bg-indigo-700 hover:shadow-indigo-300 transition-all flex items-center gap-2 pointer-events-none">
              <FileUp className="w-5 h-5" />
              选择图片
            </button>
            <input 
              id="main-upload" 
              type="file" 
              className="hidden" 
              accept="image/*"
              multiple
              onChange={(e) => {
                 if (e.target.files) Array.from(e.target.files).forEach(addImage);
              }}
            />
          </div>
        )}

        <div className="space-y-8">
           {gallery.map((item) => (
             <MangaPage 
               key={item.id} 
               item={item} 
               onDelete={handleDelete}
               onRetry={handleRetry}
               onUpdateBubble={handleUpdateBubble}
               globalFontScale={globalFontScale}
             />
           ))}
        </div>
        
        {gallery.length > 0 && (
          <div className="text-center text-slate-400 text-sm mt-12 pb-8">
            <p>继续粘贴或拖拽图片以添加到列表</p>
            <button 
              onClick={() => {
                if (window.confirm("确定要清空所有历史记录吗？")) {
                  setGallery([]);
                  localStorage.removeItem(STORAGE_KEY);
                }
              }}
              className="mt-4 text-slate-300 hover:text-red-400 transition-colors"
            >
              清空历史
            </button>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;