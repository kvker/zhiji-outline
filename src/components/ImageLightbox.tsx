import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { OutlineImage } from '../types';

export interface LightboxItem {
  nodeId: string;
  nodeTitle: string;
  image: OutlineImage;
}

interface ImageLightboxProps {
  items: LightboxItem[];
  index: number;
  onChangeIndex: (idx: number) => void;
  onClose: () => void;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({
  items,
  index,
  onChangeIndex,
  onClose,
}) => {
  const [scale, setScale] = useState(1);
  const [rotate, setRotate] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const current = items[index];

  useEffect(() => {
    setScale(1);
    setRotate(0);
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && items.length > 1) {
        onChangeIndex((index + 1) % items.length);
      }
      if (e.key === 'ArrowLeft' && items.length > 1) {
        onChangeIndex((index - 1 + items.length) % items.length);
      }
      if (e.key === '+' || e.key === '=') setScale((s) => Math.min(3, +(s + 0.25).toFixed(2)));
      if (e.key === '-') setScale((s) => Math.max(0.5, +(s - 0.25).toFixed(2)));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, items.length, onChangeIndex, onClose]);

  if (!current) return null;

  const prev = () => onChangeIndex((index - 1 + items.length) % items.length);
  const next = () => onChangeIndex((index + 1) % items.length);

  const downloadImage = () => {
    const a = document.createElement('a');
    a.href = current.image.src;
    a.download = current.image.name || 'image.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      className="lightbox-backdrop"
      data-testid="image-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="图片预览"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null || items.length <= 1) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
        const delta = endX - touchStartX.current;
        touchStartX.current = null;
        if (delta < -48) next();
        else if (delta > 48) prev();
      }}
    >
      <div className="lightbox-top">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontWeight: 500 }}>{current.image.name}</span>
          <span style={{ opacity: 0.65, fontSize: 12.5 }}>来自：{current.nodeTitle}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span data-testid="lightbox-counter">
            {index + 1} / {items.length}
          </span>
          <button
            type="button"
            className="lightbox-tool-btn"
            style={{ width: 34, padding: 0, justifyContent: 'center' }}
            aria-label="关闭图片预览"
            data-testid="lightbox-close"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
      </div>

      <div
        className="lightbox-stage"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        onWheel={(e) => {
          e.preventDefault();
          setScale((s) => Math.max(0.5, Math.min(3, +(s + (e.deltaY < 0 ? 0.15 : -0.15)).toFixed(2))));
        }}
      >
        {items.length > 1 && (
          <button
            type="button"
            className="lightbox-nav prev"
            aria-label="上一张"
            data-testid="lightbox-prev"
            onClick={prev}
          >
            <ChevronLeft size={24} />
          </button>
        )}

        <img
          src={current.image.src}
          alt={current.image.name}
          style={{ transform: `scale(${scale}) rotate(${rotate}deg)` }}
          draggable={false}
        />

        {items.length > 1 && (
          <button
            type="button"
            className="lightbox-nav next"
            aria-label="下一张"
            data-testid="lightbox-next"
            onClick={next}
          >
            <ChevronRight size={24} />
          </button>
        )}
      </div>

      <div className="lightbox-bottom">
        <button
          type="button"
          className="lightbox-tool-btn"
          onClick={() => setScale((s) => Math.max(0.5, +(s - 0.25).toFixed(2)))}
        >
          <ZoomOut size={15} />
          <span>缩小</span>
        </button>
        <button type="button" className="lightbox-tool-btn" onClick={() => setScale(1)}>
          <span>{Math.round(scale * 100)}%</span>
        </button>
        <button
          type="button"
          className="lightbox-tool-btn"
          onClick={() => setScale((s) => Math.min(3, +(s + 0.25).toFixed(2)))}
        >
          <ZoomIn size={15} />
          <span>放大</span>
        </button>
        <button
          type="button"
          className="lightbox-tool-btn"
          onClick={() => setRotate((r) => (r + 90) % 360)}
        >
          <RotateCw size={15} />
          <span>旋转</span>
        </button>
        <button type="button" className="lightbox-tool-btn" onClick={downloadImage}>
          <Download size={15} />
          <span>下载原图</span>
        </button>
      </div>
    </div>
  );
};
