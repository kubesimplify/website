export default function BookCard({ book, compact = false }) {
  return (
    <article className="rounded-2xl border flex flex-col h-full overflow-hidden" style={{ background: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}>
      <div className={`relative flex items-center justify-center p-4 ${compact ? 'h-32 sm:h-40' : 'h-48 sm:h-52'}`} style={{ background: 'var(--bg-elevated)' }}>
        <img src={book.image} alt={`Cover of ${book.title}`} width={book.imageWidth} height={book.imageHeight} loading="lazy" decoding="async" className="block w-auto h-full max-w-full object-contain rounded" />
        {book.badge && (
          <span className="absolute top-3 left-3 rounded-full px-2.5 py-1 text-xs font-bold" style={{ color: '#03121a', background: 'var(--accent-secondary)' }}>{book.badge}</span>
        )}
        <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full font-bold text-xs" style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)' }}>Free</span>
      </div>
      <div className={`flex flex-col flex-1 gap-3 ${compact ? 'p-4' : 'p-5'}`}>
        <div>
          <h3 className="font-bold text-lg leading-tight" style={{ color: 'var(--text-primary)' }}>{book.title}</h3>
          <p className="text-sm mt-1 font-medium" style={{ color: 'var(--text-secondary)' }}>{book.subtitle}</p>
          <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>by {book.authors}</p>
        </div>
        <p className="text-sm leading-relaxed flex-1" style={{ color: 'var(--text-secondary)' }}>{book.desc}</p>
        <p className="text-xs font-semibold leading-relaxed" style={{ color: 'var(--text-primary)' }}>{book.details}</p>
        {!compact && (
          <div className="flex flex-wrap gap-1.5">
            {book.tags.map(tag => (
              <span key={tag} className="text-[11px] font-medium px-2 py-1 rounded-md" style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>{tag}</span>
            ))}
          </div>
        )}
        <a href={book.url} target="_blank" rel="noopener noreferrer" aria-label={`Download ${book.title} on Gumroad (opens in a new tab)`}
          className="rounded-lg font-semibold text-sm text-center px-3 py-2.5 border transition-colors hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          style={{ color: 'var(--accent)', borderColor: 'var(--border-medium)' }}>
          Get free e-book ↗
        </a>
        {!compact && book.labs && (
          <a href={book.labs.url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-center hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" style={{ color: 'var(--text-secondary)' }}>
            {book.labs.label} ↗
          </a>
        )}
      </div>
    </article>
  );
}
