import { useTranslations } from 'next-intl';
import { useSourceMarks } from '@/hooks/useSourceMark';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const ALL = 'all';
const NONE = 'none';
const WINDOWS = [7, 30, 90] as const;

// The window of the comparison and the source its issues are narrowed to.
export default function CompareToolbar({
  days,
  onDays,
  source,
  onSource,
  sources,
}: {
  days: number;
  onDays: (days: number) => void;
  source: string | null;
  onSource: (source: string | null) => void;
  sources: (string | null)[];
}) {
  const t = useTranslations('pro.reports');
  const marks = useSourceMarks();
  const keys = [...new Set(sources.filter((one): one is string => one !== null))];
  return (
    <div className="flex flex-wrap gap-2">
      <Select value={String(days)} onValueChange={(value) => onDays(Number(value))}>
        <SelectTrigger className="h-9 w-44" aria-label={t('window')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {WINDOWS.map((value) => (
            <SelectItem key={value} value={String(value)}>
              {t('lastDays', { days: value })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={source ?? ALL}
        onValueChange={(value) => onSource(value === ALL ? null : value)}
      >
        <SelectTrigger className="h-9 w-44" aria-label={t('source')}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{t('allSources')}</SelectItem>
          <SelectItem value={NONE}>{t('madeHere')}</SelectItem>
          {keys.map((key) => (
            <SelectItem key={key} value={key}>
              {marks(key).label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
