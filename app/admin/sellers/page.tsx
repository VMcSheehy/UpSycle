import type { Metadata } from "next";

import { prisma } from "@/lib/prisma";
import { presignVettingPhotoUrl } from "@/lib/s3";
import StatusBadge, { sellerStatusLabel } from "@/components/admin/StatusBadge";
import SellerActionButtons from "@/components/admin/SellerActionButtons";
import CopySocialLink from "@/components/admin/CopySocialLink";
import AdminDataTable, { type AdminTableColumn, type AdminTableRow } from "@/components/admin/AdminDataTable";
import { sellerTierLabel } from "@/lib/format";

const sellerColumns: AdminTableColumn[] = [
  { key: "seller", label: "Seller" },
  { key: "email", label: "Email" },
  { key: "listings", label: "Listings" },
  { key: "tier", label: "Tier" },
  { key: "status", label: "Status" },
  { key: "actions", label: "Actions", sortable: false, filterable: false },
];

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sellers — Admin — UpSycle Market",
};

function sellerName(user: { firstName: string | null; lastName: string | null }): string {
  return [user.firstName, user.lastName].filter(Boolean).join(" ") || "—";
}

export default async function AdminSellersPage() {
  const sellers = await prisma.sellerProfile.findMany({
    orderBy: { createdAt: "asc" },
    include: {
      user: { select: { firstName: true, lastName: true, email: true } },
      samplePhotos: { orderBy: { createdAt: "asc" } },
      _count: { select: { products: true } },
    },
  });

  const pending = sellers.filter((s) => s.approvalStatus === "PENDING");
  const others = sellers.filter((s) => s.approvalStatus !== "PENDING");

  // The seller-vetting S3 bucket blocks all public access (lib/s3.ts) — the
  // plain URL stored on SellerSamplePhoto.url 403s if used directly as an
  // <img> src, so each one is re-signed into a short-lived GET URL here,
  // just for the pending applications actually being rendered below.
  const pendingPhotos = pending.flatMap((s) => s.samplePhotos);
  const photoViewUrls = new Map(
    await Promise.all(
      pendingPhotos.map(async (photo) => [photo.id, await presignVettingPhotoUrl(photo.url)] as const),
    ),
  );

  const sellerRows: AdminTableRow[] = others.map((seller) => ({
    key: seller.id,
    cells: {
      seller: { value: sellerName(seller.user) },
      email: { value: seller.user.email },
      listings: { value: seller._count.products },
      tier: { value: sellerTierLabel(seller.tier) },
      status: {
        value: sellerStatusLabel(seller.approvalStatus),
        display: <StatusBadge status={seller.approvalStatus} />,
      },
      actions: {
        value: "",
        display: (
          <div className="space-y-3">
            <SellerActionButtons
              sellerId={seller.id}
              status={seller.approvalStatus}
              foundingOffer={seller.foundingOffer}
            />
            {seller.approvalStatus === "APPROVED" && (
              <CopySocialLink targetType="artist" sellerProfileId={seller.id} defaultCampaign={seller.slug} />
            )}
          </div>
        ),
      },
    },
  }));

  return (
    <section>
      <div className="eyebrow">Sellers</div>
      <h1 className="admin-page-title">Seller Applications &amp; Accounts</h1>
      <p className="admin-page-sub">
        Review pending applications, and approve, suspend, or reinstate any seller account.
      </p>

      <h2 className="mb-4 font-serif text-[1.3rem] font-normal text-[var(--cream)]">
        Pending Applications ({pending.length})
      </h2>
      {pending.length === 0 ? (
        <p className="mb-10 text-[0.85rem] font-light text-[var(--muted2)]">
          No applications are waiting for review right now.
        </p>
      ) : (
        <div className="mb-10">
          {pending.map((seller) => (
            <div key={seller.id} className="admin-review-card">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3>{sellerName(seller.user)}</h3>
                  <p className="text-[0.8rem] text-[var(--muted2)]">{seller.user.email}</p>
                </div>
                <StatusBadge status={seller.approvalStatus} />
              </div>

              <dl className="admin-review-grid">
                <div className="admin-review-field">
                  <dt>Website</dt>
                  <dd>
                    {seller.websiteUrl ? (
                      <a
                        href={seller.websiteUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[var(--rg-light)] no-underline hover:underline"
                      >
                        {seller.websiteUrl}
                      </a>
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
                <div className="admin-review-field">
                  <dt>Expected Monthly Sales</dt>
                  <dd>{seller.expectedMonthlySales ?? "—"}</dd>
                </div>
                <div className="admin-review-field">
                  <dt>Applied plan</dt>
                  <dd>{sellerTierLabel(seller.requestedTier ?? seller.tier)}</dd>
                </div>
                <div className="admin-review-field">
                  <dt>Social Media</dt>
                  <dd>
                    {seller.socialMediaUrls.length > 0 ? (
                      <ul className="list-none">
                        {seller.socialMediaUrls.map((url) => (
                          <li key={url}>
                            <a
                              href={url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[var(--rg-light)] no-underline hover:underline"
                            >
                              {url}
                            </a>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      "—"
                    )}
                  </dd>
                </div>
                <div className="admin-review-field">
                  <dt>Applied</dt>
                  <dd>{seller.createdAt.toLocaleDateString()}</dd>
                </div>
              </dl>

              {seller.samplePhotos.length > 0 && (
                <>
                  <div className="form-label mb-2">Sample Product Photos</div>
                  <div className="admin-photo-grid">
                    {seller.samplePhotos.map((photo) => (
                      // eslint-disable-next-line @next/next/no-img-element -- presigned S3 GET URLs, no next/image domain config for these yet
                      <img key={photo.id} src={photoViewUrls.get(photo.id) ?? photo.url} alt="Seller sample product" />
                    ))}
                  </div>
                </>
              )}

              <SellerActionButtons
                sellerId={seller.id}
                status={seller.approvalStatus}
                foundingOffer={seller.foundingOffer}
              />
            </div>
          ))}
        </div>
      )}

      <h2 className="mb-4 font-serif text-[1.3rem] font-normal text-[var(--cream)]">
        All Seller Accounts
      </h2>
      <AdminDataTable
        columns={sellerColumns}
        rows={sellerRows}
        emptyMessage="No approved or suspended sellers yet."
      />
    </section>
  );
}
