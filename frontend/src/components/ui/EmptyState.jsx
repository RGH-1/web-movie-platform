export default function EmptyState({ heading, description, action, headingAs: Heading = 'h3' }) {
    return (
        <div className="mp-empty">
            <Heading className="mp-empty__title">{heading}</Heading>
            {description && <p>{description}</p>}
            {action && <div className="mp-empty__action">{action}</div>}
        </div>
    );
}
