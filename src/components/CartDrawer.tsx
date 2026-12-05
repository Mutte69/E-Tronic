"use client";

import { useEffect, useState } from "react";
import { useCart } from "@/lib/cart-context";
import { createOrder, createPublicQuotation } from "@/app/actions";
import { downloadQuotationPdf } from "@/lib/quotation-pdf";
import SubmitButton from "@/components/SubmitButton";
import { formatMVR } from "@/lib/pricing";
import type { Settings } from "@/lib/types";

export default function CartDrawer({ settings }: { settings: Settings | null }) {
  const { items, removeItem, setQty, subtotal, count, clear, isOpen: open, openCart, closeCart } = useCart();
  const setOpen = (v: boolean) => (v ? openCart() : closeCart());
  const [showQuote, setShowQuote] = useState(false);
  const [renderedAt, setRenderedAt] = useState(0);

  const [quoteName, setQuoteName] = useState("");
  const [quotePhone, setQuotePhone] = useState("");
  const [quoteTin, setQuoteTin] = useState("");
  const [quoteHoneypot, setQuoteHoneypot] = useState("");
  const [quoting, setQuoting] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteDone, setQuoteDone] = useState<string | null>(null);

  useEffect(() => {
    if (open && !renderedAt) setRenderedAt(Date.now());
  }, [open, renderedAt]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeCart();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, closeCart]);

  const savings = items.reduce(
    (s, i) => s + (i.original_price && i.original_price > i.price ? (i.original_price - i.price) * i.qty : 0),
    0
  );

  async function handleGetQuotation() {
    setQuoteError(null);
    setQuoting(true);
    try {
      const result = await createPublicQuotation({
        items,
        customerName: quoteName,
        customerPhone: quotePhone,
        customerTin: quoteTin,
        formRenderedAt: renderedAt,
        honeypot: quoteHoneypot,
      });

      if (!result.ok) {
        setQuoteError(result.error);
        return;
      }

      await downloadQuotationPdf(result.quotation, settings);
      const validUntil = result.quotation.valid_until
        ? new Date(result.quotation.valid_until).toLocaleDateString()
        : null;
      setQuoteDone(validUntil);
      clear();
    } catch (err) {
      setQuoteError(
        err instanceof Error
          ? `Something went wrong: ${err.message}`
          : "Something went wrong creating your quotation. Please try again."
      );
    } finally {
      setQuoting(false);
    }
  }

  return (
    <>
      {/* room under the footer for the floating cart bar, only when it shows */}
      {count > 0 && <div className="sm:hidden h-24 bg-surface" aria-hidden="true" />}
      {count > 0 && !open && (
        <button
          onClick={() => setOpen(true)}
          className="sm:hidden fixed bottom-4 inset-x-4 z-50 flex items-center justify-between rounded-2xl bg-paper active:scale-[0.98] transition-all duration-150 text-ink font-body text-sm font-semibold px-5 py-4 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)]"
          aria-label="Open cart"
        >
          <span className="flex items-center gap-2">
            <span className="bg-copper text-ink rounded-full min-w-[22px] h-[22px] px-1 flex items-center justify-center text-[11px] font-mono">
              {count}
            </span>
            View cart
          </span>
          <span className="font-mono">{formatMVR(subtotal)}</span>
        </button>
      )}

      <div
        className={`fixed inset-0 z-[90] flex justify-end transition-opacity duration-300 ${
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        aria-hidden={!open}
      >
        <button
          className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          aria-label="Close cart"
          tabIndex={open ? 0 : -1}
          onClick={() => setOpen(false)}
        />
        <div
          className={`relative w-full max-w-md bg-ink border-l border-line h-full overflow-y-auto p-5 sm:p-6 transition-transform duration-300 ease-out ${
            open ? "translate-x-0" : "translate-x-full"
          }`}
        >
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-display text-xl">
              Your cart {count > 0 && <span className="text-muted text-base">({count})</span>}
            </h2>
            <button
              onClick={() => setOpen(false)}
              className="w-9 h-9 rounded-full bg-surface-raised text-paper flex items-center justify-center hover:bg-line transition-colors"
              aria-label="Close cart"
            >
              ✕
            </button>
          </div>

          {quoteDone ? (
            <div className="border border-copper/40 rounded-md p-4 mb-4">
              <p className="font-body text-sm text-paper mb-1">
                Quotation downloaded.
              </p>
              <p className="font-body text-xs text-muted">
                Valid until {quoteDone}. Check your downloads for the PDF.
              </p>
              <button
                onClick={() => setQuoteDone(null)}
                className="mt-3 font-mono text-xs text-copper-bright hover:text-copper transition-colors"
              >
                Start a new cart
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-16">
              <p className="font-display text-lg text-paper mb-1">Your cart is empty</p>
              <p className="font-body text-sm text-muted mb-5">Add a few items and order in one WhatsApp message.</p>
              <button
                onClick={() => setOpen(false)}
                className="rounded-xl bg-copper hover:bg-copper-bright text-ink font-body text-sm font-semibold px-5 py-2.5"
              >
                Browse products
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-4 mb-6">
                {items.map((item) => (
                  <div
                    key={item.product_id}
                    className="border border-line rounded-xl p-3 bg-surface"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <p className="font-body text-sm text-paper">{item.name}</p>
                      <button
                        onClick={() => removeItem(item.product_id)}
                        className="font-mono text-[10px] text-muted hover:text-copper-bright"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setQty(item.product_id, item.qty - 1)}
                          className="w-8 h-8 rounded-lg border border-line text-paper font-mono text-sm"
                          aria-label="Less"
                        >
                          −
                        </button>
                        <span className="font-mono text-sm w-6 text-center">
                          {item.qty}
                        </span>
                        <button
                          onClick={() => setQty(item.product_id, item.qty + 1)}
                          className="w-8 h-8 rounded-lg border border-line text-paper font-mono text-sm"
                          aria-label="More"
                        >
                          +
                        </button>
                      </div>
                      <span className="text-right">
                        {item.original_price && item.original_price > item.price && (
                          <span className="block font-mono text-[11px] text-muted line-through">
                            {formatMVR(item.original_price * item.qty)}
                          </span>
                        )}
                        <span className="font-mono text-sm text-copper-bright">
                          {formatMVR(item.price * item.qty)}
                        </span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {savings > 0 && (
                <div className="flex items-center justify-between mb-1 font-body text-sm">
                  <span className="text-muted">You save</span>
                  <span className="font-mono text-copper-bright">−{formatMVR(savings)}</span>
                </div>
              )}
              <div className="flex items-center justify-between mb-2 font-body text-sm">
                <span className="text-muted">Total</span>
                <span className="font-mono text-paper text-lg font-medium">{formatMVR(subtotal)}</span>
              </div>
              <p className="font-body text-[11px] text-muted mb-6">
                Final prices are confirmed when we receive your order.
              </p>

              {/* WhatsApp order */}
              <div className="border border-line rounded-2xl p-4 mb-4">
                <p className="font-display text-sm text-paper mb-3">
                  Order via WhatsApp
                </p>
                <form
                  action={createOrder}
                  onSubmit={() => clear()}
                  className="space-y-3"
                >
                  <input type="hidden" name="items" value={JSON.stringify(items)} />
                  <input type="hidden" name="form_rendered_at" value={renderedAt} />
                  {/* honeypot — real customers never see or fill this */}
                  <div className="absolute -left-[9999px]" aria-hidden="true">
                    <label htmlFor="website">Leave this field empty</label>
                    <input
                      id="website"
                      name="website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                    />
                  </div>
                  <div>
                    <label className="block font-body text-xs text-muted mb-1">
                      Your name
                    </label>
                    <input
                      name="customer_name"
                      required
                      className="w-full rounded-xl bg-surface border border-line px-3 py-2.5 font-body text-sm text-paper focus:border-copper outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-body text-xs text-muted mb-1">
                      Contact number
                    </label>
                    <input
                      name="customer_phone"
                      required
                      className="w-full rounded-xl bg-surface border border-line px-3 py-2.5 font-body text-sm text-paper focus:border-copper outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-body text-xs text-muted mb-1">
                      Delivery address
                    </label>
                    <textarea
                      name="customer_address"
                      required
                      rows={2}
                      className="w-full rounded-xl bg-surface border border-line px-3 py-2.5 font-body text-sm text-paper focus:border-copper outline-none"
                    />
                  </div>

                  <SubmitButton
                    pendingText="Sending…"
                    className="w-full justify-center rounded-xl bg-copper hover:bg-copper-bright transition-colors text-ink font-body text-sm font-semibold py-3"
                  >
                    Send order to WhatsApp
                  </SubmitButton>
                  <p className="font-body text-xs text-muted">
                    Sends your order straight to us — we&rsquo;ll confirm on
                    WhatsApp.
                  </p>
                </form>
              </div>

              <div className="flex items-center gap-2 mb-4">
                <span className="flex-1 h-px bg-line" />
                <span className="font-body text-[11px] text-muted">or</span>
                <span className="flex-1 h-px bg-line" />
              </div>

              {/* Self-service quotation */}
              {!showQuote ? (
                <button
                  type="button"
                  onClick={() => setShowQuote(true)}
                  className="w-full rounded-xl border border-line hover:border-copper/50 text-paper font-body text-sm py-3 transition-colors"
                >
                  Need a quotation PDF instead?
                </button>
              ) : (
              <div className="border border-line rounded-2xl p-4">
                <p className="font-display text-sm text-paper mb-3">
                  Get a quotation (PDF)
                </p>
                <div className="space-y-3">
                  {/* honeypot */}
                  <div className="absolute -left-[9999px]" aria-hidden="true">
                    <label htmlFor="quote_website">Leave this field empty</label>
                    <input
                      id="quote_website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={quoteHoneypot}
                      onChange={(e) => setQuoteHoneypot(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block font-body text-xs text-muted mb-1">
                      Your name / company name
                    </label>
                    <input
                      value={quoteName}
                      onChange={(e) => setQuoteName(e.target.value)}
                      required
                      className="w-full rounded-xl bg-surface border border-line px-3 py-2.5 font-body text-sm text-paper focus:border-copper outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-body text-xs text-muted mb-1">
                      Contact number
                    </label>
                    <input
                      value={quotePhone}
                      onChange={(e) => setQuotePhone(e.target.value)}
                      required
                      className="w-full rounded-xl bg-surface border border-line px-3 py-2.5 font-body text-sm text-paper focus:border-copper outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-body text-xs text-muted mb-1">
                      TIN <span className="text-muted">(optional, for companies)</span>
                    </label>
                    <input
                      value={quoteTin}
                      onChange={(e) => setQuoteTin(e.target.value)}
                      className="w-full rounded-xl bg-surface border border-line px-3 py-2.5 font-mono text-sm text-paper focus:border-copper outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleGetQuotation}
                    disabled={quoting || !quoteName.trim() || !quotePhone.trim()}
                    className="w-full rounded-xl border border-copper/60 text-copper-bright hover:bg-copper hover:text-ink transition-colors font-body text-sm font-medium py-2.5 disabled:opacity-50"
                  >
                    {quoting ? "Preparing…" : "Get a quotation (PDF)"}
                  </button>

                  {quoteError && (
                    <p className="font-body text-xs text-copper-bright">{quoteError}</p>
                  )}

                  <p className="font-body text-xs text-muted">
                    Downloads a priced PDF you can keep — valid for 7 days.
                  </p>
                </div>
              </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
