import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GuestPhoneField } from './GuestPhoneField';

describe('GuestPhoneField', () => {
  it('lists countries alphabetically', () => {
    render(
      <GuestPhoneField
        country="LV"
        nationalNumber=""
        onCountryChange={vi.fn()}
        onNationalNumberChange={vi.fn()}
      />
    );

    const countryOptions = Array.from(
      screen.getByRole('combobox', { name: 'Phone country' }).querySelectorAll('option')
    ).map((option) => option.textContent?.split(' (+')[0] ?? '');
    expect(countryOptions).toEqual([...countryOptions].sort((a, b) => a.localeCompare(b)));
  });

  it('selects the matching flag and country when an international prefix is typed', () => {
    const onCountryChange = vi.fn();
    const onNationalNumberChange = vi.fn();
    render(
      <GuestPhoneField
        country="LV"
        nationalNumber=""
        onCountryChange={onCountryChange}
        onNationalNumberChange={onNationalNumberChange}
      />
    );

    fireEvent.change(screen.getByRole('textbox', { name: 'Phone number' }), {
      target: { value: '+44 20 7946 0958' },
    });

    expect(onCountryChange).toHaveBeenCalledWith('GB');
    expect(onNationalNumberChange).toHaveBeenCalledWith('2079460958');
  });
});
