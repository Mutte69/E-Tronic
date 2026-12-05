import Image from "next/image";
import CopyableCode from "@/components/CopyableCode";
import { WhatsAppIcon } from "@/components/ProductDetailOverlay";
import type { Settings } from "@/lib/types";

export default function Footer({ settings }: { settings: Settings | null }) {
  const name = settings?.business_name ?? "E Tronic";
  const wa = settings?.whatsapp?.replace(/[^0-9]/g, "");
  const banks = [
    { label: "BML", holder: settings?.bml_account_name, number: settings?.bml_account_number },
    { label: "MIB", holder: settings?.mib_account_name, number: settings?.mib_account_number },
  ].filter((b) => b.number);

  return (
    <footer id="contact" className="mt-16 bg-surface border-t border-line scroll-mt-4">
      <div className="mx-auto max-w-6xl px-4 sm:px-8 pt-12 pb-10 grid gap-10 md:grid-cols-[1.1fr_1fr]">
        <div>
          <div className="relative w-32 h-9 mb-5">
            <Image src="/etronic-logo-black.png" alt={name} fill sizes="128px" className="object-contain object-left" />
          </div>

          <ul className="space-y-3 font-body text-sm">
            {settings?.address && (
              <li className="flex gap-3">
                <Icon d="M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21Z M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
                <span className="text-paper">{settings.address}</span>
              </li>
            )}
            {settings?.phone && (
              <li className="flex gap-3">
                <Icon d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
                <a href={`tel:${settings.phone.replace(/\s/g, "")}`} className="text-paper hover:text-copper-bright transition-colors">
                  {settings.phone}
                </a>
              </li>
            )}
          </ul>

          {wa && (
            <a
              href={`https://wa.me/${wa}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-paper text-ink font-body text-sm font-semibold px-5 py-3 hover:bg-copper transition-colors"
            >
              <WhatsAppIcon /> Chat on WhatsApp
            </a>
          )}
        </div>

        {banks.length > 0 && (
          <div>
            <p className="font-body text-sm font-semibold text-paper mb-3">Pay by bank transfer</p>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2">
              {banks.map((b) => (
                <div key={b.label} className="rounded-2xl bg-ink border border-line px-4 py-3.5">
                  <p className="font-body text-xs font-semibold text-muted mb-1">{b.label}</p>
                  {b.holder && <p className="font-body text-sm text-paper truncate">{b.holder}</p>}
                  <CopyableCode value={b.number!} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-line">
        <div className="mx-auto max-w-6xl px-4 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 font-body text-xs text-muted">
          <span>
            &copy; {new Date().getFullYear()} {name}
          </span>
          <a
            href="https://samugacreative.com"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-3 rounded-2xl border border-line bg-ink pl-2 pr-4 py-2 hover:border-paper/30 transition-colors"
          >
            <span className="relative w-9 h-9 shrink-0">
              <Image src="/samuga-creative-logo.png" alt="" fill sizes="36px" className="object-contain" />
            </span>
            <span className="flex flex-col leading-tight text-left">
              <span className="text-[11px] text-muted">Powered by</span>
              <span className="text-sm font-semibold text-paper">Samuga Creative Pvt Ltd</span>
              <span className="text-[11px] text-copper-bright">samugacreative.com</span>
            </span>
          </a>
        </div>
      </div>
    </footer>
  );
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 mt-0.5 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
