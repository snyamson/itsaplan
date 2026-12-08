import { mediaUrl } from '@/lib/api/core/media';
import { PRODUCT_BRAND, type Brand } from '@/utils/brand';

export interface InstanceBrandDto {
  name: string | null;
  logoUrl: string | null;
}

// What the owner left unset is the product's.
export function toBrand({ name, logoUrl }: InstanceBrandDto): Brand {
  return {
    ...PRODUCT_BRAND,
    name: name ?? PRODUCT_BRAND.name,
    icon: logoUrl ? mediaUrl(logoUrl) : null,
  };
}
