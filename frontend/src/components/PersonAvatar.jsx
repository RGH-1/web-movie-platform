export default function PersonAvatar({ person }) {
    const initials = (person.name ?? '').trim().split(/\s+/).slice(0, 2)
        .map((name) => Array.from(name)[0]?.toLocaleUpperCase()).join('');
    const tone = Number(String(person.id ?? '0').slice(-1)) % 5;
    return <span className="mp-review-item__avatar" data-roll={tone} aria-hidden="true">{initials || '?'}</span>;
}
