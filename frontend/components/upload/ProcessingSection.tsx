import type { UploadItem } from "@/types/upload";

type ProcessingSectionProps = {
  items: UploadItem[];
};

export function ProcessingSection({ items }: ProcessingSectionProps) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <h2 className="mb-3 text-lg font-semibold text-blue-700">Processing</h2>
      <div className="grid gap-3">
        {items.length === 0 ? (
          <p className="text-sm text-zinc-500">No files are processing.</p>
        ) : (
          items.map((item) => (
            <article
              key={item.id}
              className="flex gap-3 rounded-lg border border-blue-200 p-3"
            >
              <div className="h-20 w-20 animate-pulse rounded-md bg-zinc-200" />
              <div className="flex flex-col justify-center">
                <p className="text-sm font-medium">{item.name}</p>
                <p className="text-xs text-blue-700">Validating image...</p>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
