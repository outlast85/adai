import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DiscoveryProgress } from '../DiscoveryProgress';

describe('DiscoveryProgress', () => {
  beforeEach(() => {
    vi.stubGlobal('confirm', vi.fn(() => true));
  });

  it('should render the header', () => {
    render(
      <DiscoveryProgress discoveryData={{}} />
    );

    expect(screen.getByText('Dobidy')).toBeInTheDocument();
    expect(screen.getByText('Video Ad Creator')).toBeInTheDocument();
  });

  it('should show 0/7 progress for empty data', () => {
    render(
      <DiscoveryProgress discoveryData={{}} />
    );

    expect(screen.getByText('0/7')).toBeInTheDocument();
  });

  it('should update progress count when data is provided', () => {
    render(
      <DiscoveryProgress
        discoveryData={{
          brandName: 'Acme',
          platform: 'TikTok',
          tone: 'Humorous',
        }}
      />
    );

    expect(screen.getByText('3/7')).toBeInTheDocument();
  });

  it('should display collected brand name', () => {
    render(
      <DiscoveryProgress
        discoveryData={{
          brandName: 'Acme Corp',
        }}
      />
    );

    expect(screen.getByText('Acme Corp')).toBeInTheDocument();
    expect(screen.getByText('Brand:')).toBeInTheDocument();
  });

  it('should display all collected fields', () => {
    render(
      <DiscoveryProgress
        discoveryData={{
          brandName: 'Acme',
          product: 'Widget',
          industry: 'Tech',
          targetAudience: 'Developers',
          platform: 'YouTube',
          tone: 'Educational',
          marketingGoal: 'Conversions',
        }}
      />
    );

    expect(screen.getByText('Acme')).toBeInTheDocument();
    expect(screen.getByText('Widget')).toBeInTheDocument();
    expect(screen.getByText('Tech')).toBeInTheDocument();
    expect(screen.getByText('Developers')).toBeInTheDocument();
    expect(screen.getByText('YouTube')).toBeInTheDocument();
    expect(screen.getByText('Educational')).toBeInTheDocument();
    expect(screen.getByText('Conversions')).toBeInTheDocument();
  });

  it('should show empty state message when no data collected', () => {
    render(
      <DiscoveryProgress discoveryData={{}} />
    );

    expect(screen.getByText('Start chatting with Abil to collect your brand information.')).toBeInTheDocument();
  });

  it('should render Start Over button when onStartOver is provided', () => {
    const onStartOver = vi.fn();

    render(
      <DiscoveryProgress
        discoveryData={{}}
        onStartOver={onStartOver}
      />
    );

    expect(screen.getByText('Start Over')).toBeInTheDocument();
  });

  it('should not render Start Over button when onStartOver is not provided', () => {
    render(
      <DiscoveryProgress discoveryData={{}} />
    );

    expect(screen.queryByText('Start Over')).not.toBeInTheDocument();
  });

  it('should show confirmation and call onStartOver when Start Over is clicked', () => {
    const onStartOver = vi.fn();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(
      <DiscoveryProgress
        discoveryData={{}}
        onStartOver={onStartOver}
      />
    );

    fireEvent.click(screen.getByText('Start Over'));

    expect(confirmSpy).toHaveBeenCalledWith('Are you sure you want to start over? All progress will be lost.');
    expect(onStartOver).toHaveBeenCalled();
  });

  it('should not call onStartOver when confirmation is cancelled', () => {
    const onStartOver = vi.fn();
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    render(
      <DiscoveryProgress
        discoveryData={{}}
        onStartOver={onStartOver}
      />
    );

    fireEvent.click(screen.getByText('Start Over'));

    expect(onStartOver).not.toHaveBeenCalled();
  });
});
