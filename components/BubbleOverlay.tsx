import React, { useMemo, useState, useEffect, useRef } from 'react';
import { TranslationItem, BoundingBox } from '../types';

interface BubbleOverlayProps {
  item: TranslationItem;
  imageWidth: number;
  imageHeight: number;
  onUpdate: (updates: Partial<TranslationItem>) => void;
  globalScale: number;
}

type DragType = 'move' | 'nw' | 'ne' | 'sw' | 'se' | null;

export const BubbleOverlay: React.FC<BubbleOverlayProps> = ({ item, imageWidth, imageHeight, onUpdate, globalScale }) => {
  const { translatedText } = item;

  // State
  const [currentBox, setCurrentBox] = useState<BoundingBox>(item.box);
  const [dragType, setDragType] = useState<DragType>(null);
  const [isHovered, setIsHovered] = useState(false);
  
  // Refs for drag calculations (stable across renders)
  const startPosRef = useRef({ x: 0, y: 0 });
  const startBoxRef = useRef<BoundingBox>(item.box);

  // Sync props to state when not dragging (handles external updates)
  useEffect(() => {
    if (dragType === null) {
      setCurrentBox(item.box);
    }
  }, [item.box, dragType]);

  // Handle Drag Events
  useEffect(() => {
    if (!dragType) return;

    const handleMouseMove = (e: MouseEvent) => {
      e.preventDefault();
      
      const deltaXPixels = e.clientX - startPosRef.current.x;
      const deltaYPixels = e.clientY - startPosRef.current.y;

      const dX = deltaXPixels / imageWidth;
      const dY = deltaYPixels / imageHeight;

      const sBox = startBoxRef.current;
      let newBox = { ...sBox };
      const clamp = (val: number) => Math.max(0, Math.min(1, val));

      // Drag Logic
      if (dragType === 'move') {
        const w = sBox.xmax - sBox.xmin;
        const h = sBox.ymax - sBox.ymin;
        
        newBox.xmin = sBox.xmin + dX;
        newBox.ymin = sBox.ymin + dY;
        
        // Simple bounds checking to keep somewhat on screen
        if (newBox.xmin < -0.1) newBox.xmin = -0.1;
        if (newBox.ymin < -0.1) newBox.ymin = -0.1;
        if (newBox.xmin > 0.95) newBox.xmin = 0.95;
        if (newBox.ymin > 0.95) newBox.ymin = 0.95;

        newBox.xmax = newBox.xmin + w;
        newBox.ymax = newBox.ymin + h;
      } else {
        // Resizing
        switch (dragType) {
          case 'nw':
            newBox.xmin = clamp(sBox.xmin + dX);
            newBox.ymin = clamp(sBox.ymin + dY);
            break;
          case 'ne':
            newBox.xmax = clamp(sBox.xmax + dX);
            newBox.ymin = clamp(sBox.ymin + dY);
            break;
          case 'sw':
            newBox.xmin = clamp(sBox.xmin + dX);
            newBox.ymax = clamp(sBox.ymax + dY);
            break;
          case 'se':
            newBox.xmax = clamp(sBox.xmax + dX);
            newBox.ymax = clamp(sBox.ymax + dY);
            break;
        }

        // Min Size Constraint (e.g. 15px)
        const minW = 15 / imageWidth;
        const minH = 15 / imageHeight;

        if (newBox.xmax - newBox.xmin < minW) {
          if (dragType.includes('w')) newBox.xmin = newBox.xmax - minW;
          else newBox.xmax = newBox.xmin + minW;
        }
        if (newBox.ymax - newBox.ymin < minH) {
          if (dragType.includes('n')) newBox.ymin = newBox.ymax - minH;
          else newBox.ymax = newBox.ymin + minH;
        }
      }

      setCurrentBox(newBox);
    };

    const handleMouseUp = () => {
      setDragType(null);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragType, imageWidth, imageHeight]);

  // Commit changes when drag finishes
  useEffect(() => {
    if (dragType === null && startBoxRef.current) {
        // Check if actually changed to avoid spamming updates
        const s = startBoxRef.current;
        const c = currentBox;
        const hasChanged = 
            Math.abs(s.xmin - c.xmin) > 0.00001 ||
            Math.abs(s.ymin - c.ymin) > 0.00001 ||
            Math.abs(s.xmax - c.xmax) > 0.00001 ||
            Math.abs(s.ymax - c.ymax) > 0.00001;

        if (hasChanged) {
            onUpdate({ box: currentBox });
        }
    }
  }, [dragType, currentBox, onUpdate]);

  const handleMouseDown = (e: React.MouseEvent, type: DragType) => {
    e.preventDefault();
    e.stopPropagation();
    
    startPosRef.current = { x: e.clientX, y: e.clientY };
    startBoxRef.current = { ...currentBox };
    setDragType(type);
  };

  // Render Helpers
  const top = currentBox.ymin * 100;
  const left = currentBox.xmin * 100;
  const width = (currentBox.xmax - currentBox.xmin) * 100;
  const height = (currentBox.ymax - currentBox.ymin) * 100;

  const fontSize = useMemo(() => {
    const boxPixelWidth = (currentBox.xmax - currentBox.xmin) * imageWidth;
    const boxPixelHeight = (currentBox.ymax - currentBox.ymin) * imageHeight;
    const boxArea = boxPixelWidth * boxPixelHeight;
    const textLength = translatedText.length || 1;
    // Base calculation
    let calculatedSize = Math.sqrt(boxArea / textLength) * 0.55; 
    calculatedSize = Math.min(Math.max(calculatedSize, 10), 24);
    
    // Apply Global scale
    return calculatedSize * globalScale;
  }, [currentBox, imageWidth, imageHeight, translatedText.length, globalScale]);

  const handleStyle = "absolute w-3 h-3 bg-white border border-indigo-500 rounded-full z-20 hover:scale-125 transition-transform";

  return (
    <div
      className={`absolute flex items-center justify-center group ${dragType ? 'z-50' : 'z-10'}`}
      style={{
        top: `${top}%`,
        left: `${left}%`,
        width: `${width}%`,
        height: `${height}%`,
        cursor: 'move',
        touchAction: 'none'
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onMouseDown={(e) => handleMouseDown(e, 'move')}
    >
      <div 
        className={`w-full h-full bg-white text-black font-medium rounded-sm overflow-hidden flex items-center justify-center select-none 
          ${(isHovered || dragType) ? 'shadow-[0_0_0_2px_rgba(99,102,241,0.6)]' : 'shadow-sm'}
        `}
        style={{
           fontFamily: '"SimHei", "Microsoft YaHei", sans-serif',
           fontSize: `${fontSize}px`,
           lineHeight: '1.25',
           padding: '4px',
           writingMode: 'vertical-rl',
           textOrientation: 'upright',
        }}
        title={item.originalText}
      >
        <span className="max-h-full max-w-full break-words whitespace-pre-wrap pointer-events-none">
          {translatedText}
        </span>
      </div>

      {/* Resize Handles - Visible on hover/drag */}
      {(isHovered || dragType) && (
        <>
          <div 
            className={`${handleStyle} -top-1.5 -left-1.5 cursor-nw-resize`}
            onMouseDown={(e) => handleMouseDown(e, 'nw')}
          />
          <div 
            className={`${handleStyle} -top-1.5 -right-1.5 cursor-ne-resize`}
            onMouseDown={(e) => handleMouseDown(e, 'ne')}
          />
          <div 
            className={`${handleStyle} -bottom-1.5 -left-1.5 cursor-sw-resize`}
            onMouseDown={(e) => handleMouseDown(e, 'sw')}
          />
          <div 
            className={`${handleStyle} -bottom-1.5 -right-1.5 cursor-se-resize`}
            onMouseDown={(e) => handleMouseDown(e, 'se')}
          />
        </>
      )}
    </div>
  );
};