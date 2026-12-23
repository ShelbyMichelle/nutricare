import Image from "next/image";

/**
 * The payment services' own logos, as supplied by the owner (21 Dec 2026).
 * Only resized and cleaned (no change to the artwork): public/images/pay/.
 */
const LOGO = "block h-14 w-auto shrink-0 rounded-xl shadow-e1 ring-1 ring-black/5";

export function AirtelMark() {
  return <Image src="/images/pay/airtel-money.webp" alt="Airtel Money" width={1014} height={788} className={LOGO} />;
}

export function TnmMark() {
  return <Image src="/images/pay/tnm-mpamba.webp" alt="TNM Mpamba" width={450} height={450} className={`${LOGO} bg-white`} />;
}

export function BankMark() {
  return <Image src="/images/pay/national-bank.webp" alt="National Bank of Malawi" width={450} height={450} className={LOGO} />;
}
