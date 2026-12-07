import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UsageAnalytics, UsageConsent } from '../src/components/UsageAnalytics';
import { CommercialConsent } from '../src/components/Commercial';
describe('quiet public analytics and explicit privacy choices', () => { it('renders no analytics controls in the background recorder', () => { expect(renderToStaticMarkup(createElement(UsageAnalytics, { path: '/workshop' }))).toBe(''); }); it('keeps usage counts off and omits unavailable commercial preferences', () => {
    const usage = renderToStaticMarkup(createElement(UsageConsent));
    expect(usage).toContain('type="checkbox"');
    expect(usage).not.toContain('checked=');
    expect(renderToStaticMarkup(createElement(CommercialConsent))).toBe('');
  });
});
