import type { AuthorSummary } from "@/lib/types";
import { initials } from "./utils";

/**
 * Renders the author avatar, falling back to coloured initials when no image
 * is set (the seed users have no uploaded photo).
 */
export default function Avatar({
  author,
  className,
  size = 40,
}: {
  author: Pick<AuthorSummary, "first_name" | "last_name" | "avatar_url">;
  className?: string;
  size?: number;
}) {
  if (author.avatar_url) {
    return (
      <img
        src={author.avatar_url}
        alt=""
        className={className}
        style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover" }}
      />
    );
  }
  return (
    <span
      className="_app_avatar_fallback"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      aria-hidden="true"
    >
      {initials(author)}
    </span>
  );
}
