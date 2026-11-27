import {
  Crown,
  Feather,
  Gem,
  Gift,
  Layers,
  Package,
  Shirt,
  ShoppingBag,
  Sparkles,
  Tag,
} from 'lucide-react';

export const CATEGORY_ICON_OPTIONS = [
  { key: 'silk', label: 'Silk Drape' },
  { key: 'cotton', label: 'Cotton Loom' },
  { key: 'outfits', label: 'Outfits & Sets' },
  { key: 'jewellery', label: 'Temple Jewellery' },
  { key: 'bags', label: 'Handbags & Totes' },
  { key: 'offers', label: 'Special Offers' },
  { key: 'crown', label: 'Bridal / Heritage' },
  { key: 'gift', label: 'Gifting' },
  { key: 'sparkles', label: 'Curated Edit' },
  { key: 'package', label: 'Collections' },
];

interface CategoryIconProps {
  iconKey?: string;
  active?: boolean;
  className?: string;
}

export function CategoryIcon({ iconKey = 'sparkles', active = false, className = 'w-6 h-6' }: CategoryIconProps) {
  const strokeColor = active ? '#8C2D19' : '#1C1917';
  const accentFill = active ? '#8C2D19' : '#D97706';

  switch (iconKey) {
    case 'all':
      return <ShoppingBag className={className} style={{ color: strokeColor }} strokeWidth={1.65} />;
    case 'silk':
      return (
        <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M6 5.5C9.5 4 14 7 18.5 5.5L22 8.5V22.5C17.5 24 13 21 8.5 22.5L6 20V5.5Z"
            stroke={strokeColor}
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M18.5 5.5V22.5M6 17.5C9.5 16 14 19 18.5 17.5"
            stroke={accentFill}
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'cotton':
      return <Feather className={className} style={{ color: strokeColor }} strokeWidth={1.65} />;
    case 'outfits':
      return <Shirt className={className} style={{ color: strokeColor }} strokeWidth={1.65} />;
    case 'jewellery':
      return <Gem className={className} style={{ color: strokeColor }} strokeWidth={1.65} />;
    case 'bags':
      return <ShoppingBag className={className} style={{ color: strokeColor }} strokeWidth={1.65} />;
    case 'offers':
      return <Tag className={className} style={{ color: strokeColor }} strokeWidth={1.65} />;
    case 'crown':
      return <Crown className={className} style={{ color: strokeColor }} strokeWidth={1.65} />;
    case 'gift':
      return <Gift className={className} style={{ color: strokeColor }} strokeWidth={1.65} />;
    case 'package':
      return <Package className={className} style={{ color: strokeColor }} strokeWidth={1.65} />;
    case 'layers':
      return <Layers className={className} style={{ color: strokeColor }} strokeWidth={1.65} />;
    default:
      return <Sparkles className={className} style={{ color: strokeColor }} strokeWidth={1.65} />;
  }
}
