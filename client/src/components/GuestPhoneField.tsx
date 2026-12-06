import { useMemo } from 'react';
import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js';

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
const countries = getCountries()
  .map((code) => ({
    code,
    name: regionNames.of(code) ?? code,
    callingCode: getCountryCallingCode(code),
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

function countryFlag(code: CountryCode): string {
  return String.fromCodePoint(
    ...code.toUpperCase().split('').map((letter) => letter.charCodeAt(0) + 127397)
  );
}

interface GuestPhoneFieldProps {
  country: CountryCode;
  nationalNumber: string;
  onCountryChange: (country: CountryCode) => void;
  onNationalNumberChange: (number: string) => void;
}

export function GuestPhoneField({
  country,
  nationalNumber,
  onCountryChange,
  onNationalNumberChange,
}: GuestPhoneFieldProps) {
  const selectedCountry = useMemo(
    () => countries.find((item) => item.code === country),
    [country]
  );

  return (
    <div className="booking-card__field booking-card__field--phone">
      <label htmlFor="guest-phone">Phone number</label>
      <div className="phone-input">
        <span className="phone-input__flag" aria-hidden="true">
          {countryFlag(country)}
        </span>
        <select
          aria-label="Phone country"
          value={country}
          onChange={(event) => {
            const selected = countries.find((item) => item.code === event.target.value);
            if (selected) onCountryChange(selected.code);
          }}
        >
          {countries.map((item) => (
            <option key={item.code} value={item.code}>
              {item.name} (+{item.callingCode})
            </option>
          ))}
        </select>
        <span className="phone-input__dial-code" aria-hidden="true">
          +{selectedCountry?.callingCode}
        </span>
        <input
          id="guest-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          required
          pattern="[0-9 ()-]{6,20}"
          title="Enter a valid phone number. You can type + and a country code to select a country."
          placeholder="20 1234 5678"
          value={nationalNumber}
          onChange={(event) => {
            const entered = event.target.value;
            if (entered.trimStart().startsWith('+')) {
              const parsed = parsePhoneNumberFromString(entered);
              if (parsed?.country) {
                onCountryChange(parsed.country);
                onNationalNumberChange(parsed.nationalNumber);
                return;
              }

              const digits = entered.replace(/\D/g, '');
              const matches = countries.filter((item) => digits.startsWith(item.callingCode));
              const longestCode = Math.max(0, ...matches.map((item) => item.callingCode.length));
              const matchingCountries = matches.filter(
                (item) => item.callingCode.length === longestCode
              );
              const match =
                matchingCountries.find((item) => item.code === 'US') ?? matchingCountries[0];
              if (match) {
                onCountryChange(match.code);
                onNationalNumberChange(digits.slice(match.callingCode.length));
                return;
              }
            }
            onNationalNumberChange(entered.replace(/[^\d ()-]/g, ''));
          }}
        />
      </div>
      <span className="phone-input__hint">
        Countries are listed alphabetically. Type + and a country calling code to switch the flag.
      </span>
    </div>
  );
}
