import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { api, apiError } from "@/lib/api";
import { PageHeader, Shell } from "@/components/Shell";
import { PriceBreakdown } from "@/components/PriceBreakdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const initial = {
  origin_area: "Satellite",
  destination_area: "Maninagar",

  order_type: "B2C",

  actual_weight_kg: "1",
  length_cm: "25",
  width_cm: "20",
  height_cm: "15",

  payment_mode: "PREPAID",

  pickup_address: "",
  delivery_address: "",

  receiver_name: "",
  receiver_phone: "",

  package_description: "",
};

const AreaSelect = ({
    areas,
    value,
    onChange,
    testid,
  }) => (
    <Select
      value={value}
      onValueChange={onChange}
    >
      <SelectTrigger
        data-testid={testid}
        className="mt-1.5 h-11 rounded-none"
      >
        <SelectValue />
      </SelectTrigger>

      <SelectContent
        position="popper"
        sideOffset={6}
        className="z-[100] max-h-72 w-[var(--radix-select-trigger-width)] border border-[#3a3d40] bg-[#111315] text-white opacity-100 shadow-2xl"
      >
        {areas.map((area) => (
          <SelectItem
            key={area.area}
            value={area.area}
            data-testid={`${testid}-option-${area.area}`}
            className="bg-[#111315] text-white focus:bg-[#24282b] focus:text-white"
          >
            {area.area} · {area.zone}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );


export default function CreateOrder() {
  const navigate = useNavigate();

  const [areas, setAreas] = useState([]);

  const [form, setForm] = useState(initial);

  const [quote, setQuote] = useState(null);
  const [quoting, setQuoting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [openSelect, setOpenSelect] = useState(null);

  /*
   * Every pricing request gets a unique number.
   * This prevents an old API response from replacing
   * the newest price.
   */
  const quoteRequestId = useRef(0);
  const submittingRef = useRef(false);

  const [idemKey] = useState(
    () =>
      `${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}`
  );

  // =====================================================
  // FORM SETTER
  // =====================================================

  const set = (key) => (value) => {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  };

  // =====================================================
  // LOAD AREAS
  // =====================================================

  useEffect(() => {
    api
      .get("/meta/config")
      .then((response) => {
        setAreas(response.data.areas || []);
      })
      .catch(() => {});
  }, []);

  // =====================================================
  // LIVE PRICE QUOTE
  // =====================================================

  useEffect(() => {
    const weight = Number(form.actual_weight_kg);
    const length = Number(form.length_cm);
    const width = Number(form.width_cm);
    const height = Number(form.height_cm);

    const valid =
      Boolean(form.origin_area) &&
      Boolean(form.destination_area) &&
      [weight, length, width, height].every(n => Number.isFinite(n) && n > 0);

    /*
     * Increase request ID whenever ANY pricing-related
     * field changes.
     */
    const requestId = ++quoteRequestId.current;

    if (!valid) {
      setQuote(null);
      setQuoting(false);
      return;
    }

    /*
     * Remove the old quote immediately.
     * Therefore ₹176 cannot remain visible while
     * the new B2B/B2C/weight quote is loading.
     */
    setQuote(null);
    setError("");
    setQuoting(true);

    let cancelled = false;
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        const response = await api.post(
          "/pricing/quote",
          {
            origin_area: form.origin_area,
            destination_area: form.destination_area,

            // IMPORTANT:
            // Send the CURRENT order type.
            order_type:
              form.order_type === "B2B"
                ? "B2B"
                : "B2C",

            actual_weight_kg: weight,
            length_cm: length,
            width_cm: width,
            height_cm: height,

            payment_mode:
              form.payment_mode === "COD"
                ? "COD"
                : "PREPAID",
          }, { signal: controller.signal }
        );

        /*
         * Only the latest request can update the quote.
         */
        if (
          !cancelled &&
          requestId === quoteRequestId.current
        ) {
          setQuote(response.data);
        }
      } catch (err) {
        if (
          !cancelled &&
          requestId === quoteRequestId.current
        ) {
          setQuote(null);
          setError(apiError(err));
        }
      } finally {
        if (
          !cancelled &&
          requestId === quoteRequestId.current
        ) {
          setQuoting(false);
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [
    form.origin_area,
    form.destination_area,
    form.order_type,
    form.actual_weight_kg,
    form.length_cm,
    form.width_cm,
    form.height_cm,
    form.payment_mode,
  ]);

  // =====================================================
  // SUBMIT ORDER
  // =====================================================

  const submit = async (e) => {
    e.preventDefault();
    if (submittingRef.current || quoting || !quote) return;
    submittingRef.current = true;

    setError("");
    setSubmitting(true);

    try {
      const payload = {
        origin_area: form.origin_area,
        destination_area: form.destination_area,

        order_type:
          form.order_type === "B2B"
            ? "B2B"
            : "B2C",

        actual_weight_kg:
          Number(form.actual_weight_kg),

        length_cm:
          Number(form.length_cm),

        width_cm:
          Number(form.width_cm),

        height_cm:
          Number(form.height_cm),

        payment_mode:
          form.payment_mode === "COD"
            ? "COD"
            : "PREPAID",

        pickup_address:
          form.pickup_address,

        delivery_address:
          form.delivery_address,

        receiver_name:
          form.receiver_name,

        receiver_phone:
          form.receiver_phone,

        package_description:
          form.package_description,

        idempotency_key: idemKey,
      };

      const { data } = await api.post(
        "/orders",
        payload
      );

      toast.success(
        `Order ${data.tracking_id} created`
      );

      navigate(`/orders/${data.id}`);
    } catch (err) {
      const msg = apiError(err);

      setError(msg);
      toast.error(msg);
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  // =====================================================
  // AREA SELECT
  // =====================================================


  // =====================================================
  // RENDER
  // =====================================================

  return (
    <Shell>
      <PageHeader
        title="New Order"
        subtitle="Pricing is computed by the backend engine as you type."
      />

      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <form
          onSubmit={submit}
          className="space-y-6"
          data-testid="create-order-form"
        >
          {/* =================================================
              ROUTE
          ================================================= */}

          <section className="border border-border bg-card p-5">
            <h2 className="font-heading text-lg font-bold">
              Route
            </h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <Label>Pickup area</Label>

                <AreaSelect
                  areas={areas}
                  value={form.origin_area}
                  onChange={set("origin_area")}
                  testid="origin-area-select"
                />
              </div>

              <div>
                <Label>Delivery area</Label>

                <AreaSelect
                  areas={areas}
                  value={form.destination_area}
                  onChange={set("destination_area")}
                  testid="destination-area-select"
                />
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="pu">
                  Pickup address
                </Label>

                <Textarea
                  id="pu"
                  data-testid="pickup-address-input"
                  required
                  rows={2}
                  value={form.pickup_address}
                  onChange={(e) =>
                    set("pickup_address")(
                      e.target.value
                    )
                  }
                  className="mt-1.5 rounded-none"
                />
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="da">
                  Delivery address
                </Label>

                <Textarea
                  id="da"
                  data-testid="delivery-address-input"
                  required
                  rows={2}
                  value={form.delivery_address}
                  onChange={(e) =>
                    set("delivery_address")(
                      e.target.value
                    )
                  }
                  className="mt-1.5 rounded-none"
                />
              </div>
            </div>
          </section>

          {/* =================================================
              PACKAGE
          ================================================= */}

          <section className="border border-border bg-card p-5">
            <h2 className="font-heading text-lg font-bold">
              Package
            </h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-4">
              <div className="sm:col-span-4">
                <Label htmlFor="desc">
                  Description
                </Label>

                <Input
                  id="desc"
                  data-testid="package-description-input"
                  required
                  value={form.package_description}
                  onChange={(e) =>
                    set("package_description")(
                      e.target.value
                    )
                  }
                  className="mt-1.5 rounded-none"
                />
              </div>

              <div>
                <Label htmlFor="wt">
                  Weight (kg)
                </Label>

                <Input
                  id="wt"
                  data-testid="weight-input"
                  type="number"
                  step="0.1"
                  min="0.1"
                  required
                  value={form.actual_weight_kg}
                  onChange={(e) =>
                    set("actual_weight_kg")(
                      e.target.value
                    )
                  }
                  className="mt-1.5 rounded-none"
                />
              </div>

              <div>
                <Label htmlFor="l">
                  Length (cm)
                </Label>

                <Input
                  id="l"
                  data-testid="length-input"
                  type="number"
                  step="1"
                  min="1"
                  required
                  value={form.length_cm}
                  onChange={(e) =>
                    set("length_cm")(
                      e.target.value
                    )
                  }
                  className="mt-1.5 rounded-none"
                />
              </div>

              <div>
                <Label htmlFor="w">
                  Width (cm)
                </Label>

                <Input
                  id="w"
                  data-testid="width-input"
                  type="number"
                  step="1"
                  min="1"
                  required
                  value={form.width_cm}
                  onChange={(e) =>
                    set("width_cm")(
                      e.target.value
                    )
                  }
                  className="mt-1.5 rounded-none"
                />
              </div>

              <div>
                <Label htmlFor="h">
                  Height (cm)
                </Label>

                <Input
                  id="h"
                  data-testid="height-input"
                  type="number"
                  step="1"
                  min="1"
                  required
                  value={form.height_cm}
                  onChange={(e) =>
                    set("height_cm")(
                      e.target.value
                    )
                  }
                  className="mt-1.5 rounded-none"
                />
              </div>
            </div>
          </section>

          {/* =================================================
              RECEIVER + PAYMENT
          ================================================= */}

          <section className="border border-border bg-card p-5">
            <h2 className="font-heading text-lg font-bold">
              Receiver &amp; payment
            </h2>

            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <div>
                <Label htmlFor="rn">
                  Receiver name
                </Label>

                <Input
                  id="rn"
                  data-testid="receiver-name-input"
                  required
                  value={form.receiver_name}
                  onChange={(e) =>
                    set("receiver_name")(
                      e.target.value
                    )
                  }
                  className="mt-1.5 rounded-none"
                />
              </div>

              <div>
                <Label htmlFor="rp">
                  Receiver phone
                </Label>

                <Input
                  id="rp"
                  data-testid="receiver-phone-input"
                  required
                  value={form.receiver_phone}
                  onChange={(e) =>
                    set("receiver_phone")(
                      e.target.value
                    )
                  }
                  className="mt-1.5 rounded-none"
                />
              </div>

              {/* =================================================
                  ORDER TYPE
              ================================================= */}

              <div
                className={`relative z-30 sm:col-span-2 transition-all duration-200 ${
                  openSelect === "order_type"
                    ? "pb-32"
                    : ""
                }`}
              >
                <Label>
                  Order type
                </Label>

                <Select
                  value={form.order_type}
                  onValueChange={set("order_type")}
                  open={
                    openSelect === "order_type"
                  }
                  onOpenChange={(open) =>
                    setOpenSelect(
                      open
                        ? "order_type"
                        : null
                    )
                  }
                >
                  <SelectTrigger
                    data-testid="order-type-select"
                    className="mt-1.5 h-11 w-full rounded-none"
                  >
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent
                    position="popper"
                    sideOffset={6}
                    className="z-[100] w-[var(--radix-select-trigger-width)] border border-[#3a3d40] bg-[#111315] text-white opacity-100 shadow-2xl"
                  >
                    <SelectItem
                      value="B2C"
                      data-testid="order-type-b2c"
                      className="bg-[#111315] text-white focus:bg-[#24282b] focus:text-white"
                    >
                      B2C — Business to Customer
                    </SelectItem>

                    <SelectItem
                      value="B2B"
                      data-testid="order-type-b2b"
                      className="bg-[#111315] text-white focus:bg-[#24282b] focus:text-white"
                    >
                      B2B — Business to Business
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* =================================================
                  PAYMENT MODE
              ================================================= */}

              <div
                className={`relative z-20 sm:col-span-2 transition-all duration-200 ${
                  openSelect === "payment_mode"
                    ? "pb-32"
                    : ""
                }`}
              >
                <Label>
                  Payment mode
                </Label>

                <Select
                  value={form.payment_mode}
                  onValueChange={set("payment_mode")}
                  open={
                    openSelect === "payment_mode"
                  }
                  onOpenChange={(open) =>
                    setOpenSelect(
                      open
                        ? "payment_mode"
                        : null
                    )
                  }
                >
                  <SelectTrigger
                    data-testid="payment-mode-select"
                    className="mt-1.5 h-11 w-full rounded-none"
                  >
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent
                    position="popper"
                    sideOffset={6}
                    className="z-[100] w-[var(--radix-select-trigger-width)] border border-[#3a3d40] bg-[#111315] text-white opacity-100 shadow-2xl"
                  >
                    <SelectItem
                      value="PREPAID"
                      data-testid="payment-mode-prepaid"
                      className="bg-[#111315] text-white focus:bg-[#24282b] focus:text-white"
                    >
                      Prepaid
                    </SelectItem>

                    <SelectItem
                      value="COD"
                      data-testid="payment-mode-cod"
                      className="bg-[#111315] text-white focus:bg-[#24282b] focus:text-white"
                    >
                      Cash on delivery (+₹30)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </section>

          {/* =================================================
              ERROR
          ================================================= */}

          {error ? (
            <p
              data-testid="create-order-error"
              className="border-l-2 border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          ) : null}

          {/* =================================================
              SUBMIT
          ================================================= */}

          <Button
            data-testid="submit-order-button"
            type="submit"
            disabled={
              submitting ||
              quoting ||
              !quote
            }
            className="w-full rounded-none sm:w-auto"
          >
            {submitting
              ? "Creating order…"
              : quoting
              ? "Calculating price…"
              : `Confirm & create${
                  quote
                    ? ` · ₹${quote.breakdown.total_amount}`
                    : ""
                }`}
          </Button>
        </form>

        {/* =================================================
            PRICE SUMMARY
        ================================================= */}

        <aside className="lg:sticky lg:top-20 lg:self-start">
          {quoting ? (
            <div
              data-testid="quote-loading"
              className="flex h-64 items-center justify-center border border-border bg-muted/50"
            >
              <span className="text-sm text-muted-foreground">
                Calculating price…
              </span>
            </div>
          ) : quote ? (
            <>
              <div className="mb-3 flex items-center gap-2 border border-border bg-muted/50 px-3 py-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  Zones
                </span>

                <span
                  data-testid="quote-zones"
                  className="font-mono text-xs font-bold"
                >
                  {quote.origin_zone}
                  {" → "}
                  {quote.destination_zone}
                </span>

                {quote.breakdown.inter_zone ? (
                  <span className="ml-auto rounded-sm border border-amber-300 bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                    INTER-ZONE
                  </span>
                ) : (
                  <span className="ml-auto rounded-sm border border-emerald-300 bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-900">
                    SAME ZONE
                  </span>
                )}
              </div>

              <PriceBreakdown
                b={quote.breakdown}
              />
            </>
          ) : (
            <div className="border border-dashed border-border p-6 text-sm text-muted-foreground">
              Enter weight and dimensions to see the price breakdown.
            </div>
          )}
        </aside>
      </div>
    </Shell>
  );
}