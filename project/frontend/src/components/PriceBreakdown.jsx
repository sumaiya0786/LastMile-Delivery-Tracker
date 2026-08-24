import { inr } from "@/lib/api";

const Row = ({
  label,
  value,
  sub,
  strong,
  testid,
}) => (
  <div className="flex items-baseline justify-between gap-4 bg-[#111315] py-1.5">
    <div>
      <p
        className={`text-sm ${
          strong
            ? "font-semibold text-foreground"
            : "text-muted-foreground"
        }`}
      >
        {label}
      </p>

      {sub ? (
        <p className="text-xs text-muted-foreground/80">
          {sub}
        </p>
      ) : null}
    </div>

    <p
      data-testid={testid}
      className={`font-mono tabular-nums ${
        strong
          ? "text-lg font-bold"
          : "text-sm"
      }`}
    >
      {value}
    </p>
  </div>
);

export const PriceBreakdown = ({
  b,
  compact = false,
}) => {
  if (!b) return null;

  return (
    <div
      data-testid="price-breakdown"
      className="border border-border bg-[#111315] opacity-100"
    >
      {/* Header */}
      <div className="border-b border-border bg-[#171a1d] px-4 py-2.5">
        <p className="font-heading text-sm font-bold uppercase tracking-wider text-foreground">
          Price breakdown
        </p>

        <p className="text-xs text-muted-foreground">
          Computed by the backend pricing engine
        </p>
      </div>

      {/* Rows */}
      <div className="divide-y divide-border/70 bg-[#111315] px-4 py-2">
        <Row
          label="Actual weight"
          value={`${b.actual_weight_kg} kg`}
          testid="pb-actual-weight"
        />

        <Row
          label="Volumetric weight"
          sub={`(L × W × H) / ${b.volumetric_divisor}`}
          value={`${b.volumetric_weight_kg} kg`}
          testid="pb-volumetric-weight"
        />

        <Row
          label="Chargeable weight"
          sub="max(actual, volumetric), rounded up to next 0.5 kg"
          value={`${b.chargeable_weight_kg} kg`}
          testid="pb-chargeable-weight"
        />

        <Row
          label={`Slab charge — ${b.slab_label}`}
          value={inr(b.slab_charge)}
          testid="pb-slab-charge"
        />

        {/* B2B information */}
        {b.order_type === "B2B" ? (
          <>
            <Row
              label="Original shipping charge"
              value={inr(b.original_shipping_charge)}
              testid="pb-original-shipping"
            />

            <Row
              label={`B2B discount (${b.b2b_discount_pct}%)`}
              value={`−${inr(b.b2b_discount)}`}
              testid="pb-b2b-discount"
            />
          </>
        ) : null}

        <Row
          label="Shipping charge"
          sub={
            b.minimum_charge_applied
              ? "₹40 minimum shipping charge applied"
              : undefined
          }
          value={inr(b.shipping_charge)}
          testid="pb-shipping-charge"
        />

        {b.inter_zone ? (
          <Row
            label={`Inter-zone surcharge (${b.inter_zone_surcharge_pct}%)`}
            value={inr(b.inter_zone_surcharge)}
            testid="pb-interzone"
          />
        ) : (
          <Row
            label="Inter-zone surcharge"
            sub="Same zone — not applicable"
            value={inr(0)}
            testid="pb-interzone"
          />
        )}

        <Row
          label="COD fee"
          value={inr(b.cod_fee)}
          testid="pb-cod-fee"
        />

        {!compact ? (
          <Row
            label="Taxable amount"
            value={inr(b.taxable_amount)}
            testid="pb-taxable"
          />
        ) : null}

        <Row
          label={`GST (${b.gst_pct}%)`}
          value={inr(b.gst_amount)}
          testid="pb-gst"
        />

        <div className="mt-1 border-t border-border bg-[#111315] pt-2">
          <Row
            label="Total payable"
            sub="Rounded to nearest rupee"
            value={inr(b.total_amount)}
            strong
            testid="pb-total"
          />
        </div>
      </div>
    </div>
  );
};