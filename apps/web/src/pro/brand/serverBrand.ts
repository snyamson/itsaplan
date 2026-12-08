import { PRODUCT_BRAND, type ServerBrand } from '@/utils/brand';
import { serverRuntimeEnv } from '@/utils/runtimeEnv';
import { toBrand } from './toBrand';

// Every page's head and the manifest read this, so the answer is reused for a short while
// and an api that does not answer costs the page its brand, not itself.
export default async function serverBrand(): Promise<ServerBrand> {
  const origin = process.env.SERVICE_URL_API || serverRuntimeEnv().apiUrl;
  try {
    const response = await fetch(`${origin}/brand`, {
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(2000),
    });
    if (response.ok) {
      const { name, icon } = toBrand(await response.json());
      return { name, icon };
    }
  } catch {
    // The product's, below.
  }
  return { name: PRODUCT_BRAND.name, icon: PRODUCT_BRAND.icon };
}
