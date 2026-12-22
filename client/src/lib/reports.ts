export type ReportReason = "copyright" | "scam" | "prohibited" | "exam_leak" | "not_as_described" | "other";

export const REPORT_REASONS: { value: ReportReason; label: string; hint: string }[] = [
  { value: "copyright", label: "It uses my work, or someone else's, without permission", hint: "Say what the original is, and where it's published, if you can." },
  { value: "exam_leak", label: "Leaked exam questions or answers", hint: "For example, WAEC, NECO or JAMB questions claimed for an exam that hasn't happened yet." },
  { value: "scam", label: "A scam, or false promises", hint: "For example, guaranteed income, \"doubling\" money, or fraud tutorials." },
  { value: "prohibited", label: "Something else that isn't allowed", hint: "Fake documents, adult content, hate, personal data lists… See the prohibited products policy." },
  { value: "not_as_described", label: "I bought it and it's not what it says", hint: "If you bought it, reply to your receipt email too, so the creator can fix it or refund you." },
  { value: "other", label: "Something else", hint: "" },
];

export const reasonLabel = (r: ReportReason) => REPORT_REASONS.find((x) => x.value === r)?.label ?? r;
