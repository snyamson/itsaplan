'use client';

import { CartesianGrid, Line, LineChart, XAxis } from 'recharts';
import { useTranslations } from 'next-intl';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import Panel from '@/features/agent-analytics/components/Panel';
import PanelEmpty from '@/features/agent-analytics/components/PanelEmpty';
import { bucketLabel } from '@/features/agent-analytics/utils/format';
import type { AgentBreakdown } from './agent-breakdown.service';

const seconds = (ms: number) =>
  new Intl.NumberFormat(undefined, {
    style: 'unit',
    unit: 'second',
    unitDisplay: 'narrow',
    maximumFractionDigits: 1,
  }).format(ms / 1000);

export default function AgentRunTimePanel({ data }: { data: AgentBreakdown }) {
  const t = useTranslations('agentAnalytics.preview.latency');
  const tPro = useTranslations('pro.agentAnalytics');
  const config: ChartConfig = {
    medianMs: { label: tPro('median'), color: '#6366f1' },
    p95Ms: { label: tPro('p95'), color: '#f59e0b' },
  };
  const chartData = data.latency.map((row) => ({ ...row, label: bucketLabel(data, row.day) }));

  return (
    <Panel title={t('title')} description={t('description')}>
      {chartData.length === 0 ? (
        <PanelEmpty label={tPro('empty')} />
      ) : (
        <ChartContainer dir="ltr" config={config} className="h-[200px] w-full">
          <LineChart data={chartData}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} fontSize={11} />
            <ChartTooltip
              isAnimationActive={false}
              content={
                <ChartTooltipContent
                  formatter={(value, name) =>
                    `${config[String(name)]?.label}: ${seconds(Number(value))}`
                  }
                />
              }
            />
            {(['medianMs', 'p95Ms'] as const).map((key) => (
              <Line
                key={key}
                dataKey={key}
                type="monotone"
                stroke={`var(--color-${key})`}
                strokeWidth={2}
                // A window with one day of runs has no line to draw.
                dot={chartData.length === 1}
              />
            ))}
          </LineChart>
        </ChartContainer>
      )}
    </Panel>
  );
}
