import { Star } from "lucide-react";

interface ReviewSummaryProps {
  rating: number;
  total: number;
  onClick: () => void;
}

export default function ReviewSummary({
  rating,
  total,
  onClick,
}: ReviewSummaryProps) {
  return (
    <div className="border-t border-[var(--border-color)] pt-4 mt-2">
      <button
        onClick={onClick}
        className="w-full text-left group cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <Star
            size={16}
            className={`${
              total > 0
                ? "fill-yellow-400 text-yellow-400"
                : "text-gray-300"
            }`}
          />

          <span className="font-semibold text-sm text-[var(--text-dark)]">
            {total > 0 ? rating.toFixed(1) : "Sin reseñas"}
          </span>

          {total > 0 && (
            <span className="text-xs text-gray-500">
              ({total} {total === 1 ? "reseña" : "reseñas"})
            </span>
          )}
        </div>

        <span className="text-sm text-[var(--accent-main)] group-hover:underline mt-1 inline-block">
          Ver reseñas →
        </span>
      </button>
    </div>
  );
}