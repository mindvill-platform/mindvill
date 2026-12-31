export type Choices = { emailReplies: boolean; emailAnnouncements: boolean; emailEvents: boolean };

const WORDS: [keyof Choices, string, string][] = [
  ["emailReplies", "Replies to me", "When someone comments on your post or replies to you"],
  ["emailAnnouncements", "Announcements", "News from the people who run it, once a day at most"],
  ["emailEvents", "Event reminders", "A day and an hour before events you’re going to"],
];

export function EmailChoices({ value, onChange, disabled }: { value: Choices; onChange: (value: Choices) => void; disabled: boolean }) {
  return (
    <div className="divide-y divide-sand">
      {WORDS.map(([key, title, text]) => (
        <label key={key} className="flex cursor-pointer items-start gap-3 py-3.5">
          <input type="checkbox" disabled={disabled} checked={value[key]} onChange={(e) => onChange({ ...value, [key]: e.target.checked })} className="mt-1 h-5 w-5 shrink-0 accent-forest" />
          <span><span className="block font-semibold">{title}</span><span className="text-sm text-dust">{text}</span></span>
        </label>
      ))}
    </div>
  );
}
