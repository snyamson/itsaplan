'use client';

import type { ToolSourceEntry } from '@/features/teams/types/toolSource';
import HttpToolCreateButton from './http-tools/HttpToolCreateButton';
import HttpToolEditor from './http-tools/HttpToolEditor';
import CustomToolCreateButton from './custom-tools/CustomToolCreateButton';
import CustomToolEditor from './custom-tools/CustomToolEditor';

const SOURCES: ToolSourceEntry[] = [
  { kind: 'source', key: 'http', CreateButton: HttpToolCreateButton, Editor: HttpToolEditor },
  {
    kind: 'source',
    key: 'custom',
    CreateButton: CustomToolCreateButton,
    Editor: CustomToolEditor,
  },
];

export default function useToolSources() {
  return SOURCES;
}
