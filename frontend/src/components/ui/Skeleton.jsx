const layouts = {
    poster: ['poster', 'line-title', 'line-short', 'line'],
    row: ['line-title', 'line', 'line-short'],
    'title-hero': ['poster', 'line-title', 'line-short', 'line'],
    review: ['circle', 'line-title', 'line', 'line-short'],
    'table-row': ['line', 'line-short', 'line-short'],
};

export default function Skeleton({ variant = 'row', label = 'Loading…', count = 1 }) {
    const pieces = layouts[variant];

    return (
        <div className={`mp-skeleton mp-skeleton--${variant}`} role="status">
            <span className="visually-hidden">{label}</span>
            {Array.from({ length: count }, (_, index) => (
                <div className="mp-skeleton__item" aria-hidden="true" key={index}>
                    {pieces.map((piece, position) => (
                        <div className={`mp-skeleton__shape mp-skeleton__shape--${piece}`} key={position} />
                    ))}
                </div>
            ))}
        </div>
    );
}
