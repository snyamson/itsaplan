'use client';

import type { ToolSourceEntry } from '@/features/teams/types/toolSource';
import HttpToolCreateButton from './http-tools/HttpToolCreateButton';
import HttpToolEditor from './http-tools/HttpToolEditor';

const SOURCES: ToolSourceEntry[] = [
  { kind: 'source', key: 'http', CreateButton: HttpToolCreateButton, Editor: HttpToolEditor },
];

export default function useToolSources() {
  return SOURCES;
}
