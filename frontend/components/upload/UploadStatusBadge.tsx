type UploadStatusBadgeProps = {
  processing: number;
  accepted: number;
  rejected: number;
};

export function UploadStatusBadge({ processing, accepted, rejected }: UploadStatusBadgeProps) {
  return (
    <div className="mt-4 text-sm text-zinc-700">
      <span className="mr-4">Processing: {processing}</span>
      <span className="mr-4">Accepted: {accepted}</span>
      <span>Rejected: {rejected}</span>
    </div>
  );
}
