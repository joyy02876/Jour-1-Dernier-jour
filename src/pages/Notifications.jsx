import React, { useState } from 'react';
import { useStore } from '../store/StoreContext.jsx';
import { navigate } from '../lib/router.js';
import { roleById } from '../lib/constants.js';
import { fmtDateTime, timeAgo } from '../lib/dates.js';
import { readerKey, unreadCount, visibleNotifications } from '../store/selectors.js';
import { useToast } from '../components/Toast.jsx';
import Icon from '../components/icons.jsx';
import {
  Badge,
  Button,
  Callout,
  Card,
  EmptyState,
  PageHeader,
  PriorityBadge,
  Tabs,
  cx,
} from '../components/ui.jsx';

const TYPE_ICON = {
  approval: 'bell',
  pause: 'pause',
  investment: 'box',
  activation: 'checkCircle',
  departure: 'userMinus',
  retention: 'shield',
  reminder: 'bell',
  closure: 'lock',
  welcome: 'user',
  info: 'info',
};

export default function Notifications() {
  const { state, act, now } = useStore();
  const { push } = useToast();
  const [tab, setTab] = useState('all');
  const [priority, setPriority] = useState('all');

  const key = readerKey(state.session);
  const visible = visibleNotifications(state).sort((a, b) => new Date(b.at) - new Date(a.at));
  const unread = unreadCount(state);
  const mine = visible.filter((n) => !n.readBy.includes(key));
  const rows = (tab === 'unread' ? mine : visible).filter((n) => priority === 'all' || n.priority === priority);
  const roleName = roleById[state.session.role]?.short || state.session.role;

  const open = (n) => {
    if (!n.readBy.includes(key)) act('NOTIF_READ', { notificationId: n.id });
    navigate(n.link || '/overview');
  };

  const markAll = () => {
    act('NOTIF_READ_ALL');
    push('All notifications for your role are marked as read.', { tone: 'info', title: 'Inbox cleared' });
  };

  return (
    <div>
      <PageHeader
        eyebrow={`Signed in as ${roleName}`}
        title="Notification Center"
        subtitle="Approvals, pauses, investments, departure reminders and closure alerts — routed to the responsible role."
        actions={
          <Button variant="secondary" icon="checkSquare" onClick={markAll} disabled={unread === 0}>
            Mark all read {unread ? `(${unread})` : ''}
          </Button>
        }
      />

      <div className="toolbar">
        <Tabs
          label="Notification filters"
          value={tab}
          onChange={setTab}
          items={[
            { id: 'all', label: 'All', count: visible.length },
            { id: 'unread', label: 'Unread', count: unread },
          ]}
        />
        <div className="toolbar__right">
          <label className="inline-field" htmlFor="notif-priority">
            <span>Priority</span>
            <select id="notif-priority" className="select select--sm" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="all">All priorities</option>
              <option value="urgent">Urgent</option>
              <option value="action">Action required</option>
              <option value="info">Informational</option>
            </select>
          </label>
        </div>
      </div>

      {rows.length === 0 ? (
        <Card>
          <EmptyState
            icon="bell"
            title={tab === 'unread' ? 'No unread notifications' : 'No notifications for this role'}
            body={
              tab === 'unread'
                ? 'Everything routed to your role has been read. New workflow events will appear here.'
                : 'Switch roles in the top bar to see the notifications addressed to HR, IT, managers or the employee.'
            }
          />
        </Card>
      ) : (
        <ul className="notif-list">
          {rows.map((n) => {
            const isUnread = !n.readBy.includes(key);
            return (
              <li key={n.id}>
                <Card className={cx('notif-card', isUnread && 'is-unread')}>
                  <span className={cx('notif-card__icon', `tone-${n.priority}`)} aria-hidden="true">
                    <Icon name={TYPE_ICON[n.type] || 'bell'} size={18} />
                  </span>
                  <div className="notif-card__body">
                    <div className="notif-card__top">
                      <h3>{n.title}</h3>
                      <span className="notif-card__flags">
                        {isUnread ? <Badge tone="accent" icon="bell">Unread</Badge> : <Badge tone="neutral" icon="check">Read</Badge>}
                        <PriorityBadge priority={n.priority} />
                      </span>
                    </div>
                    <p>{n.body}</p>
                    <div className="notif-card__meta">
                      <span><Icon name="clock" size={13} /> {fmtDateTime(n.at)} · {timeAgo(n.at, now)}</span>
                      <span className="notif-card__audience">
                        To: {n.audience.map((a) => (
                          <span className={cx('role-chip role-chip--xs', a === state.session.role && 'is-active')} key={a}>
                            {roleById[a]?.short || a}
                          </span>
                        ))}
                      </span>
                    </div>
                    <div className="notif-card__actions">
                      {n.link ? <Button variant="secondary" size="sm" iconRight="arrowRight" onClick={() => open(n)}>{n.link.startsWith('/workflows') ? 'Open workflow' : n.link.startsWith('/directory') ? 'View profile' : 'Open'}</Button> : null}
                      {n.employeeId ? (
                        <Button variant="ghost" size="sm" icon="user" onClick={() => {
                          if (isUnread) act('NOTIF_READ', { notificationId: n.id });
                          navigate(`/directory/${n.employeeId}`);
                        }}>Employee profile</Button>
                      ) : null}
                      {isUnread ? (
                        <Button variant="ghost" size="sm" icon="check" onClick={() => {
                          act('NOTIF_READ', { notificationId: n.id });
                          push('Marked as read.', { tone: 'info' });
                        }}>Mark read</Button>
                      ) : null}
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <Callout tone="info" icon="info" title="Simulated delivery" className="mt-24">
        Notifications are generated by the workflow engine and stored locally — no email is sent. The sidebar bell reflects
        unread items for the current role.
      </Callout>
    </div>
  );
}
