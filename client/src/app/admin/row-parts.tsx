import Link from "next/link";
import { adminDate, type AdminOrderRow, type AdminProductRow } from "@/lib/admin";
import { formatNaira } from "@/lib/money";
import { productPath } from "@/lib/site";
import { Badge } from "./parts";
import { ReasonAction } from "./reason-action";

export function ProductRow({ product, showStore = true }: { product: AdminProductRow; showStore?: boolean }) {
  const live = product.status === "published" && !product.blockedAt;
  return (
    <li className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{product.title}</p>
          <p className="text-sm text-dust">
            {formatNaira(product.price)}
            {showStore && product.store && <> · {product.store.name}</>}
            {product.kind === "service" ? " · service" : product.kind === "course" ? ` · course, ${product.lessonCount} published lessons` : product.fileCount !== undefined && <> · {product.fileCount} files</>}
            {" · "}added {adminDate.format(new Date(product.createdAt))}
          </p>
          {product.nextSteps && <p className="mt-1 max-w-xl whitespace-pre-line text-sm text-dust [overflow-wrap:anywhere]">After paying: “{product.nextSteps}”</p>}
          {product.blockedAt && <p className="mt-1 text-sm text-clay">Taken down: {product.blockReason}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {product.blockedAt ? (
            <Badge tone="danger">Taken down</Badge>
          ) : (
            <Badge tone={live ? "good" : product.status === "draft" ? "waiting" : "idle"}>{product.status === "published" ? "Live" : product.status === "draft" ? "Draft" : "Archived"}</Badge>
          )}
          {live && product.store && (
            <a href={productPath(product.store.slug, product.slug)} target="_blank" rel="noreferrer" className="text-sm font-semibold text-accent hover:text-accent-dark">
              View
            </a>
          )}
        </div>
      </div>
      <div className="mt-3">
        {product.blockedAt ? (
          <ReasonAction action="product.unblock" id={product.id} label="Restore product" prompt="Why restore it? (recorded in the audit log)" />
        ) : (
          <ReasonAction
            action="product.block"
            id={product.id}
            tone="danger"
            label="Take down"
            prompt="Why take it down? The seller sees this reason. People who already bought it keep their access."
          />
        )}
      </div>
    </li>
  );
}

const statusLabel = { paid: "Paid", pending: "Pending", refunded: "Refunded", revoked: "Access removed" } as const;

export function OrderRow({ order, showStore = true }: { order: AdminOrderRow; showStore?: boolean }) {
  return (
    <li className="p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{order.buyerName || order.buyerEmail}</p>
          <p className="text-sm text-dust">
            {order.buyerName && <>{order.buyerEmail} · </>}
            {order.product.title}
            {showStore && (
              <>
                {" · "}
                <Link href={`/admin/stores/${order.store.id}`} className="text-accent hover:text-accent-dark">
                  {order.store.name}
                </Link>
              </>
            )}
          </p>
          {order.heldAt && <p className="mt-1 text-sm text-clay">On hold: {order.holdReason}</p>}
        </div>
        <div className="shrink-0 text-right">
          <p className="font-semibold">{order.amount === 0 ? "Gift" : formatNaira(order.amount)}</p>
          <p className="text-xs text-dust">{adminDate.format(new Date(order.paidAt ?? order.createdAt))}</p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Badge tone={order.status === "paid" ? "good" : order.status === "pending" ? "active" : order.status === "refunded" ? "idle" : "danger"}>{statusLabel[order.status]}</Badge>
        <Badge>{order.source === "manual" ? "Added by seller" : "Checkout"}</Badge>
        {order.heldAt && <Badge tone="waiting">On hold</Badge>}
      </div>
      <div className="mt-3">
        {order.heldAt ? (
          <ReasonAction action="order.release" id={order.id} label="Release sale" prompt="Why release it? (recorded in the audit log)" />
        ) : (
          <ReasonAction action="order.hold" id={order.id} tone="danger" label="Hold sale" prompt="Why hold this sale? The seller sees this reason." />
        )}
      </div>
    </li>
  );
}

