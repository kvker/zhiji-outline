import React from 'react';
import { Columns3, Minus, Plus, Rows3, Trash2 } from 'lucide-react';
import type { OutlineTable } from '../types';

interface InlineTableEditorProps {
  table: OutlineTable;
  onChange: (next: OutlineTable) => void;
  onDelete: () => void;
  compact?: boolean;
}

export function createDefaultTable(): OutlineTable {
  return {
    rows: [
      ['列 1', '列 2', '列 3'],
      ['', '', ''],
      ['', '', ''],
    ],
  };
}

export const InlineTableEditor: React.FC<InlineTableEditorProps> = ({
  table,
  onChange,
  onDelete,
  compact = false,
}) => {
  const rows = table.rows.length ? table.rows : [['', '']];
  const colCount = rows[0]?.length || 2;

  const updateCell = (rIdx: number, cIdx: number, value: string) => {
    const nextRows = rows.map((row, ri) =>
      ri === rIdx ? row.map((cell, ci) => (ci === cIdx ? value : cell)) : row
    );
    onChange({ rows: nextRows });
  };

  const addRow = () => {
    onChange({ rows: [...rows, Array.from({ length: colCount }, () => '')] });
  };

  const removeRow = () => {
    if (rows.length <= 1) return;
    onChange({ rows: rows.slice(0, -1) });
  };

  const addCol = () => {
    onChange({
      rows: rows.map((row, ri) => [...row, ri === 0 ? `列 ${row.length + 1}` : '']),
    });
  };

  const removeCol = () => {
    if (colCount <= 1) return;
    onChange({ rows: rows.map((row) => row.slice(0, -1)) });
  };

  return (
    <div
      className={`inline-table-wrap ${compact ? 'compact' : ''}`}
      data-testid="inline-table-editor"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="inline-table-toolbar">
        <button type="button" className="tbl-tool-btn" title="添加行" onClick={addRow}>
          <Plus size={12} />
          <Rows3 size={12} />
          <span>行</span>
        </button>
        <button
          type="button"
          className="tbl-tool-btn"
          title="减少末行"
          disabled={rows.length <= 1}
          onClick={removeRow}
        >
          <Minus size={12} />
          <span>行</span>
        </button>
        <button type="button" className="tbl-tool-btn" title="添加列" onClick={addCol}>
          <Plus size={12} />
          <Columns3 size={12} />
          <span>列</span>
        </button>
        <button
          type="button"
          className="tbl-tool-btn"
          title="减少末列"
          disabled={colCount <= 1}
          onClick={removeCol}
        >
          <Minus size={12} />
          <span>列</span>
        </button>
        <button
          type="button"
          className="tbl-tool-btn danger"
          style={{ marginLeft: 'auto' }}
          title="删除表格"
          onClick={onDelete}
        >
          <Trash2 size={12} />
          <span>删除表格</span>
        </button>
      </div>

      <div className="inline-table-scroll">
        <table className="inline-table">
          <tbody>
            {rows.map((row, rIdx) => (
              <tr key={rIdx} className={rIdx === 0 ? 'tbl-head-row' : ''}>
                {row.map((cell, cIdx) => (
                  <td key={cIdx}>
                    <input
                      type="text"
                      className="tbl-cell-input"
                      data-testid={`tbl-cell-${rIdx}-${cIdx}`}
                      value={cell}
                      placeholder={rIdx === 0 ? `表头 ${cIdx + 1}` : ''}
                      onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && rIdx === rows.length - 1 && cIdx === row.length - 1) {
                          e.preventDefault();
                          addRow();
                        }
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
