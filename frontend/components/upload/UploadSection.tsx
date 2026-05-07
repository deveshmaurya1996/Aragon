import { UploadItemCard } from "./UploadItemCard";
import type { UploadItem } from "@/types/upload";

type UploadSectionProps = {
  title: string;
  tone: "success" | "error";
  emptyMessage: string;
  items: UploadItem[];
};

export function UploadSection({ title, tone, emptyMessage, items }: UploadSectionProps) {
  const headingTone = tone === "success" ? "text-green-700" : "text-red-700";

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <h2 className={`mb-3 text-lg font-semibold ${headingTone}`}>{title}</h2>
      <div className="grid gap-3">
        {items.length === 0 ? (
          <p className="text-sm text-zinc-500">{emptyMessage}</p>
        ) : (
          items.map((item) => (
            <UploadItemCard
              key={item.id}
              name={item.name}
              previewUrl={item.previewUrl}
              reasons={item.reasons}
              tone={tone}
            />
          ))
        )}
      </div>
    </div>
  );
}
