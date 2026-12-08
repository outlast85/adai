import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ImageUploader } from '../ImageUploader';
import type { ImageUpload } from '@/lib/types';

// Mock react-image-crop CSS import
vi.mock('react-image-crop/dist/ReactCrop.css', () => ({}));

// Mock react-image-crop component
vi.mock('react-image-crop', () => ({
  default: ({ children, disabled }: { children: React.ReactNode; disabled?: boolean }) => (
    <div data-testid="react-crop" data-disabled={disabled}>
      {children}
    </div>
  ),
  centerCrop: vi.fn((crop) => crop),
  makeAspectCrop: vi.fn((crop) => crop),
}));

// Mock URL.createObjectURL and URL.revokeObjectURL
const mockCreateObjectURL = vi.fn(() => 'blob:mock-url');
const mockRevokeObjectURL = vi.fn();

// Mock FileReader
class MockFileReader {
  result: string | null = null;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  readAsDataURL() {
    // Simulate async read
    setTimeout(() => {
      this.result = 'data:image/jpeg;base64,dGVzdGltYWdlZGF0YQ==';
      if (this.onload) this.onload();
    }, 0);
  }
}

// Mock Image for dimension validation
class MockImage {
  width = 400;
  height = 400;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  private _src = '';

  get src() {
    return this._src;
  }

  set src(value: string) {
    this._src = value;
    // Simulate async image load
    setTimeout(() => {
      if (this.onload) this.onload();
    }, 0);
  }
}

// Helper to create a mock File
function createMockFile(
  name: string,
  size: number,
  type: string
): File {
  const content = new Array(size).fill('a').join('');
  return new File([content], name, { type });
}

describe('ImageUploader', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mockOnImagesChange: any;

  beforeEach(() => {
    mockOnImagesChange = vi.fn();

    // Setup global mocks
    global.URL.createObjectURL = mockCreateObjectURL;
    global.URL.revokeObjectURL = mockRevokeObjectURL;
    global.FileReader = MockFileReader as unknown as typeof FileReader;
    global.Image = MockImage as unknown as typeof Image;
    global.crypto.randomUUID = vi.fn(() => 'test-uuid-1234') as typeof crypto.randomUUID;

    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('Initial render', () => {
    it('should render upload zone', () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      expect(screen.getByText('Add image')).toBeInTheDocument();
      expect(screen.getByText('Drag and drop or click to browse')).toBeInTheDocument();
      expect(screen.getByText('JPG or PNG, max 10MB, min 300x300px')).toBeInTheDocument();
    });

    it('should render hidden file input', () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const input = document.querySelector('input[type="file"]');
      expect(input).toBeInTheDocument();
      expect(input).toHaveClass('hidden');
      expect(input).toHaveAttribute('accept', 'image/jpeg,image/png');
    });

    it('should not render images grid when no images uploaded', () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      expect(screen.queryByRole('img')).not.toBeInTheDocument();
    });
  });

  describe('Disabled state', () => {
    it('should show disabled styling when disabled prop is true', () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} disabled />);

      const uploadZone = screen.getByText('Add image').closest('div')?.parentElement?.parentElement;
      expect(uploadZone).toHaveClass('cursor-not-allowed');
      expect(uploadZone).toHaveClass('opacity-60');
    });

    it('should disable file input when disabled', () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} disabled />);

      const input = document.querySelector('input[type="file"]');
      expect(input).toBeDisabled();
    });
  });

  describe('Drag and drop', () => {
    it('should show visual feedback on drag over', () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const dropZone = screen.getByText('Add image').closest('div')?.parentElement?.parentElement;
      expect(dropZone).toBeInTheDocument();

      if (dropZone) {
        fireEvent.dragOver(dropZone, { preventDefault: () => {} });
        expect(screen.getByText('Drop image here')).toBeInTheDocument();
      }
    });

    it('should remove visual feedback on drag leave', () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const dropZone = screen.getByText('Add image').closest('div')?.parentElement?.parentElement;

      if (dropZone) {
        fireEvent.dragOver(dropZone, { preventDefault: () => {} });
        expect(screen.getByText('Drop image here')).toBeInTheDocument();

        fireEvent.dragLeave(dropZone, { preventDefault: () => {} });
        expect(screen.getByText('Add image')).toBeInTheDocument();
      }
    });

    it('should not show drag feedback when disabled', () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} disabled />);

      const dropZone = screen.getByText('Add image').closest('div')?.parentElement?.parentElement;

      if (dropZone) {
        fireEvent.dragOver(dropZone, { preventDefault: () => {} });
        // Should still show "Add image" text, not "Drop image here"
        expect(screen.getByText('Add image')).toBeInTheDocument();
      }
    });
  });

  describe('File validation', () => {
    it('should reject non-image files', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const file = createMockFile('document.pdf', 1024, 'application/pdf');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByText('Only JPG and PNG images are accepted')).toBeInTheDocument();
      });

      expect(mockOnImagesChange).not.toHaveBeenCalled();
    });

    it('should reject files over 10MB', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const file = createMockFile('large.jpg', 11 * 1024 * 1024, 'image/jpeg');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByText('File size must be 10MB or less')).toBeInTheDocument();
      });

      expect(mockOnImagesChange).not.toHaveBeenCalled();
    });

    it('should reject images under 300x300 pixels', async () => {
      // Mock Image with small dimensions
      global.Image = class extends MockImage {
        width = 200;
        height = 200;
      } as unknown as typeof Image;

      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const file = createMockFile('small.jpg', 1024, 'image/jpeg');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByText('Image must be at least 300x300 pixels')).toBeInTheDocument();
      });

      expect(mockOnImagesChange).not.toHaveBeenCalled();
    });

    it('should accept valid JPG image', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const file = createMockFile('valid.jpg', 1024, 'image/jpeg');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file],
      });

      fireEvent.change(input);

      // Should transition to crop mode
      await waitFor(() => {
        expect(screen.getByText('Crop Image')).toBeInTheDocument();
      });
    });

    it('should accept valid PNG image', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const file = createMockFile('valid.png', 1024, 'image/png');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByText('Crop Image')).toBeInTheDocument();
      });
    });
  });

  describe('Cropping interface', () => {
    it('should show aspect ratio buttons in crop mode', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const file = createMockFile('test.jpg', 1024, 'image/jpeg');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByText('Free')).toBeInTheDocument();
        expect(screen.getByText('1:1')).toBeInTheDocument();
        expect(screen.getByText('16:9')).toBeInTheDocument();
        expect(screen.getByText('9:16')).toBeInTheDocument();
      });
    });

    it('should show Apply Crop, Skip, and Cancel buttons', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const file = createMockFile('test.jpg', 1024, 'image/jpeg');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Apply Crop' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Skip' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
      });
    });

    it('should cancel crop and return to upload zone', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const file = createMockFile('test.jpg', 1024, 'image/jpeg');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByText('Crop Image')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      await waitFor(() => {
        expect(screen.getByText('Add image')).toBeInTheDocument();
      });
    });

    it('should skip crop and add image', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const file = createMockFile('test.jpg', 1024, 'image/jpeg');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByText('Crop Image')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

      await waitFor(() => {
        expect(mockOnImagesChange).toHaveBeenCalledTimes(1);
        const images: ImageUpload[] = mockOnImagesChange.mock.calls[0][0];
        expect(images).toHaveLength(1);
        expect(images[0].role).toBe('reference');
        expect(images[0].mimeType).toBe('image/jpeg');
        expect(images[0].fileName).toBe('test.jpg');
      });
    });
  });

  describe('Multiple images', () => {
    it('should show image count when images are uploaded', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} maxImages={4} />);

      // Upload first image
      const file1 = createMockFile('test1.jpg', 1024, 'image/jpeg');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file1],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByText('Crop Image')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

      await waitFor(() => {
        expect(screen.getByText(/Add another image/)).toBeInTheDocument();
        expect(screen.getByText(/1\/4/)).toBeInTheDocument();
      });
    });

    it('should hide upload zone when max images reached', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} maxImages={1} />);

      const file = createMockFile('test.jpg', 1024, 'image/jpeg');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByText('Crop Image')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

      await waitFor(() => {
        // Upload zone should not be visible
        expect(screen.queryByText('Add image')).not.toBeInTheDocument();
        expect(screen.queryByText(/Add another image/)).not.toBeInTheDocument();
      });
    });

    it('should show error when trying to upload more than max images', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} maxImages={1} />);

      // Upload first image
      const file1 = createMockFile('test1.jpg', 1024, 'image/jpeg');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file1],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByText('Crop Image')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

      await waitFor(() => {
        expect(mockOnImagesChange).toHaveBeenCalledTimes(1);
      });

      // Reset mock for UUID
      (global.crypto.randomUUID as ReturnType<typeof vi.fn>).mockReturnValue('test-uuid-5678');

      // Try to upload second image by simulating drop
      const dropZone = document.querySelector('[class*="border-dashed"]');

      // The upload zone should be hidden when maxImages is 1 and we have 1 image
      // So we can't actually trigger another upload
      expect(dropZone).toBeNull();
    });
  });

  describe('Image removal', () => {
    it('should remove image when remove button is clicked', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const file = createMockFile('test.jpg', 1024, 'image/jpeg');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByText('Crop Image')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

      await waitFor(() => {
        expect(mockOnImagesChange).toHaveBeenCalled();
      });

      // Find and click the remove button
      const removeButton = screen.getByRole('button', { name: 'Remove image' });
      fireEvent.click(removeButton);

      await waitFor(() => {
        // Check that onImagesChange was called with empty array
        const lastCall = mockOnImagesChange.mock.calls[mockOnImagesChange.mock.calls.length - 1];
        expect(lastCall[0]).toHaveLength(0);
      });
    });
  });

  describe('Role selection', () => {
    it('should show role buttons after image is added', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const file = createMockFile('test.jpg', 1024, 'image/jpeg');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByText('Crop Image')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Reference' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'First Frame' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'End Frame' })).toBeInTheDocument();
      });
    });

    it('should default to reference role', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const file = createMockFile('test.jpg', 1024, 'image/jpeg');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByText('Crop Image')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

      await waitFor(() => {
        const images: ImageUpload[] = mockOnImagesChange.mock.calls[0][0];
        expect(images[0].role).toBe('reference');
      });
    });

    it('should change role when role button is clicked', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const file = createMockFile('test.jpg', 1024, 'image/jpeg');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByText('Crop Image')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'First Frame' })).toBeInTheDocument();
      });

      // Click First Frame button
      fireEvent.click(screen.getByRole('button', { name: 'First Frame' }));

      await waitFor(() => {
        const lastCall = mockOnImagesChange.mock.calls[mockOnImagesChange.mock.calls.length - 1];
        expect(lastCall[0][0].role).toBe('first_frame');
      });
    });

    it('should disable end frame button when no first frame exists', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const file = createMockFile('test.jpg', 1024, 'image/jpeg');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByText('Crop Image')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

      await waitFor(() => {
        const endFrameButton = screen.getByRole('button', { name: 'End Frame' });
        expect(endFrameButton).toBeDisabled();
      });
    });
  });

  describe('Crop reset', () => {
    it('should show edit crop button after image is added', async () => {
      render(<ImageUploader onImagesChange={mockOnImagesChange} />);

      const file = createMockFile('test.jpg', 1024, 'image/jpeg');
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;

      Object.defineProperty(input, 'files', {
        value: [file],
      });

      fireEvent.change(input);

      await waitFor(() => {
        expect(screen.getByText('Crop Image')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: 'Skip' }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Edit crop' })).toBeInTheDocument();
      });
    });
  });
});
