import Link from "next/link";
import { HELP_EMAIL, HELP_WHATSAPP_SPACED, HELP_WHATSAPP_URL } from "@/oc/lib/contact";
import { PRIVACY_UPDATED } from "./version";

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 font-serif text-xl font-semibold text-ink first:mt-0">{children}</h2>;
}

/**
 * OfficialCare privacy policy, written to the Malawi Data Protection Act, 2024
 * (Act No. 3 of 2024), describing what this edition of the app actually keeps.
 * Needs review by a Malawian lawyer before launch.
 */
export function PrivacyContent() {
  const mail = <a href={`mailto:${HELP_EMAIL}`} className="font-semibold text-brand-800 underline">{HELP_EMAIL}</a>;
  return (
    <article className="max-w-3xl text-[15px] leading-relaxed text-ink-2 [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
      <p className="!mt-0 text-sm">Last updated {PRIVACY_UPDATED}. This policy follows the Malawi Data Protection Act, 2024.</p>

      <div className="mt-5 rounded-xl border border-brand-200 bg-brand-50 p-5 text-brand-950">
        <p className="!mt-0 font-semibold">In short</p>
        <ul>
          <li><b>We never store patient information.</b> What you type into an assessment or tool stays on your screen, is worked out on your device, and is cleared when you press Reset, leave the page, sign out or stay inactive for 60 minutes.</li>
          <li>We keep only what your account needs: your name, email, account type, password (scrambled), your profile (phone, district, clinic, professional title) and the meal plan templates you choose to save.</li>
          <li>We count how often each tool is used, with no names or details, to show our impact.</li>
          <li>We never sell your information or use it for advertising.</li>
          <li>You can download your account data at any time and ask for your account to be deleted, from Settings.</li>
        </ul>
      </div>

      <H>1. Who we are</H>
      <p>OfficialCare is a clinical nutrition app founded and run by Apatsa Kabondo in Malawi. For your account information, OfficialCare is the <b>data controller</b>. Contact us at {mail} or on WhatsApp <a href={HELP_WHATSAPP_URL} className="font-semibold text-brand-800 underline" target="_blank" rel="noopener noreferrer">{HELP_WHATSAPP_SPACED}</a>.</p>

      <H>2. Patient information</H>
      <p>OfficialCare is built so that no patient information is stored. There are no patient profiles, no assessment history and no saved results. Measurements, diagnoses and results you enter are calculated in your browser and are not sent to our servers, kept in your browser storage, or used in analytics or logs.</p>
      <p>Saved meal plans are templates (for example &quot;2,000 kcal diabetes plan&quot;). They are not linked to a patient. Do not type patient names or other identifying details into a plan&apos;s title or notes.</p>
      <p>If you print or copy a summary, you are responsible for keeping it in your facility&apos;s own records, under your facility&apos;s rules.</p>

      <H>3. What we collect and why</H>
      <ul>
        <li><b>Account details</b> (name, email, password, account type, and your Google account ID if you sign in with Google): to create your account and let you sign in. Legal basis: our agreement with you (contract).</li>
        <li><b>Profile details</b> (phone, district, clinic, professional title, licence number, supervisor): to set up your workspace and clinic. Legal basis: contract.</li>
        <li><b>Two-step sign-in</b> (if you turn it on): the secret for your authenticator app and trusted devices, to protect your account. Legal basis: our legitimate interest in security.</li>
        <li><b>Clinic details</b> (clinic name and team memberships): so clinic administrators can manage their team and review meal plans. Legal basis: contract.</li>
        <li><b>Meal plan templates</b> you save, and the review notes on them. Legal basis: contract.</li>
        <li><b>Security records</b> (an activity log of account and admin actions, without any clinical values): to keep accounts safe and investigate misuse. Legal basis: our legitimate interest in security.</li>
        <li><b>Anonymous usage counts</b> (for example &quot;one adult assessment result was shown this month&quot;): for our public impact page. These counts hold no name, account, device, place or value, so they are not personal data.</li>
        <li><b>Support gifts</b>: if you give by mobile money or bank transfer, that payment is handled by your mobile money service or bank, not by OfficialCare. We never ask for or store card or wallet PINs.</li>
      </ul>
      <p>We do not collect health information about you. You must be 18 or older to create an account.</p>

      <H>4. How long we keep it</H>
      <ul>
        <li>Account, profile, clinic and meal plan details: while your account is open. When you ask for your account to be deleted, an administrator deletes it within 30 days.</li>
        <li>Security records: kept for up to 2 years, then deleted.</li>
        <li>Anonymous usage counts: kept, because they identify no one.</li>
      </ul>

      <H>5. Who can see it</H>
      <p>Only OfficialCare&apos;s administrators, for support and security, and the administrators of a clinic you join (they see your name, email, role and the meal plans you submit for review). We use service providers to run the app: hosting, the database and email delivery. They may only use your information to provide that service to us, under written data protection terms.</p>
      <p>Some of these providers may store information outside Malawi. Under sections 38 and 39 of the Act, we only use providers that protect personal data to an adequate standard through written contractual safeguards, and we keep a record of this.</p>

      <H>6. How we protect it</H>
      <p>Connections are encrypted (HTTPS). Passwords are stored only in scrambled (hashed) form. You can turn on two-step sign-in. Access is checked on our server for every action, only the server can reach the database, and it is backed up. On your device, tools are cleared after 60 minutes without activity.</p>

      <H>7. If something goes wrong</H>
      <p>If there is a breach of personal data, we will tell the Malawi Communications Regulatory Authority (MACRA), as the Data Protection Authority, within 72 hours of finding out. We will also tell you within 72 hours if the breach puts you at high risk (sections 36 and 37).</p>

      <H>8. Your rights</H>
      <p>Under the Act you can:</p>
      <ul>
        <li>be told how your information is used (this policy, section 15);</li>
        <li>get a copy of your information (section 19): use <b>Download my account data</b> in Settings, or email us. We reply within 30 days;</li>
        <li>take your information to another service in a machine-readable form (section 20);</li>
        <li>correct wrong or incomplete information (section 21): edit your profile in Settings, or email us. We do this within 14 days;</li>
        <li>have your information deleted (section 22): use <b>Request account deletion</b> in Settings;</li>
        <li>restrict or object to some processing (sections 23 and 24);</li>
        <li>not be subject to decisions made only by automated processing that significantly affect you (section 25). OfficialCare&apos;s results are decision support: a qualified professional always decides.</li>
      </ul>
      <p>To use any right, email {mail}. We may ask you to confirm who you are.</p>

      <H>9. Complaints</H>
      <p>Please contact us first and we will try to put things right. You can also complain in writing to the Data Protection Authority (the Malawi Communications Regulatory Authority, MACRA), usually within 90 days (section 44).</p>

      <H>10. Changes</H>
      <p>If we change this policy, we will update the date above and tell you in the app. If a change affects what you agreed to, we will ask you to agree again.</p>

      <p className="mt-8 text-sm"><Link href="/about-officialcare" className="font-semibold text-brand-800 underline">About OfficialCare and its founder</Link></p>
    </article>
  );
}
