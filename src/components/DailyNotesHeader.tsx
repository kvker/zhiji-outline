import React, { useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Download, LayoutGrid, MoreHorizontal } from 'lucide-react';
import type { DocItem } from '../types';
import { formatDateKey, formatDailyTitle } from '../data/seed';
import { countStats, stripHtml } from '../utils/tree';

interface DailyNotesHeaderProps {
  dateKey: string;
  dailyDocs: DocItem[];
  onSelectDate: (dateKey: string) => void;
  onExportDay: () => void;
}

function shiftDate(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return formatDateKey(dt);
}

export const DailyNotesHeader: React.FC<DailyNotesHeaderProps> = ({
  dateKey,
  dailyDocs,
  onSelectDate,
  onExportDay,
}) => {
  const [calOpen, setCalOpen] = useState(false);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const todayKey = formatDateKey(new Date());
  const [year, month] = dateKey.split('-').map(Number);
  const [viewMonth, setViewMonth] = useState({ year, month });

  const nonEmptyDates = new Set(
    dailyDocs
      .filter((d) => d.dailyDate && d.nodes.some((n) => stripHtml(n.html).trim() || n.images?.length))
      .map((d) => d.dailyDate!)
  );

  const firstDayOfMonth = new Date(viewMonth.year, viewMonth.month - 1, 1);
  const startWeekday = firstDayOfMonth.getDay();
  const daysInMonth = new Date(viewMonth.year, viewMonth.month, 0).getDate();

  const cells: Array<number | null> = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div style={{ marginBottom: 22 }}>
      <h1
        style={{
          fontSize: 30,
          fontWeight: 600,
          margin: '0 0 14px',
          color: 'var(--text-strong)',
          letterSpacing: '-0.01em',
        }}
        data-testid="daily-date-title"
      >
        {formatDailyTitle(dateKey)}
      </h1>

      <div className="daily-toolbar">
        <div className="daily-btn-group">
          <button
            type="button"
            className="daily-btn"
            title="前一天"
            aria-label="前一天"
            data-testid="daily-prev-day"
            onClick={() => onSelectDate(shiftDate(dateKey, -1))}
          >
            <ChevronLeft size={15} />
          </button>
          <span className="daily-btn-sep" />
          <button
            type="button"
            className="daily-btn"
            title="后一天"
            aria-label="后一天"
            data-testid="daily-next-day"
            onClick={() => onSelectDate(shiftDate(dateKey, 1))}
          >
            <ChevronRight size={15} />
          </button>
        </div>

        <div className="daily-btn-group">
          <button
            type="button"
            className={`daily-btn ${dateKey === todayKey ? 'active' : ''}`}
            data-testid="daily-today-btn"
            onClick={() => onSelectDate(todayKey)}
          >
            今天
          </button>
          <span className="daily-btn-sep" />
          <button
            type="button"
            className={`daily-btn ${calOpen ? 'active' : ''}`}
            title="选择日期"
            aria-label="选择日期"
            data-testid="daily-calendar-btn"
            onClick={() => {
              setViewMonth({ year, month });
              setCalOpen((v) => !v);
              setOverviewOpen(false);
            }}
          >
            <Calendar size={15} />
          </button>
        </div>

        <button
          type="button"
          className={`daily-btn ${overviewOpen ? 'active' : ''}`}
          style={{ background: overviewOpen ? 'var(--accent-soft)' : 'var(--bg-muted)', borderRadius: 7 }}
          title="速记总览"
          aria-label="速记总览"
          onClick={() => {
            setOverviewOpen((v) => !v);
            setCalOpen(false);
          }}
        >
          <LayoutGrid size={15} />
        </button>

        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="daily-btn"
            style={{ background: 'var(--bg-muted)', borderRadius: 7 }}
            title="更多"
            onClick={() => setMoreOpen((v) => !v)}
          >
            <MoreHorizontal size={15} />
          </button>
          {moreOpen && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 75 }} onClick={() => setMoreOpen(false)} />
              <div className="menu-popover" style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, minWidth: 164 }}>
                <button
                  type="button"
                  className="menu-item"
                  onClick={() => {
                    onExportDay();
                    setMoreOpen(false);
                  }}
                >
                  <Download size={14} />
                  <span>导出当日 Markdown</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Mini Calendar Popover */}
        {calOpen && (
          <>
            <div style={{ position: 'fixed', inset: 0, zIndex: 75 }} onClick={() => setCalOpen(false)} />
            <div
              className="menu-popover"
              style={{ position: 'absolute', top: 'calc(100% + 6px)', left: 82, width: 266, padding: 12 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <button
                  type="button"
                  className="icon-btn sm"
                  onClick={() =>
                    setViewMonth((v) =>
                      v.month === 1 ? { year: v.year - 1, month: 12 } : { year: v.year, month: v.month - 1 }
                    )
                  }
                >
                  <ChevronLeft size={14} />
                </button>
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>
                  {viewMonth.year} 年 {viewMonth.month} 月
                </span>
                <button
                  type="button"
                  className="icon-btn sm"
                  onClick={() =>
                    setViewMonth((v) =>
                      v.month === 12 ? { year: v.year + 1, month: 1 } : { year: v.year, month: v.month + 1 }
                    )
                  }
                >
                  <ChevronRight size={14} />
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2, textAlign: 'center', fontSize: 11.5, color: 'var(--text-muted)', marginBottom: 4 }}>
                {['日', '一', '二', '三', '四', '五', '六'].map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 3 }}>
                {cells.map((day, i) => {
                  if (day === null) return <span key={i} />;
                  const key = `${viewMonth.year}-${String(viewMonth.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                  const selected = key === dateKey;
                  const hasData = nonEmptyDates.has(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        onSelectDate(key);
                        setCalOpen(false);
                      }}
                      style={{
                        height: 30,
                        borderRadius: 6,
                        fontSize: 12.5,
                        position: 'relative',
                        background: selected ? 'var(--accent)' : key === todayKey ? 'var(--accent-soft)' : 'transparent',
                        color: selected ? '#fff' : 'var(--text-primary)',
                        fontWeight: selected || key === todayKey ? 600 : 400,
                      }}
                    >
                      {day}
                      {hasData && (
                        <span
                          style={{
                            position: 'absolute',
                            bottom: 2,
                            left: '50%',
                            transform: 'translateX(-50%)',
                            width: 4,
                            height: 4,
                            borderRadius: '50%',
                            background: selected ? '#fff' : 'var(--accent)',
                          }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Daily Notes Overview Popover */}
        {overviewOpen && (
          <>
            <div style={{ position: 'fixed', inset: 0, zIndex: 75 }} onClick={() => setOverviewOpen(false)} />
            <div
              className="menu-popover"
              style={{ position: 'absolute', top: 'calc(100% + 6px)', left: 160, width: 280, padding: 10 }}
            >
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', padding: '2px 6px 8px' }}>
                已有速记记录 ({dailyDocs.length})
              </div>
              {[...dailyDocs]
                .sort((a, b) => (b.dailyDate || '').localeCompare(a.dailyDate || ''))
                .map((d) => {
                  const st = countStats(d.nodes);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      className="menu-item"
                      onClick={() => {
                        if (d.dailyDate) onSelectDate(d.dailyDate);
                        setOverviewOpen(false);
                      }}
                    >
                      <span style={{ fontWeight: d.dailyDate === dateKey ? 600 : 400, color: d.dailyDate === dateKey ? 'var(--accent)' : undefined }}>
                        {d.title}
                      </span>
                      <span className="menu-shortcut">{st.topics} 条</span>
                    </button>
                  );
                })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
