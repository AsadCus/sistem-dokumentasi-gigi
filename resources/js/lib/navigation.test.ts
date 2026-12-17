import { describe, expect, it } from 'vitest';
import { activeUrl, mainNavItems } from './navigation';

const urls = mainNavItems.map((item) => item.url);

describe('activeUrl', () => {
    it('keeps the menu item of a sub-page active', () => {
        expect(activeUrl(urls, '/examinations/12')).toBe('/examinations');
        expect(activeUrl(urls, '/examinations?view=gallery&page=2')).toBe('/examinations');
        expect(activeUrl(urls, '/respondents/3/edit')).toBe('/respondents');
    });

    it('prefers the more specific item', () => {
        expect(activeUrl(urls, '/examinations/create')).toBe('/examinations/create');
        expect(activeUrl(urls, '/examinations/create?respondent=4')).toBe('/examinations/create');
    });

    it('does not match a path that only starts with the same letters', () => {
        expect(activeUrl(['/locations'], '/locationsx')).toBeUndefined();
        expect(activeUrl(urls, '/settings/profile')).toBeUndefined();
    });
});
