import React, { useEffect, useState } from 'react';
import { BottleShape } from '../../types';
import { BottleIllustration } from './SkincareIllustrations';

interface ProductVisualProps {
  imageUrl?: string;
  name: string;
  bottle: BottleShape;
  color: string;
  size?: 'sm' | 'md' | 'lg';
}

const CONTAINER_SIZES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-11 h-11 rounded-xl p-1',
  md: 'w-16 h-16 rounded-2xl p-1.5',
  lg: 'w-20 h-20 rounded-2xl p-1.5',
};

export const ProductVisual: React.FC<ProductVisualProps> = ({
  imageUrl,
  name,
  bottle,
  color,
  size = 'md',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  if (imageUrl && !imgFailed) {
    return (
      <div
        data-product-photo
        className={`${CONTAINER_SIZES[size]} bg-white border border-cream-200/90 shadow-2xs overflow-hidden flex items-center justify-center shrink-0`}
      >
        <img
          src={imageUrl}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain rounded-lg"
        />
      </div>
    );
  }

  return <BottleIllustration shape={bottle} color={color} size={size} />;
};
