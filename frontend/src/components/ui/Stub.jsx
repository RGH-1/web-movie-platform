const serialFormat = new Intl.NumberFormat(undefined, { minimumIntegerDigits: 6, useGrouping: false });

export default function Stub({ title, tone = 'neutral', date, timeZone, entityId, children, actions, block, responding, headingAs: Heading = 'h3' }) {
    const day = date && new Date(date);
    const hasDate = day && Number.isFinite(day.getTime());
    const dateOptions = { timeZone };
    const serial = entityId && /^[1-9]\d*$/.test(String(entityId)) ? serialFormat.format(BigInt(entityId)) : null;

    return (
        <article className="mp-stub" data-tone={tone} data-torn={responding || undefined}>
            <div className="mp-stub__main">
                <Heading>{title}</Heading>
                {children}
                {actions && <div className="mp-stub__actions">{actions}</div>}
            </div>
            <div className="mp-stub__block">
                {hasDate ? (
                    <time dateTime={day.toISOString()}>
                        <span aria-hidden="true">{new Intl.DateTimeFormat(undefined, { ...dateOptions, month: 'short' }).format(day)}</span>
                        <strong aria-hidden="true">{new Intl.DateTimeFormat(undefined, { ...dateOptions, day: 'numeric' }).format(day)}</strong>
                        <span className="visually-hidden">{new Intl.DateTimeFormat(undefined, { ...dateOptions, dateStyle: 'long' }).format(day)}</span>
                    </time>
                ) : block}
                {serial && <span className="mp-stub__serial" aria-hidden="true">No. {serial}</span>}
            </div>
        </article>
    );
}
