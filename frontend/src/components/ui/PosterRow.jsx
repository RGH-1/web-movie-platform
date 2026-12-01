import { Children, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';

export default function PosterRow({ title, children, seeAllTo, headingAs: Heading = 'h2' }) {
    const id = useId();
    const track = useRef(null);
    const [edges, setEdges] = useState({ previous: false, next: false });

    function updateEdges() {
        const element = track.current;
        if (!element) return;

        const offset = Math.abs(element.scrollLeft);
        const previous = offset > 1;
        const next = offset + element.clientWidth + 1 < element.scrollWidth;
        setEdges((current) => current.previous === previous && current.next === next ? current : { previous, next });
    }

    useEffect(() => {
        updateEdges();
        if (!globalThis.ResizeObserver || !track.current) return;

        const observer = new ResizeObserver(updateEdges);
        observer.observe(track.current);
        return () => observer.disconnect();
    }, [children]);

    function scroll(direction) {
        const node = track.current;
        if (!node) return;

        const rtl = getComputedStyle(node).direction === 'rtl';
        node.scrollBy({ left: direction * (rtl ? -1 : 1) * node.clientWidth });
    }

    return (
        <section className="mp-poster-row" aria-labelledby={`${id}-title`}>
            <div className="mp-poster-row__heading">
                <Heading id={`${id}-title`}>{title}</Heading>
                {seeAllTo && <Link className="mp-poster-row__more" to={seeAllTo} aria-label={`See all ${title.toLowerCase()}`}>See all</Link>}
                {(edges.previous || edges.next) && (
                    <div className="mp-poster-row__controls">
                        <button type="button" className="mp-poster-row__arrow" aria-label="Previous posters"
                            aria-controls={id} title="Previous posters" onClick={() => scroll(-1)} disabled={!edges.previous}>
                            <LuChevronLeft aria-hidden="true" />
                        </button>
                        <button type="button" className="mp-poster-row__arrow" aria-label="Next posters"
                            aria-controls={id} title="Next posters" onClick={() => scroll(1)} disabled={!edges.next}>
                            <LuChevronRight aria-hidden="true" />
                        </button>
                    </div>
                )}
            </div>
            <ul className="mp-poster-row__track" role="list" aria-labelledby={`${id}-title`} id={id} ref={track}
                onScroll={updateEdges} tabIndex={edges.previous || edges.next ? 0 : undefined}>
                {Children.map(children, (child) => child && <li>{child}</li>)}
            </ul>
        </section>
    );
}
