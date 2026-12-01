import { useRef } from 'react';

export default function SegmentedTabs({ tabs, active, id, onChange, label }) {
    const list = useRef(null);

    function handleKey(event, index) {
        const length = tabs.length;
        const target = {
            ArrowLeft: (index - 1 + length) % length,
            ArrowRight: (index + 1) % length,
            Home: 0,
            End: length - 1,
        }[event.key];
        if (target === undefined) return;

        event.preventDefault();
        list.current.children[target]?.focus();
    }

    return (
        <div className="mp-segmented-tabs" role="tablist" aria-label={label} ref={list}>
            {tabs.map(({ value, label: name }, index) => (
                <button
                    key={value}
                    id={`${id}-${value}`}
                    type="button"
                    role="tab"
                    aria-selected={active === value}
                    aria-controls={`${id}-panel`}
                    tabIndex={active === value ? 0 : -1}
                    onClick={() => onChange(value)}
                    onKeyDown={(event) => handleKey(event, index)}
                >
                    {name}
                </button>
            ))}
        </div>
    );
}
