import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FORMAT_VERSION } from '@baton/format';
import { App } from './App';

describe('side panel', () => {
  it('shows the empty state when no supported site is open', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Open ChatGPT or Claude' })).toBeInTheDocument();
  });

  it('shows the format version from @baton/format', () => {
    render(<App />);
    expect(screen.getByText(`Baton format ${FORMAT_VERSION}`)).toBeInTheDocument();
  });
});
