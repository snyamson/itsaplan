import { randomUUID } from 'node:crypto';
import { trustedOrigins, type InstanceBrand } from '@repo/auth';
import { getSetting, getStorageSettings, MB, setSetting } from '@repo/db';
import { deleteObject, getObject, putObject } from '@repo/storage';
import { HttpError } from '#shared/lib';

// The name and logo the owner gives the instance, one row of app_setting. The logo is an
// object under `brand-logos/<uuid>`.
const SETTING_KEY = 'brand';

// Read from the bytes, since the sender names the type. No SVG: it can carry script and the
// raw route is public, and mail clients drop it.
function logoType(bytes: Buffer): string | null {
  const starts = (signature: number[], at = 0) =>
    signature.every((byte, index) => bytes[at + index] === byte);
  if (starts([0x89, 0x50, 0x4e, 0x47])) return 'image/png';
  if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return null;
}

interface StoredBrand {
  name: string | null;
  logoId: string | null;
}

const logoKey = (id: string) => `brand-logos/${id}`;
const logoPath = (id: string) => `/brand-logos/${id}/raw`;

async function readStored(): Promise<StoredBrand> {
  return (await getSetting<StoredBrand>(SETTING_KEY)) ?? { name: null, logoId: null };
}

const view = ({ name, logoId }: StoredBrand) => ({
  name,
  logoUrl: logoId ? logoPath(logoId) : null,
});

export async function getBrand() {
  return view(await readStored());
}

export async function setBrandName(value: string) {
  const name = value.trim() || null;
  if (name && /\p{Cc}/u.test(name)) throw new HttpError(400, 'The name has a control character');
  const next = { ...(await readStored()), name };
  await setSetting(SETTING_KEY, next);
  return view(next);
}

async function replaceLogoId(logoId: string | null) {
  const current = await readStored();
  const next = { ...current, logoId };
  await setSetting(SETTING_KEY, next);
  if (current.logoId) {
    await deleteObject(logoKey(current.logoId)).catch((err) => {
      console.error(`[brand] failed to delete logo ${current.logoId}:`, err);
    });
  }
  return view(next);
}

export async function setBrandLogo(file: File) {
  if (file.size === 0) throw new HttpError(400, 'Uploaded file is empty');
  const { maxAvatarMb } = await getStorageSettings();
  if (file.size > maxAvatarMb * MB) {
    throw new HttpError(413, `Image exceeds the ${maxAvatarMb} MB limit`);
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const type = logoType(bytes);
  if (!type) throw new HttpError(400, 'The logo must be a PNG, JPEG or WebP image');
  const id = randomUUID();
  await putObject(logoKey(id), bytes, type);
  return replaceLogoId(id);
}

export const clearBrandLogo = () => replaceLogoId(null);

export async function readBrandLogo(id: string) {
  // Only the current logo is served, so the id never reaches the object store unchecked.
  if (id !== (await readStored()).logoId) throw new HttpError(404, 'Logo not found');
  return getObject(logoKey(id)).catch(() => {
    throw new HttpError(404, 'Logo not found');
  });
}

// Installed by ../install.ts, so emails and pull request comments carry the same brand.
export async function instanceBrandProvider(): Promise<InstanceBrand> {
  const { name, logoId } = await readStored();
  return {
    ...(name ? { name } : {}),
    ...(logoId ? { logoUrl: `${trustedOrigins[0]}/media${logoPath(logoId)}` } : {}),
  };
}
