"use client";

import { formatEventTime } from "@/lib/demo/events";
import type { ActivityEvent } from "@/lib/demo/types";

export function ActivityFeed({ events }: { events: ActivityEvent[] }) {
  return (
    <section className="panel" aria-label="Activity feed">
      <div className="panel-heading">
        <h2>Activity</h2>
        <span>{events.length}</span>
      </div>
      <div className="activity-list">
        {events.slice(0, 12).map((event) => (
          <article className="activity-item" key={event.id}>
            <div
              className="activity-avatar"
              style={{ backgroundColor: event.actor.color }}
            >
              {event.actor.name.slice(0, 1)}
            </div>
            <div>
              <p>{event.message}</p>
              <span>
                {event.actor.name} · {formatEventTime(event.createdAt)}
              </span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
