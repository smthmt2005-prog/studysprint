import { motion } from "framer-motion";
import type { CSSProperties } from "react";
import { ArrowRight, Plus } from "@/components/AppleIcons";
import { Link } from "react-router-dom";
import { LoadingSlot } from "@/components/BookLoader";
import { PAGE_TRANSITION } from "@/components/MotionPrimitives";
import { useWorkspace } from "@/context/WorkspaceContext";
import { SUBJECT_COLORS } from "@/utils/constants";
import { formatMinutes, formatShortDate } from "@/utils/dates";
import "./insights.css";

const FALLBACK_PALETTE = {
  cobalt: "var(--wp-cobalt)",
  tint: "var(--wp-cobalt-soft)",
  badge: "var(--wp-cobalt)",
};

function subjectPalette(name: string) {
  return SUBJECT_COLORS[name] ?? FALLBACK_PALETTE;
}

function ConfidenceMeter({ value, colour }: { value: number; colour: string }) {
  const safeValue = Math.max(0, Math.min(5, value));
  return (
    <span
      className="insight-confidence-meter"
      role="img"
      aria-label={`Confidence ${safeValue.toFixed(1)} out of 5`}
    >
      {Array.from({ length: 5 }, (_, index) => {
        const fill = Math.max(0, Math.min(1, safeValue - index));
        return (
          <span className="insight-confidence-segment" key={index}>
            <span style={{ width: `${fill * 100}%`, background: colour }} />
          </span>
        );
      })}
    </span>
  );
}

function SectionHeading({
  index,
  id,
  eyebrow,
  title,
  description,
}: {
  index: string;
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="insight-section-heading">
      <div className="insight-section-index">{index}</div>
      <div>
        <div className="wp-kicker">{eyebrow}</div>
        <h2 id={id}>{title}</h2>
        {description && <p>{description}</p>}
      </div>
    </div>
  );
}

export function InsightsPage() {
  const {
    subjectSummaries,
    weakestSubject,
    weakRecentTopics,
    weeklyProgress,
    scheduleRevisionForTomorrow,
    snapshot,
    orderedSessions,
  } = useWorkspace();

  const studiedSubjects = subjectSummaries
    .filter((subject) => subject.sessionCount > 0 && subject.averageConfidence !== null)
    .sort((a, b) => (a.averageConfidence ?? 0) - (b.averageConfidence ?? 0));

  const unstudiedSubjects = subjectSummaries.filter((subject) => subject.sessionCount === 0);

  const weeklySubjects = subjectSummaries
    .filter((subject) => subject.weekMinutes > 0)
    .sort((a, b) => b.weekMinutes - a.weekMinutes);

  const lifetimeMinutes = orderedSessions.reduce((total, session) => total + session.minutes, 0);
  const lifetimeSessions = orderedSessions.length;
  const averageLifetimeSession = lifetimeSessions
    ? Math.round(lifetimeMinutes / lifetimeSessions)
    : 0;
  const totalSubjects = subjectSummaries.length;
  const exploredSubjects = subjectSummaries.filter((subject) => subject.sessionCount > 0).length;

  // Subject-level weekly minutes drive both the headline and distribution chart.
  const weeklyTotal = weeklySubjects.reduce((total, subject) => total + subject.weekMinutes, 0);
  const weeklySessionCount = weeklyProgress.sessionCount;
  const weeklyAverage = weeklySessionCount ? Math.round(weeklyTotal / weeklySessionCount) : 0;
  const topWeeklySubject = weeklySubjects[0] ?? null;

  const confidenceCopy = weakestSubject
    ? weakestSubject.averageConfidence !== null && weakestSubject.averageConfidence <= 2
      ? "A good candidate for your next revision session."
      : weakestSubject.averageConfidence !== null && weakestSubject.averageConfidence < 3.5
        ? "A little more practice could help strengthen your confidence."
        : "Your lowest-rated subject is still looking steady."
    : "Log a study session with a confidence rating to identify a revision priority.";

  return (
    <motion.div
      className="wp-page insight-page"
      initial={snapshot.preferences.reducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={PAGE_TRANSITION}
    >
      <header className="wp-page-head insight-page-head">
        <div>
          <div className="wp-kicker">Study intelligence</div>
          <h1>Insights</h1>
          <p>A clearer picture of your learning patterns, subject coverage and revision priorities.</p>
        </div>
        <div className="insight-source-note">
          <span className="insight-source-dot" />
          Based on your saved study sessions
        </div>
      </header>

      {/* 01 · Study overview */}
      <section className="insight-section" aria-labelledby="insight-overview-title">
        <SectionHeading
          index="01"
          id="insight-overview-title"
          eyebrow="The bigger picture"
          title="Study overview"
          description="Your overall study activity, with a closer look at the last seven days."
        />

        <div className="insight-overview-panel wp-card">
          <div className="insight-metric-grid">
            <div className="insight-metric">
              <span className="insight-metric-label">Total study time</span>
              <strong className="insight-metric-value">{formatMinutes(lifetimeMinutes)}</strong>
              <span className="insight-metric-caption">Across all saved sessions</span>
            </div>
            <div className="insight-metric">
              <span className="insight-metric-label">Study sessions</span>
              <strong className="insight-metric-value">{lifetimeSessions.toLocaleString()}</strong>
              <span className="insight-metric-caption">Sessions recorded</span>
            </div>
            <div className="insight-metric">
              <span className="insight-metric-label">Average duration</span>
              <strong className="insight-metric-value">{lifetimeSessions ? formatMinutes(averageLifetimeSession) : "—"}</strong>
              <span className="insight-metric-caption">Per saved session</span>
            </div>
            <div className="insight-metric">
              <span className="insight-metric-label">Subjects explored</span>
              <strong className="insight-metric-value">
                {String(exploredSubjects).padStart(2, "0")}
                <span className="insight-metric-total"> / {String(totalSubjects).padStart(2, "0")}</span>
              </strong>
              <span className="insight-metric-caption">With at least one session</span>
            </div>
          </div>

          <div className="insight-weekly">
            <div className="insight-weekly-head">
              <div>
                <div className="wp-kicker">Rolling 7 days</div>
                <h3>Study rhythm</h3>
              </div>
              <div className="insight-weekly-total">
                <strong>{formatMinutes(weeklyTotal)}</strong>
                <span>this week</span>
              </div>
            </div>

            <div className="insight-weekly-stats">
              <div>
                <span>Sessions</span>
                <strong>{weeklySessionCount.toLocaleString()}</strong>
              </div>
              <div>
                <span>Average session</span>
                <strong>{weeklySessionCount ? formatMinutes(weeklyAverage) : "—"}</strong>
              </div>
              <div>
                <span>Most studied</span>
                <strong>{topWeeklySubject?.name ?? "—"}</strong>
              </div>
            </div>

            {weeklySubjects.length > 0 ? (
              <LoadingSlot
                panelKey="insights-weekly-distribution"
                durationMs={650}
                minHeight={104}
                size="sm"
                label="Calculating study distribution…"
                reducedMotion={snapshot.preferences.reducedMotion}
              >
                <div className="insight-distribution">
                  <div
                    className="insight-stacked-bar"
                    role="img"
                    aria-label={weeklySubjects
                      .map((subject) => `${subject.name}: ${formatMinutes(subject.weekMinutes)}`)
                      .join(", ")}
                  >
                    {weeklySubjects.map((subject) => {
                      const palette = subjectPalette(subject.name);
                      const share = weeklyTotal > 0 ? (subject.weekMinutes / weeklyTotal) * 100 : 0;
                      return (
                        <span
                          key={subject.name}
                          className="insight-stacked-segment"
                          style={{
                            width: `${share}%`,
                            background: palette.cobalt,
                            minWidth: share > 0 ? 2 : 0,
                          }}
                          title={`${subject.name}: ${formatMinutes(subject.weekMinutes)}`}
                        />
                      );
                    })}
                  </div>
                  <div className="insight-distribution-list">
                    {weeklySubjects.map((subject) => {
                      const palette = subjectPalette(subject.name);
                      const share = weeklyTotal > 0 ? (subject.weekMinutes / weeklyTotal) * 100 : 0;
                      return (
                        <div className="insight-distribution-row" key={subject.name}>
                          <span className="insight-distribution-name">
                            <i style={{ background: palette.cobalt }} />
                            <span>{subject.name}</span>
                          </span>
                          <strong>{formatMinutes(subject.weekMinutes)}</strong>
                          <span className="insight-distribution-share">{Math.round(share)}%</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </LoadingSlot>
            ) : (
              <div className="insight-empty-inline">
                No study time has been recorded in the last seven days.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 02 · Revision intelligence */}
      <section className="insight-section" aria-labelledby="insight-priority-title">
        <SectionHeading
          index="02"
          id="insight-priority-title"
          eyebrow="Where to focus"
          title="Revision intelligence"
          description="The subject with the lowest average self-reported confidence."
        />

        <div
          className="insight-priority-panel"
          style={
            weakestSubject
              ? ({ "--insight-priority-colour": subjectPalette(weakestSubject.name).cobalt } as CSSProperties)
              : undefined
          }
        >
          <div className="insight-priority-glow" />
          {weakestSubject ? (
            <>
              <div className="insight-priority-topline">
                <span className="insight-priority-label">Current revision priority</span>
                <span className="insight-priority-index">PRIORITY 01</span>
              </div>
              <div className="insight-priority-content">
                <div className="insight-priority-main">
                  <div className="insight-priority-subject">{weakestSubject.name}</div>
                  <h3>{confidenceCopy}</h3>
                  <Link
                    to={`/subjects/${encodeURIComponent(weakestSubject.name)}`}
                    className="insight-review-link"
                  >
                    Review {weakestSubject.name}
                    <ArrowRight size={15} />
                  </Link>
                </div>
                <div className="insight-priority-score">
                  <strong>{weakestSubject.averageConfidence?.toFixed(1) ?? "—"}</strong>
                  <span>/ 5 average confidence</span>
                  {weakestSubject.averageConfidence !== null && (
                    <ConfidenceMeter
                      value={weakestSubject.averageConfidence}
                      colour={subjectPalette(weakestSubject.name).cobalt}
                    />
                  )}
                </div>
                <div className="insight-priority-details">
                  <div>
                    <span>Sessions</span>
                    <strong>{weakestSubject.sessionCount}</strong>
                  </div>
                  <div>
                    <span>Total study time</span>
                    <strong>{formatMinutes(weakestSubject.totalMinutes)}</strong>
                  </div>
                  <div>
                    <span>Last studied</span>
                    <strong>{weakestSubject.lastStudiedKey ? formatShortDate(weakestSubject.lastStudiedKey) : "—"}</strong>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="insight-priority-empty">
              <div className="wp-kicker">Revision priority</div>
              <h3>No priority identified yet</h3>
              <p>Once you save sessions with confidence ratings, your lowest-confidence subject will appear here.</p>
              <Link to="/log" className="insight-review-link">
                Log a study session <ArrowRight size={15} />
              </Link>
            </div>
          )}
        </div>
        <p className="insight-confidence-disclaimer">
          Confidence reflects your own session ratings. It is a revision signal, not a measure of objective subject mastery.
        </p>
      </section>

      {/* 03 · Subject performance */}
      <section className="insight-section" aria-labelledby="insight-subjects-title">
        <SectionHeading
          index="03"
          id="insight-subjects-title"
          eyebrow="Across your subjects"
          title="Subject performance"
          description="Compare confidence and study investment across every subject with recorded sessions."
        />

        <div className="wp-card insight-subject-panel">
          {studiedSubjects.length > 0 ? (
            <>
              <div className="insight-subject-table-head" aria-hidden="true">
                <span>Subject</span>
                <span>Confidence</span>
                <span>Study time</span>
                <span>Sessions</span>
                <span>Last studied</span>
              </div>
              <div className="insight-subject-list">
                {studiedSubjects.map((subject) => {
                  const palette = subjectPalette(subject.name);
                  const confidence = subject.averageConfidence ?? 0;
                  return (
                    <Link
                      to={`/subjects/${encodeURIComponent(subject.name)}`}
                      className="insight-subject-row"
                      key={subject.name}
                      style={{ "--insight-subject-colour": palette.cobalt } as CSSProperties}
                    >
                      <span className="insight-subject-name">
                        <i />
                        <span>
                          <strong>{subject.name}</strong>
                        </span>
                      </span>
                      <span className="insight-subject-confidence">
                        <strong>{confidence.toFixed(1)}<small> / 5</small></strong>
                        <ConfidenceMeter value={confidence} colour={palette.cobalt} />
                      </span>
                      <strong className="insight-subject-time">{formatMinutes(subject.totalMinutes)}</strong>
                      <strong className="insight-subject-sessions">{subject.sessionCount}</strong>
                      <span className="insight-subject-date">
                        <span>{subject.lastStudiedKey ? formatShortDate(subject.lastStudiedKey) : "—"}</span>
                        <ArrowRight size={13} />
                      </span>
                    </Link>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="insight-empty-inline">No rated study sessions yet. Your subject comparisons will appear here once you log confidence ratings.</div>
          )}

          {unstudiedSubjects.length > 0 && (
            <div className="insight-unexplored">
              <div>
                <span className="insight-unexplored-label">Not yet explored</span>
                <p>No sessions recorded for these subjects.</p>
              </div>
              <div className="insight-unexplored-list">
                {unstudiedSubjects.map((subject) => (
                  <Link
                    to={`/subjects/${encodeURIComponent(subject.name)}`}
                    key={subject.name}
                    className="insight-unexplored-chip"
                  >
                    {subject.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 04 · Revision watchlist */}
      <section className="insight-section" aria-labelledby="insight-watchlist-title">
        <SectionHeading
          index="04"
          id="insight-watchlist-title"
          eyebrow="Specific topics to revisit"
          title="Revision watchlist"
          description="Recent topics rated 3/5 or below, gathered from your saved sessions."
        />

        <div className="wp-card insight-watchlist-panel">
          {weakRecentTopics.length > 0 ? (
            <div className="insight-watchlist-list">
              {weakRecentTopics.map((item) => {
                const palette = subjectPalette(item.subject);
                return (
                  <article className="insight-topic-row" key={item.topicId ?? `${item.subject}::${item.topic}`}>
                    <div className="insight-topic-marker" style={{ background: palette.cobalt }} />
                    <div className="insight-topic-content">
                      <strong>{item.topic}</strong>
                      <div className="insight-topic-meta">
                        <span>{item.subject}</span>
                        <span className="insight-topic-dot">·</span>
                        <span>Confidence {item.confidence}/5</span>
                        <span className="insight-topic-dot">·</span>
                        <span>{formatShortDate(item.dateKey)}</span>
                      </div>
                    </div>
                    <div className="insight-topic-action">
                      {item.alreadyScheduled ? (
                        <Link to="/recall" className="insight-scheduled-status">
                          Scheduled <ArrowRight size={13} />
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className="insight-revise-button"
                          onClick={() =>
                            scheduleRevisionForTomorrow(item.subject, item.topic, item.confidence, {
                              subjectId: item.subjectId,
                              chapterId: item.chapterId,
                              topicId: item.topicId,
                            })
                          }
                        >
                          <Plus size={13} />
                          <span>Revise tomorrow</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="insight-watchlist-empty">
              <span className="insight-empty-mark">✓</span>
              <div>
                <strong>No topics on your watchlist</strong>
                <p>Recent topics rated 3/5 or below will appear here for easy reference.</p>
              </div>
            </div>
          )}
        </div>
      </section>
    </motion.div>
  );
}
