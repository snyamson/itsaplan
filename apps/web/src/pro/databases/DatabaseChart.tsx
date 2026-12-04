'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import DatabaseNeedsColumn from './DatabaseNeedsColumn';
import type { Field, Row, ViewConfig } from './types';
import { chartData } from './viewData';

const COLORS = [1, 2, 3, 4, 5].map((n) => `var(--chart-${n})`);

export default function DatabaseChart({
  fields,
  rows,
  members,
  config,
}: {
  fields: Field[];
  rows: Row[];
  members: Map<string, string> | null;
  config: ViewConfig;
}) {
  const group = fields.find((field) => field.id === config.groupFieldId);
  if (!group) return <DatabaseNeedsColumn />;
  const value = fields.find((field) => field.id === config.valueFieldId && field.type === 'number');
  const data = chartData(rows, group, value, members);
  const axes = (
    <>
      <CartesianGrid vertical={false} stroke="var(--border)" />
      <XAxis dataKey="name" tickLine={false} fontSize={12} />
      <YAxis
        allowDecimals={Boolean(value)}
        tickLine={false}
        axisLine={false}
        fontSize={12}
        width={36}
      />
      <Tooltip />
    </>
  );

  return (
    <div className="h-64 w-full" dir="ltr">
      <ResponsiveContainer width="100%" height="100%" debounce={100}>
        {config.chart === 'line' ? (
          <LineChart data={data}>
            {axes}
            <Line
              dataKey="value"
              stroke="var(--primary)"
              strokeWidth={2}
              isAnimationActive={false}
            />
          </LineChart>
        ) : config.chart === 'pie' ? (
          <PieChart>
            <Tooltip />
            <Pie data={data} dataKey="value" nameKey="name" label isAnimationActive={false}>
              {data.map((entry, index) => (
                <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
          </PieChart>
        ) : (
          <BarChart data={data}>
            {axes}
            <Bar
              dataKey="value"
              fill="var(--primary)"
              radius={3}
              maxBarSize={64}
              isAnimationActive={false}
            />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
