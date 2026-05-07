type UploadDropzoneProps = {
  onPickFiles: (files: FileList | null) => void;
};

export function UploadDropzone({ onPickFiles }: UploadDropzoneProps) {
  return (
    <label
      className="inline-flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-blue-600 text-2xl font-semibold text-white shadow-sm transition hover:bg-blue-500"
      title="Add images"
      aria-label="Add images"
    >
      <span className="-mt-0.5">+</span>
      <input
        type="file"
        accept=".heic,.png,.jpg,.jpeg,image/heic,image/png,image/jpeg"
        multiple
        onChange={(event) => onPickFiles(event.target.files)}
        className="hidden"
      />
    </label>
  );
}
