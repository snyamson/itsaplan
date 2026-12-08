import type { Integration } from '@repo/agent-tools';

// The credential a team's HTTP tools send their requests to.
export const HTTP_SERVICE: Integration = {
  key: 'http_service',
  label: 'HTTP API',
  description: 'An address and a key your own HTTP tools send requests to.',
  kind: 'service',
  credentialSchema: [
    {
      key: 'url',
      label: 'Base URL',
      type: 'url',
      required: true,
      placeholder: 'https://api.example.com/v1',
    },
    { key: 'apiKey', label: 'API key', type: 'secret', required: false },
    {
      key: 'headerName',
      label: 'Header',
      type: 'string',
      required: false,
      placeholder: 'Authorization',
      help: 'The header the key is sent in. The Authorization header is sent as `Bearer <key>`; any other header holds the key alone.',
    },
  ],
  tools: [],
};
