import { LuCircleAlert, LuCircleCheck, LuInfo, LuTriangleAlert } from 'react-icons/lu';

const icons = {
    info: LuInfo,
    success: LuCircleCheck,
    warning: LuTriangleAlert,
    danger: LuCircleAlert,
    completion: LuCircleAlert,
};

export default function InlineNotice({
    as: Element = 'div',
    tone = 'info',
    role = tone === 'danger' ? 'alert' : 'status',
    action,
    children,
    className = '',
    ...attributes
}) {
    const Icon = icons[tone];

    return (
        <Element
            {...attributes}
            className={`mp-notice ${className}`.trim()}
            data-tone={tone}
            role={role}
        >
            <Icon className="mp-notice__icon" aria-hidden="true" />
            <div className="mp-notice__body">
                {children}
                {action && <div className="mp-notice__action">{action}</div>}
            </div>
        </Element>
    );
}
