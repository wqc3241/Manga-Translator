import React from 'react';
import { Loader2 } from 'lucide-react';

export const LoadingSpinner: React.FC = () => {
  return (
    <div className="flex flex-col items-center justify-center p-8 space-y-4 bg-white/90 backdrop-blur-sm rounded-xl shadow-lg border border-gray-100">
      <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
      <div className="text-center">
        <p className="text-gray-800 font-semibold text-lg">正在识别与翻译...</p>
        <p className="text-gray-500 text-sm">Gemini 正在阅读您的漫画页面</p>
      </div>
    </div>
  );
};
