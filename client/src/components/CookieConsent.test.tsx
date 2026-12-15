import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CookieConsent } from './CookieConsent';

describe('CookieConsent', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('offers essential-only consent and saves the choice', () => {
    const onOpenChange = vi.fn();
    render(<CookieConsent open={false} onOpenChange={onOpenChange} />);

    expect(screen.getByRole('dialog', { name: 'Cookie preferences' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Essential only' }));

    expect(JSON.parse(window.localStorage.getItem('azure-helm-cookie-preferences') || '{}')).toEqual({
      essential: true,
      functional: false,
      analytics: false,
    });
  });

  it('allows optional preferences to be customized', () => {
    render(<CookieConsent open={false} onOpenChange={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Customize' }));
    const functional = screen.getByRole('checkbox', { name: /Functional/ });
    fireEvent.click(functional);
    fireEvent.click(screen.getByRole('button', { name: 'Save preferences' }));

    expect(JSON.parse(window.localStorage.getItem('azure-helm-cookie-preferences') || '{}').functional).toBe(true);
  });
});
