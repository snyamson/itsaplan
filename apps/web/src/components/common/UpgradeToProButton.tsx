import type { ProFeature } from '@/utils/app';

// This build has its own Pro features and sells no upgrade, so no place that offers one
// draws a button. The component stays, so upstream's callers need no change.
export default function UpgradeToProButton(_props: { feature: ProFeature; className?: string }) {
  return null;
}
