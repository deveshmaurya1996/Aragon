import Image from "next/image";

type UploadItemCardProps = {
  name: string;
  previewUrl: string;
  reasons: string[];
  tone: "success" | "error";
};

export function UploadItemCard({ name, previewUrl, reasons, tone }: UploadItemCardProps) {
  const border = tone === "success" ? "border-green-200" : "border-red-200";
  const text = tone === "success" ? "text-green-700" : "text-red-700";

  return (
    <article className={`flex gap-3 rounded-lg border p-3 ${border}`}>
      <Image
        src={previewUrl}
        alt={name}
        width={80}
        height={80}
        unoptimized
        className="h-20 w-20 rounded-md object-cover"
      />
      <div>
        <p className="text-sm font-medium">{name}</p>
        {tone === "success" ? (
          <p className={`text-xs ${text}`}>{reasons[0] ?? "Validated successfully"}</p>
        ) : (
          <ul className={`mt-1 list-disc pl-4 text-xs ${text}`}>
            {reasons.map((reason) => (
              <li key={`${name}-${reason}`}>{reason}</li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
