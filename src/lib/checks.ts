export const REVIEW_CHECKS = [
  {
    key: "recording_playback",
    label: "Recording playback",
    groupName: "reviewer",
    help: "Play the supplied recording from start to finish. Manual check — automatic verification is not available.",
  },
  {
    key: "reproducible_clicks",
    label: "Reproducible clicks",
    groupName: "reviewer",
    help: "Repeat the click path in the sandbox and reach the same result. Manual check.",
  },
  {
    key: "sandbox_access",
    label: "Sandbox access",
    groupName: "reviewer",
    help: "Open the sandbox by the stated method. A link on its own is not verified access. Manual check.",
  },
  {
    key: "restricted_content",
    label: "Restricted content",
    groupName: "reviewer",
    help: "Confirm the agent will not show the listed screens, actions, data, or topics. Manual check.",
  },
  {
    key: "installation",
    label: "Installation",
    groupName: "release",
    help: "Confirm the install method, pages, and staging URL before release. Manual check.",
  },
  {
    key: "demo",
    label: "Demo",
    groupName: "release",
    help: "Confirm the walkthrough plays for a visitor on staging before release. Manual check.",
  },
  {
    key: "booking",
    label: "Booking",
    groupName: "release",
    help: "Open the calendar link as a visitor and confirm it can take a booking. Manual check.",
  },
  {
    key: "lead_delivery",
    label: "Lead delivery",
    groupName: "release",
    help: "Confirm a test lead reaches the destination or the alert channel. Manual check.",
  },
] as const;

export type ReviewCheckKey = (typeof REVIEW_CHECKS)[number]["key"];
