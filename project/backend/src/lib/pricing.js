// Backend-only pricing engine. Never reimplement on the client.

export const VOLUMETRIC_DIVISOR = 5000;
export const MIN_SHIPPING_CHARGE = 40.0;
export const INTER_ZONE_SURCHARGE_PCT = 25.0;
export const COD_FEE = 30.0;
export const GST_PCT = 18.0;

// B2B gets a 20% discount on the shipping charge.
export const B2B_DISCOUNT_PCT = 20.0;

// [upperLimitKg, flatCharge]
export const WEIGHT_SLABS = [
  [0.5, 40.0],
  [1.0, 60.0],
  [2.0, 95.0],
  [5.0, 165.0],
  [10.0, 290.0],
];

export const PER_EXTRA_KG_ABOVE_TOP_SLAB = 28.0;

function round2(v) {
  return Math.round(v * 100) / 100;
}

// Round up to nearest 0.5 kg
export function roundUpHalf(value) {
  return Math.ceil(value * 2 - 1e-9) / 2;
}

function slabCharge(chargeableWeight) {
  for (const [upper, charge] of WEIGHT_SLABS) {
    if (chargeableWeight <= upper + 1e-9) {
      return {
        charge,
        label: `Up to ${upper} kg`,
      };
    }
  }

  const [topUpper, topCharge] =
    WEIGHT_SLABS[WEIGHT_SLABS.length - 1];

  const extraKg = Math.ceil(
    chargeableWeight - topUpper
  );

  const charge =
    topCharge +
    extraKg * PER_EXTRA_KG_ABOVE_TOP_SLAB;

  return {
    charge,
    label: `Above ${topUpper} kg (+${extraKg} kg x Rs.${PER_EXTRA_KG_ABOVE_TOP_SLAB})`,
  };
}

export function calculatePrice({
  actualWeightKg,
  lengthCm,
  widthCm,
  heightCm,
  originZone,
  destinationZone,
  paymentMode,
  orderType,
}) {
  // 1. Volumetric weight
  const volumetric = round2(
    (lengthCm * widthCm * heightCm) /
      VOLUMETRIC_DIVISOR
  );

  // 2. Chargeable weight
  const heavier = Math.max(
    actualWeightKg,
    volumetric
  );

  const chargeable =
    roundUpHalf(heavier);

  // 3. Weight slab
  const {
    charge: baseCharge,
    label: slabLabel,
  } = slabCharge(chargeable);

  const originalShippingCharge =
    Math.max(
      baseCharge,
      MIN_SHIPPING_CHARGE
    );

  const minimumApplied =
    baseCharge < MIN_SHIPPING_CHARGE;

  // 4. B2B discount
  const isB2B =
    orderType === "B2B";

  const b2bDiscount = isB2B
    ? round2(
        (originalShippingCharge *
          B2B_DISCOUNT_PCT) /
          100
      )
    : 0.0;

  const shippingCharge = isB2B
    ? round2(
        originalShippingCharge -
          b2bDiscount
      )
    : round2(
        originalShippingCharge
      );

  // 5. Inter-zone surcharge
  const interZone =
    originZone !== destinationZone;

  const surcharge = interZone
    ? round2(
        (shippingCharge *
          INTER_ZONE_SURCHARGE_PCT) /
          100
      )
    : 0.0;

  // 6. COD
  const isCod =
    paymentMode === "COD";

  const codFee = isCod
    ? COD_FEE
    : 0.0;

  // 7. Taxable amount
  const taxable = round2(
    shippingCharge +
      surcharge +
      codFee
  );

  // 8. GST
  const gst = round2(
    (taxable * GST_PCT) / 100
  );

  // 9. Final total
  const total = Math.round(
    taxable + gst
  );

  // 10. Complete breakdown
  return {
    actual_weight_kg:
      round2(actualWeightKg),

    volumetric_weight_kg:
      volumetric,

    chargeable_weight_kg:
      chargeable,

    volumetric_divisor:
      VOLUMETRIC_DIVISOR,

    slab_label:
      slabLabel,

    slab_charge:
      round2(baseCharge),

    minimum_charge_applied:
      minimumApplied,

    order_type:
      isB2B ? "B2B" : "B2C",

    original_shipping_charge:
      round2(originalShippingCharge),

    b2b_discount_pct:
      isB2B
        ? B2B_DISCOUNT_PCT
        : 0.0,

    b2b_discount:
      b2bDiscount,

    shipping_charge:
      shippingCharge,

    inter_zone:
      interZone,

    inter_zone_surcharge_pct:
      interZone
        ? INTER_ZONE_SURCHARGE_PCT
        : 0.0,

    inter_zone_surcharge:
      surcharge,

    cod_fee:
      codFee,

    taxable_amount:
      taxable,

    gst_pct:
      GST_PCT,

    gst_amount:
      gst,

    total_amount:
      total,

    currency:
      "INR",
  };
}