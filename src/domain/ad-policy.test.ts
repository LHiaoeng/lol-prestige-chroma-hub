import { describe, expect, it } from 'vitest';
import {
  ADSENSE_CLIENT_ID,
  adsenseScriptUrl,
  resolveAdProvider,
  resolveAdSenseClientId,
  resolveAdSenseSlot,
  resolveOptionalAdSenseSlot,
} from './ad-policy';

describe('advertising configuration', () => {
  it('defaults to adsense and only accepts a single known provider', () => {
    expect(resolveAdProvider(undefined)).toBe('adsense');
    expect(resolveAdProvider('adsterra')).toBe('adsterra');
    expect(resolveAdProvider('adsense')).toBe('adsense');
    expect(resolveAdProvider('none')).toBe('none');
    expect(() => resolveAdProvider('both')).toThrow(/Invalid AD_PROVIDER/);
  });

  it('resolves AdSense publisher ID from environment or default and validates format', () => {
    expect(resolveAdSenseClientId(undefined)).toBe(ADSENSE_CLIENT_ID);
    expect(resolveAdSenseClientId('ca-pub-9999999999999999')).toBe('ca-pub-9999999999999999');
    expect(adsenseScriptUrl('ca-pub-9999999999999999')).toBe(
      'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9999999999999999',
    );
    expect(() => resolveAdSenseClientId('invalid-id')).toThrow(/Invalid ADSENSE_CLIENT_ID/);
  });

  it('requires a real numeric AdSense unit ID when explicitly validated, or allows optional slot', () => {
    expect(resolveAdSenseSlot('1234567890')).toBe('1234567890');
    expect(resolveOptionalAdSenseSlot(undefined)).toBeUndefined();
    expect(resolveOptionalAdSenseSlot('')).toBeUndefined();
    expect(resolveOptionalAdSenseSlot('1234567890')).toBe('1234567890');
    expect(() => resolveAdSenseSlot(undefined)).toThrow(/ADSENSE_AD_SLOT/);
    expect(() => resolveAdSenseSlot('publisher-id')).toThrow(/ADSENSE_AD_SLOT/);
    expect(() => resolveOptionalAdSenseSlot('publisher-id')).toThrow(/ADSENSE_AD_SLOT/);
  });
});
