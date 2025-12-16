export interface BoundingBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export interface TranslationItem {
  id: string;
  originalText?: string;
  translatedText: string;
  box: BoundingBox;
  fontSizeScale?: number;
}

export interface ProcessingState {
  status: 'idle' | 'queued' | 'analyzing' | 'complete' | 'error';
  message?: string;
}

export interface GalleryItem {
  id: string;
  src: string;
  translations: TranslationItem[];
  status: ProcessingState['status'];
  errorMessage?: string;
  timestamp: number;
}