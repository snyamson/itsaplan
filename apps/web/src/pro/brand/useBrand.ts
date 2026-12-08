'use client';

import { PRODUCT_BRAND, type Brand } from '@/utils/brand';
import { useBrandQuery } from './brand.service';
import { toBrand } from './toBrand';

export default function useBrand(): Brand {
  const { data } = useBrandQuery();
  return data ? toBrand(data) : PRODUCT_BRAND;
}
