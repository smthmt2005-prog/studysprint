import { motion } from "framer-motion";
import { ArrowRight, Clock, Edit3, Plus, Trash2 } from "@/components/AppleIcons";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { PAGE_TRANSITION } from "@/components/MotionPrimitives";
import { useWorkspace } from "@/context/WorkspaceContext";
import { formatMinutes, todayKey, toLocalDateKey } from "@/utils/dates";

function getSessionTimestamp(session: { startedAt?: number; createdAt?: number | string; date: string }): number {
  if (typeof session.startedAt === "number" && Number.isFinite(session.startedAt)) return session.startedAt;
  if (typeof session.createdAt === "number" && Number.isFinite(session.createdAt)) return session.createdAt;
  if (typeof session.createdAt === "string") {
    const parsed = Date.parse(session.createdAt);
    if (Number.isFinite(parsed)) return parsed;
  }
  const parsedDate = Date.parse(session.date);
  return Number.isFinite(parsedDate) ? parsedDate : 0;
}

export function DailyPlanPage() {
  const { snapshot, updatePreferences, openNewSessionModal, openEditSessionModal, deleteSession } = useWorkspace();
  const currentToday = todayKey();
  const { dailyGoal, dailySessionGoal } = snapshot.preferences;
  const [minutesDraft, setMinutesDraft] = useState(String(dailyGoal));
  const [sessionsDraft, setSessionsDraft] = useState(String(dailySessionGoal));

  useEffect(() => setMinutesDraft(String(dailyGoal)), [dailyGoal]);
  useEffect(() => setSessionsDraft(String(dailySessionGoal)), [dailySessionGoal]);

  const todaySessions = snapshot.sessions
    .filter((session) => !session.sample && toLocalDateKey(session.date) === currentToday)
    .sort((a, b) => getSessionTimestamp(a) - getSessionTimestamp(b));
  const todayMinutes = todaySessions.reduce((sum, session) => sum + session.minutes, 0);
  const timerSessions = todaySessions.filter((session) => session.origin === "timer").length;
  const focusSessions = todaySessions.filter((session) => session.origin === "focus").length;
  const sessionProgress = Math.min(100, Math.round((todaySessions.length / dailySessionGoal) * 100));
  const minuteProgress = Math.min(100, Math.round((todayMinutes / dailyGoal) * 100));
  const remainingSessions = Math.max(0, dailySessionGoal - todaySessions.length);
  const remainingMinutes = Math.max(0, dailyGoal - todayMinutes);

  const saveMinutesTarget = () => {
    const value = Number(minutesDraft);
    const next = Number.isFinite(value) ? Math.max(15, Math.min(360, Math.round(value))) : dailyGoal;
    setMinutesDraft(String(next));
    updatePreferences({ dailyGoal: next });
  };
  const saveSessionsTarget = () => {
    const value = Number(sessionsDraft);
    const next = Number.isFinite(value) ? Math.max(1, Math.min(20, Math.round(value))) : dailySessionGoal;
    setSessionsDraft(String(next));
    updatePreferences({ dailySessionGoal: next });
  };

  const resolveTopic = (session: typeof todaySessions[number]) => {
    const linkedTopic = session.topicId ? snapshot.catalogue.topics.find((item) => item.id === session.topicId) : undefined;
    const linkedChapter = session.chapterId ? snapshot.catalogue.chapters.find((item) => item.id === session.chapterId) : undefined;
    return { name: linkedTopic?.name ?? session.topic, archived: linkedTopic?.status === "archived" || linkedChapter?.status === "archived" };
  };

  return (
    <motion.div className="wp-page"
      initial={snapshot.preferences.reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={PAGE_TRANSITION}>
      <div className="wp-page-head">
        <div>
          <div className="wp-kicker">Daily activity, not a task checklist</div>
          <h1>Daily Plan</h1>
          <p>Set two realistic targets and measure actual saved study activity.</p>
          <span className="wp-tabular" style={{ display: "inline-block", marginTop: 8, fontSize: "0.82rem", color: "var(--wp-ink-muted)" }}>
            {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </span>
        </div>
        <div className="wp-head-actions">
          <Link to="/tracker" className="wp-btn wp-btn-secondary"><Clock size={15} /> Start timer</Link>
          <button type="button" className="wp-btn wp-btn-primary" onClick={() => openNewSessionModal()}><Plus size={15} /> Log session</button>
        </div>
      </div>

      <section className="wp-card">
        <div className="wp-card-head"><div><h2>Today&apos;s targets</h2><p>Targets are saved by local date. Weekly goals remain separate.</p></div></div>
        <div className="wp-two-col">
          <label className="wp-field">Sessions to log today
            <input className="wp-input wp-tabular" type="number" min={1} max={20} step={1}
              value={sessionsDraft} onChange={(event) => setSessionsDraft(event.target.value)} onBlur={saveSessionsTarget} />
          </label>
          <label className="wp-field">Minutes to study today
            <input className="wp-input wp-tabular" type="number" min={15} max={360} step={15}
              value={minutesDraft} onChange={(event) => setMinutesDraft(event.target.value)} onBlur={saveMinutesTarget} />
          </label>
        </div>
      </section>

      <section className="wp-card">
        <div className="wp-card-head"><div><div className="wp-kicker">Measured progress</div><h2>Actual study activity</h2><p>Only saved sessions contribute to either target.</p></div></div>
        <div className="wp-two-col">
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><span className="wp-kicker">Sessions logged</span><strong className="wp-mono">{todaySessions.length}/{dailySessionGoal}</strong></div>
            <div className="wp-progress-track" role="progressbar" aria-label="Daily session goal" aria-valuemin={0} aria-valuemax={dailySessionGoal} aria-valuenow={Math.min(todaySessions.length, dailySessionGoal)}><span className="wp-progress-fill" style={{ width: `${sessionProgress}%` }} /></div>
            <p style={{ margin: "7px 0 0", fontSize: "0.82rem", color: "var(--wp-ink-muted)" }}>{remainingSessions ? `${remainingSessions} more sessions to target` : "Session target reached"}</p>
          </div>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}><span className="wp-kicker">Time studied</span><strong className="wp-mono">{formatMinutes(todayMinutes)} / {formatMinutes(dailyGoal)}</strong></div>
            <div className="wp-progress-track" role="progressbar" aria-label="Daily minutes goal" aria-valuemin={0} aria-valuemax={dailyGoal} aria-valuenow={Math.min(todayMinutes, dailyGoal)}><span className="wp-progress-fill" style={{ width: `${minuteProgress}%` }} /></div>
            <p style={{ margin: "7px 0 0", fontSize: "0.82rem", color: "var(--wp-ink-muted)" }}>{remainingMinutes ? `${formatMinutes(remainingMinutes)} remaining` : "Minutes target reached"}</p>
          </div>
        </div>
        <div className="wp-list" style={{ marginTop: 18 }}><div className="wp-row"><div className="wp-row-text"><strong>{timerSessions} timer-led sessions</strong><span>Saved via Study Tracker</span></div><strong className="wp-mono">{focusSessions} Focus sessions</strong></div></div>
      </section>

      <section className="wp-card">
        <div className="wp-card-head"><div><h2>Today&apos;s study log</h2><p>Saved sessions in the order you studied them.</p></div><Link to="/log" className="wp-link-btn">Full Study Log <ArrowRight size={13} /></Link></div>
        {todaySessions.length ? <div className="wp-list">
          {todaySessions.map((session) => {
            const topic = resolveTopic(session);
            const timestamp = getSessionTimestamp(session);
            const timeLabel = timestamp ? new Date(timestamp).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "Time not recorded";
            return <div className="wp-row wp-row-stack" key={session.id}>
              <div className="wp-row-main" style={{ flex: "1 1 220px" }}><div className="wp-row-text wp-row-text-wrap"><strong>{session.subject}</strong>
                <span>{topic.name}{topic.archived ? " · Archived" : ""} · {session.mode}{session.origin === "timer" ? " · Timer" : session.origin === "focus" ? " · Focus" : ""}</span>
                <small className="wp-tabular" style={{ color: "var(--wp-ink-muted)" }}>{timeLabel}</small></div></div>
              <strong className="wp-mono">{formatMinutes(session.minutes)}</strong>
              <div className="wp-row-right">
                <button type="button" className="wp-icon-btn" onClick={() => openEditSessionModal(session)} aria-label={`Edit ${session.subject} session`}><Edit3 size={15} /></button>
                <button type="button" className="wp-icon-btn danger" onClick={() => deleteSession(session.id)} aria-label={`Delete ${session.subject} session`}><Trash2 size={15} /></button>
              </div>
            </div>;
          })}
        </div> : <div className="wp-empty"><p>No study sessions have been saved today yet. Start a timer or log a completed session.</p><div style={{ display: "flex", gap: 8, justifyContent: "center" }}><Link to="/tracker" className="wp-btn wp-btn-secondary"><Clock size={14} /> Start timer</Link><button type="button" className="wp-btn wp-btn-primary" onClick={() => openNewSessionModal()}><Plus size={14} /> Log session</button></div></div>}
      </section>
    </motion.div>
  );
}
