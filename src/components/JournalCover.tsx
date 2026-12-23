import type { JournalEntry } from '../data/journal';
const scenes = { amber: 5, violet: 4, blue: 2 };
export default function JournalCover({ entry, large = false }: { entry: JournalEntry; large?: boolean }) {
  return (
    <div className={'journal-cover manuscript' + (large ? ' is-large' : '')} aria-hidden="true">
      <div
        className="paper-sky"
        style={
          {
            '--night': 'url(/flight/dark' + scenes[entry.accent] + '.webp)',
            '--day': 'url(/flight/light' + scenes[entry.accent] + '.webp)',
          } as React.CSSProperties
        }
      />
      <span className="journal-cover-entry">ENTRY {entry.number}</span>
      <span className="hand">{entry.title}</span>
    </div>
  );
}
