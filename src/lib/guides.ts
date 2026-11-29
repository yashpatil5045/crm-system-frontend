export interface GuideStep {
  text: string;
  code?: string;
}

export interface GuideDefinition {
  key: string;
  title: string;
  mode: "Connector" | "Webhook";
  intro: string;
  showWebhookUrl?: boolean;
  showSecret?: boolean;
  secretLabel?: string;
  steps: GuideStep[];
  notes?: string[];
}

const WEBFORM_SNIPPET = `<form id="lead-form">
  <input name="name" placeholder="Name" required>
  <input name="phone" placeholder="Phone" required>
  <input name="email" placeholder="Email">
  <input name="_hp" style="display:none" tabindex="-1" autocomplete="off">
  <button>Submit</button>
</form>
<script>
document.getElementById('lead-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  body._url = location.href;
  await fetch('WEBHOOK_URL', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  e.target.reset();
});
</script>`;

export const GUIDES: Record<string, GuideDefinition> = {
  facebook: {
    key: "facebook",
    title: "Facebook Lead Ads (Connector)",
    mode: "Connector",
    intro:
      "Connect your Facebook account and subscribe your Pages so Instant Form submissions arrive automatically in Lead Hub.",
    steps: [
      {
        text: "Click Connect Facebook and sign in with a Facebook user who has Admin or Advertiser access on the Page.",
      },
      {
        text: "Accept the permissions (pages, lead retrieval, ads management).",
      },
      {
        text: "Back here, in the Pages table click Connect on the Page. Lead Hub subscribes the Page to lead notifications and imports its Instant Forms.",
      },
      {
        text: "Open Meta's Lead Ads Testing Tool (developers.facebook.com/tools/lead-ads-testing), pick the Page and form, and submit a test lead.",
      },
      {
        text: 'Check Leads: the test lead appears with source "Facebook".',
      },
    ],
    notes: [
      "The platform owner must have completed Meta App Review for lead access.",
      "Reconnect when the token expires or the password changes.",
    ],
  },
  google_ads_connector: {
    key: "google_ads_connector",
    title: "Google Ads (Connector)",
    mode: "Connector",
    intro:
      "Connect your Google account to sync Google Ads lead form submissions automatically every 10 minutes.",
    steps: [
      {
        text: "Click Connect Google Ads and sign in with a Google account that can access your Ads account.",
      },
      {
        text: "In the accounts table, switch on Enable sync for the account that runs lead form ads.",
      },
      {
        text: "Click Sync now. New lead form submissions are then fetched every 10 minutes.",
      },
    ],
    notes: [
      "Alternative (webhook): add a source of type Google Ads (webhook), copy the Webhook URL and Key, then in Google Ads open your lead form asset, find Lead delivery option, choose Webhook integration, paste the URL and Key, and use Send test data (menu labels can differ slightly).",
    ],
  },
  google_ads: {
    key: "google_ads",
    title: "Google Ads (Webhook)",
    mode: "Webhook",
    intro:
      "Send lead form submissions directly from Google Ads using the Webhook integration delivery option.",
    showWebhookUrl: true,
    showSecret: true,
    secretLabel: "Key (google_key)",
    steps: [
      {
        text: "Copy the Webhook URL and Key above.",
      },
      {
        text: "In Google Ads, open your lead form asset and go to Lead delivery option → Webhook integration.",
      },
      {
        text: "Paste the Webhook URL and Key, then click Send test data (menu labels can differ slightly).",
      },
      {
        text: 'Check Leads: the test submission appears with source "Google Ads".',
      },
    ],
    notes: [
      "You can also use the Google Ads Connector in the Connectors section above to poll leads automatically every 10 minutes.",
    ],
  },
  indiamart: {
    key: "indiamart",
    title: "IndiaMART (Webhook)",
    mode: "Webhook",
    intro:
      "Configure IndiaMART Push API to forward seller enquiries and buy leads to Lead Hub in real time.",
    showWebhookUrl: true,
    steps: [
      {
        text: "Add a source of type IndiaMART. Copy the Webhook URL.",
      },
      {
        text: "Sign in at seller.indiamart.com → Lead Manager.",
      },
      {
        text: "Open the three-dot menu (⋮) → Import/Export Leads → Push API.",
      },
      {
        text: 'Choose CRM platform Other, enter the name "Lead Hub" and paste the Webhook URL.',
      },
      {
        text: "Save, then enter the OTP sent to your primary mobile number to activate.",
      },
      {
        text: "Use IndiaMART's test pop-up to send a test lead, then check Leads and IndiaMART's API hit logs.",
      },
    ],
    notes: [
      "Paid IndiaMART seller account needed; the URL must be HTTPS.",
      "IndiaMART switches the Push API off if the URL keeps failing for 48 hours.",
    ],
  },
  interakt: {
    key: "interakt",
    title: "Interakt (WhatsApp Webhook)",
    mode: "Webhook",
    intro:
      "Capture incoming WhatsApp customer conversations from Interakt directly into Lead Hub.",
    showWebhookUrl: true,
    showSecret: true,
    secretLabel: "Secret Key",
    steps: [
      {
        text: "Add a source of type Interakt. Copy the Webhook URL and the Secret Key.",
      },
      {
        text: "Sign in to Interakt (app.interakt.ai) → Settings → Developer Settings.",
      },
      {
        text: "Under Configure Webhook click Edit.",
      },
      {
        text: "Paste the Webhook URL and Secret Key, choose the webhook types (include incoming customer messages), and save.",
      },
      {
        text: 'Send a WhatsApp message to your Interakt number. A lead appears in Leads with source "Interakt".',
      },
    ],
    notes: [
      "Webhooks need Interakt's Growth/Advanced plan (incoming messages need a higher plan).",
      "Interakt does not retry failed webhooks, and 5 failures in 10 minutes switches the webhook off.",
      "Leads from Facebook click-to-WhatsApp ads arrive as the customer's first message, so the Interakt webhook captures them; the Facebook connector is only needed for Instant Form leads.",
    ],
  },
  webform: {
    key: "webform",
    title: "Website / landing page form (Webhook)",
    mode: "Webhook",
    intro:
      "Post submissions from any website, landing page, or form builder straight to your Lead Hub webhook URL.",
    showWebhookUrl: true,
    steps: [
      {
        text: "Add a source of type Web form, copy the Webhook URL.",
      },
      {
        text: "Add this to your page (replace the URL if needed):",
        code: WEBFORM_SNIPPET,
      },
      {
        text: "Any extra field you add becomes a custom field on the lead. utm_* fields are kept as campaign data. WordPress/Elementor/Webflow users can paste the same URL into their form builder's webhook setting.",
      },
    ],
  },
};

export function getGuide(key: string): GuideDefinition {
  return GUIDES[key] || GUIDES.webform;
}
