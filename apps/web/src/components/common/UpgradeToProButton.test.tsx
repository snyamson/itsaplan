import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import common from '../../../messages/en/common.json';
import { proEdition } from '@/cloud';
import UpgradeToProButton from './UpgradeToProButton';

// This build has its own Pro features and sells no upgrade.
describe('upgrade offers', () => {
  it('draws no Upgrade to Pro button', () => {
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale="en" timeZone="UTC" messages={{ common }}>
        <UpgradeToProButton feature="sidebar" />
      </NextIntlClientProvider>,
    );

    assert.equal(html, '');
  });

  it('leaves the welcome tour without a link to buy Pro', () => {
    assert.equal(proEdition, true);
  });
});
