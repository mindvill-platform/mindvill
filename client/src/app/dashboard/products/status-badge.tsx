import type { ProductStatus } from "@/lib/api";
import { Chip } from "@/components/ui/chip";

export function StatusBadge({ status, blocked = false }: { status: ProductStatus; blocked?: boolean }) {
  if (blocked) return <Chip tone="bad">Taken down</Chip>;
  return status === "published" ? <Chip tone="good">Published</Chip> : status === "draft" ? <Chip tone="waiting">Draft</Chip> : <Chip tone="idle">Archived</Chip>;
}
