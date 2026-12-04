import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import Icon from './icons.jsx';
import { ONB_STATUS, OFF_STATUS } from '../lib/constants.js';
import { initials } from '../lib/dates.js';

export const cx = (...args) => args.filter(Boolean).join(' ');

const AVATAR_HUES = [204, 172, 262, 24, 330, 92, 12, 285];

export function Avatar({ name = '', size = 'md', className = '' }) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 997;
  const hue = AVATAR_HUES[h % AVATAR_HUES.length];
  return (
    <span
      className={cx('avatar', `avatar--${size}`, className)}
      style={{ background: `hsl(${hue} 62% 94%)`, color: `hsl(${hue} 46% 30%)` }}
      aria-hidden="true"
    >
      {initials(name) || '?'}
    </span>
  );
}

export function Badge({ tone = 'neutral', icon, children, className }) {
  return (
    <span className={cx('badge', `badge--${tone}`, className)}>
      {icon ? <Icon name={icon} size={12} strokeWidth={2.2} /> : null}
      {children}
    </span>
  );
}

export function StatusBadge({ type = 'onboarding', status, short = false }) {
  const meta = (type === 'onboarding' ? ONB_STATUS : OFF_STATUS)[status];
  if (!meta) return null;
  return (
    <span className={cx('status', `status--${meta.tone}`)}>
      <Icon name={meta.icon} size={12} strokeWidth={2.2} />
      {short ? meta.short : meta.label}
    </span>
  );
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  iconRight,
  className = '',
  children,
  type = 'button',
  ...rest
}) {
  return (
    <button type={type} className={cx('btn', `btn--${variant}`, `btn--${size}`, !children && icon ? 'btn--icon' : '', className)} {...rest}>
      {icon ? <Icon name={icon} size={size === 'sm' ? 15 : 17} /> : null}
      {children ? <span>{children}</span> : null}
      {iconRight ? <Icon name={iconRight} size={size === 'sm' ? 15 : 17} /> : null}
    </button>
  );
}

export function IconButton({ label, icon, size = 'md', variant = 'ghost', className = '', ...rest }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx('btn', `btn--${variant}`, `btn--icon`, `btn--${size}`, className)}
      {...rest}
    >
      <Icon name={icon} size={19} />
    </button>
  );
}

export function Card({ as: Tag = 'div', className = '', children, ...rest }) {
  return (
    <Tag className={cx('card', className)} {...rest}>
      {children}
    </Tag>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions, id }) {
  return (
    <header className="page-head">
      <div className="page-head__text">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1 id={id} tabIndex={-1}>
          {title}
        </h1>
        {subtitle ? <p className="page-head__sub">{subtitle}</p> : null}
      </div>
      {actions ? <div className="page-head__actions">{actions}</div> : null}
    </header>
  );
}

export function SectionHeader({ title, sub, action, id }) {
  return (
    <div className="section-head">
      <div>
        <h2 id={id}>{title}</h2>
        {sub ? <p>{sub}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Modal({ open, onClose, title, description, size = 'md', footer, children }) {
  const ref = useRef(null);
  const titleId = useId();
  const descId = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    document.body.classList.add('modal-open');
    const node = ref.current;
    const focusables = () =>
      node
        ? [...node.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter(
            (el) => el.offsetParent !== null
          )
        : [];
    const timer = window.setTimeout(() => {
      const preferred = node?.querySelector('[data-autofocus]');
      (preferred || focusables()[0] || node)?.focus();
    }, 40);
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current?.();
      }
      if (e.key === 'Tab') {
        const list = focusables();
        if (!list.length) return;
        const first = list[0];
        const last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-open');
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      className="modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={cx('modal', `modal--${size}`)}
      >
        <div className="modal__head">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description ? <p id={descId}>{description}</p> : null}
          </div>
          <IconButton label="Close dialog" icon="x" onClick={onClose} />
        </div>
        <div className="modal__body">{children}</div>
        {footer ? <div className="modal__foot">{footer}</div> : null}
      </div>
    </div>,
    document.body
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  onConfirm,
  onClose,
  children,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button variant={tone} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {description ? <p className="modal-copy">{description}</p> : null}
      {children}
    </Modal>
  );
}

export function Field({ label, htmlFor, hint, error, required, children, className }) {
  return (
    <div className={cx('field', className)}>
      {label ? (
        <label className="field__label" htmlFor={htmlFor}>
          {label}
          {required ? <span className="field__req" aria-hidden="true"> *</span> : null}
        </label>
      ) : null}
      {children}
      {hint && !error ? (
        <p className="field__hint" id={htmlFor ? `${htmlFor}-hint` : undefined}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p className="field__error" role="alert">
          <Icon name="alert" size={14} />
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Checkbox({ id, label, checked, onChange, hint, disabled }) {
  return (
    <div className={cx('check-row', disabled && 'is-disabled')}>
      <input type="checkbox" id={id} className="check-input" checked={checked} onChange={onChange} disabled={disabled} />
      <label htmlFor={id} className="check-box" aria-hidden="true">
        <Icon name="check" size={13} strokeWidth={3} />
      </label>
      <label htmlFor={id} className="check-label">
        {label}
        {hint ? <span className="check-hint">{hint}</span> : null}
      </label>
    </div>
  );
}

export function Switch({ id, label, description, checked, onChange }) {
  return (
    <div className="switch-row">
      <div className="switch-row__text">
        <label htmlFor={id} className="switch-row__label">
          {label}
        </label>
        {description ? <p>{description}</p> : null}
      </div>
      <button
        type="button"
        id={id}
        role="switch"
        aria-checked={checked}
        className={cx('switch', checked && 'is-on')}
        onClick={() => onChange(!checked)}
      >
        <span className="switch__thumb" />
        <span className="sr-only">{checked ? 'Enabled' : 'Disabled'}</span>
      </button>
    </div>
  );
}

export function Tabs({ label, items, value, onChange, className }) {
  const refs = useRef([]);
  const onKeyDown = (e, index) => {
    let next = index;
    if (e.key === 'ArrowRight') next = (index + 1) % items.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + items.length) % items.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = items.length - 1;
    else return;
    e.preventDefault();
    onChange(items[next].id);
    refs.current[next]?.focus();
  };
  return (
    <div className={cx('tabs', className)} role="tablist" aria-label={label}>
      {items.map((item, i) => (
        <button
          key={item.id}
          ref={(el) => (refs.current[i] = el)}
          role="tab"
          type="button"
          aria-selected={value === item.id}
          tabIndex={value === item.id ? 0 : -1}
          className={cx('tab', value === item.id && 'is-active')}
          onClick={() => onChange(item.id)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          {item.label}
          {item.count !== undefined ? <span className="tab__count">{item.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Progress({ value = 0, max = 100, tone = 'accent', label, className }) {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className={cx('progress-wrap', className)}>
      <div
        className={cx('progress', `progress--${tone}`)}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-label={label}
      >
        <span className="progress__bar" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Stepper({ steps, current, failed = false, label = 'Workflow progress' }) {
  return (
    <ol className="stepper" aria-label={label}>
      {steps.map((step, i) => {
        const state = i < current ? 'done' : i === current ? (failed ? 'failed' : 'current') : 'pending';
        return (
          <li key={step} className={cx('step', `step--${state}`)} aria-current={state === 'current' || state === 'failed' ? 'step' : undefined}>
            <span className="step__marker" aria-hidden="true">
              {state === 'done' ? <Icon name="check" size={13} strokeWidth={2.6} /> : null}
              {state === 'failed' ? <Icon name="x" size={13} strokeWidth={2.6} /> : null}
              {state === 'current' ? <span className="step__dot" /> : null}
              {state === 'pending' ? <span className="step__num">{i + 1}</span> : null}
            </span>
            <span className="step__label">
              {step}
              <span className="sr-only">{state === 'done' ? ' (completed)' : state === 'current' ? ' (current step)' : state === 'failed' ? ' (failed)' : ' (pending)'}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function EmptyState({ icon = 'info', title, body, action }) {
  return (
    <div className="empty">
      <span className="empty__icon" aria-hidden="true">
        <Icon name={icon} size={22} />
      </span>
      <h3>{title}</h3>
      {body ? <p>{body}</p> : null}
      {action ? <div className="empty__action">{action}</div> : null}
    </div>
  );
}

export function Callout({ tone = 'info', icon = 'info', title, children, action, className }) {
  return (
    <div className={cx('callout', `callout--${tone}`, className)}>
      <span className="callout__icon" aria-hidden="true">
        <Icon name={icon} size={18} />
      </span>
      <div className="callout__body">
        {title ? <h3>{title}</h3> : null}
        {children ? <div className="callout__text">{children}</div> : null}
      </div>
      {action ? <div className="callout__action">{action}</div> : null}
    </div>
  );
}

export function MetaList({ items, className }) {
  return (
    <dl className={cx('meta-list', className)}>
      {items.filter(Boolean).map((item) => (
        <div className="meta-list__row" key={item.label}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function PriorityBadge({ priority }) {
  const map = {
    urgent: { tone: 'danger', icon: 'alert', label: 'Urgent' },
    action: { tone: 'warn', icon: 'clock', label: 'Action' },
    info: { tone: 'info', icon: 'info', label: 'Info' },
  };
  const m = map[priority] || map.info;
  return <Badge tone={m.tone} icon={m.icon}>{m.label}</Badge>;
}

export function RoleChip({ role, label }) {
  return (
    <span className={cx('role-chip', `role-chip--${role}`)}>
      <span className="role-chip__dot" aria-hidden="true" />
      {label}
    </span>
  );
}
