import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { StructuredPrompts } from '../StructuredPrompts';

describe('StructuredPrompts', () => {
  it('should render nothing when no lastMessage is provided', () => {
    const { container } = render(
      <StructuredPrompts onSelect={() => {}} />
    );

    expect(container.firstChild).toBeNull();
  });

  it('should render nothing when lastMessage is not a question', () => {
    const { container } = render(
      <StructuredPrompts
        lastMessage="Great, tell me more about your brand."
        onSelect={() => {}}
      />
    );

    expect(container.firstChild).toBeNull();
  });

  it('should render platform options for platform question', () => {
    render(
      <StructuredPrompts
        lastMessage="What platform are you targeting?"
        onSelect={() => {}}
      />
    );

    expect(screen.getByText('TikTok')).toBeInTheDocument();
    expect(screen.getByText('Instagram Reels')).toBeInTheDocument();
    expect(screen.getByText('YouTube Shorts')).toBeInTheDocument();
    expect(screen.getByText('YouTube')).toBeInTheDocument();
  });

  it('should render tone options for tone question', () => {
    render(
      <StructuredPrompts
        lastMessage="What tone do you want for your ad?"
        onSelect={() => {}}
      />
    );

    expect(screen.getByText('Humorous')).toBeInTheDocument();
    expect(screen.getByText('Emotional')).toBeInTheDocument();
    expect(screen.getByText('Bold')).toBeInTheDocument();
    expect(screen.getByText('Educational')).toBeInTheDocument();
    expect(screen.getByText('Cinematic')).toBeInTheDocument();
    expect(screen.getByText('UGC-style')).toBeInTheDocument();
  });

  it('should render tone options for style question', () => {
    render(
      <StructuredPrompts
        lastMessage="What style are you looking for?"
        onSelect={() => {}}
      />
    );

    expect(screen.getByText('Humorous')).toBeInTheDocument();
  });

  it('should render goal options for goal question', () => {
    render(
      <StructuredPrompts
        lastMessage="What is your marketing goal?"
        onSelect={() => {}}
      />
    );

    expect(screen.getByText('Product')).toBeInTheDocument();
    expect(screen.getByText('Service')).toBeInTheDocument();
    expect(screen.getByText('Brand Awareness')).toBeInTheDocument();
  });

  it('should call onSelect when option is clicked', () => {
    const onSelect = vi.fn();

    render(
      <StructuredPrompts
        lastMessage="What platform are you targeting?"
        onSelect={onSelect}
      />
    );

    fireEvent.click(screen.getByText('TikTok'));

    expect(onSelect).toHaveBeenCalledWith('TikTok');
  });

  it('should disable buttons when isLoading is true', () => {
    render(
      <StructuredPrompts
        lastMessage="What platform are you targeting?"
        onSelect={() => {}}
        isLoading={true}
      />
    );

    const button = screen.getByText('TikTok');
    expect(button).toBeDisabled();
  });

  it('should render audience options for audience question', () => {
    render(
      <StructuredPrompts
        lastMessage="Who is your target audience?"
        onSelect={() => {}}
      />
    );

    expect(screen.getByText('Gen Z')).toBeInTheDocument();
    expect(screen.getByText('Millennials')).toBeInTheDocument();
    expect(screen.getByText('Parents')).toBeInTheDocument();
    expect(screen.getByText('Professionals')).toBeInTheDocument();
    expect(screen.getByText('Small Business Owners')).toBeInTheDocument();
  });

  it('should render audience options for customer question', () => {
    render(
      <StructuredPrompts
        lastMessage="Who are your ideal customers?"
        onSelect={() => {}}
      />
    );

    expect(screen.getByText('Gen Z')).toBeInTheDocument();
    expect(screen.getByText('Millennials')).toBeInTheDocument();
  });

  it('should render audience options for who question', () => {
    render(
      <StructuredPrompts
        lastMessage="Who is this ad for?"
        onSelect={() => {}}
      />
    );

    expect(screen.getByText('Gen Z')).toBeInTheDocument();
    expect(screen.getByText('Professionals')).toBeInTheDocument();
  });

  it('should call onSelect with audience option when clicked', () => {
    const onSelect = vi.fn();

    render(
      <StructuredPrompts
        lastMessage="Who is your target audience?"
        onSelect={onSelect}
      />
    );

    fireEvent.click(screen.getByText('Millennials'));

    expect(onSelect).toHaveBeenCalledWith('Millennials');
  });
});
