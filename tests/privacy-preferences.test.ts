import { describe, it, expect } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AnalyticsPreferences } from '../src/analytics/Analytics';
import { CommercialConsent } from '../src/components/Commercial';

describe('public measurement and privacy choices', () => {
  it('offers one set of browser measurement and deletion controls', () => {
    const markup = renderToStaticMarkup(createElement(AnalyticsPreferences));
    expect(markup).toContain('Website activity measurements');
    expect(markup).toContain('Public pages and interactions');
    expect(markup).toContain('Technical search topics');
    expect(markup).toContain('Performance and failure counts');
    expect(markup).toContain('Remove');
    expect(markup).not.toContain('Page activity counts');
  });
  it('omits unavailable commercial preferences', () => {
    expect(renderToStaticMarkup(createElement(CommercialConsent))).toBe('');
  });
});
