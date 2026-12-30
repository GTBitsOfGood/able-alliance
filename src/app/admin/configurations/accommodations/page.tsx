"use client";

import React, { useEffect, useState } from "react";

import type { Accommodation } from "@db/generated/browser";

export default function AccommodationsPage() {
  const [items, setItems] = useState<Accommodation[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Accommodation[]>([]);
  const [pendingNew, setPendingNew] = useState<string[]>([]);
  const [newLabel, setNewLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/accommodations")
      .then((r) => r.json())
      .then((data) => {
        setItems(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  function startEdit() {
    setDraft(items.map((i) => ({ ...i })));
    setPendingNew([]);
    setNewLabel("");
    setError(null);
    setEditing(true);
  }

  function cancelEdit() {
    setEditing(false);
    setError(null);
  }

  function addPending() {
    const trimmed = newLabel.trim();
    if (!trimmed) return;
    setPendingNew((prev) => [...prev, trimmed]);
    setNewLabel("");
  }

  function updateDraftLabel(id: string, value: string) {
    setDraft((prev) =>
      prev.map((d) => (d.id === id ? { ...d, label: value } : d)),
    );
  }

  async function saveChanges() {
    setSaving(true);
    setError(null);
    try {
      const originalMap = new Map(items.map((i) => [i.id, i.label]));
      const draftIds = new Set(draft.map((d) => d.id));
      const toDelete = items.filter((i) => !draftIds.has(i.id));
      const toRename = draft.filter(
        (d) => d.label.trim() && d.label.trim() !== originalMap.get(d.id),
      );
      const allNew = newLabel.trim()
        ? [...pendingNew, newLabel.trim()]
        : [...pendingNew];

      // Validate no blank labels
      const blankDraft = draft.find((d) => !d.label.trim());
      if (blankDraft) throw new Error("Accommodation labels cannot be empty");

      await Promise.all(
        toDelete.map((i) =>
          fetch(`/api/accommodations/${i.id}`, { method: "DELETE" }).then(
            (r) => {
              if (!r.ok) throw new Error(`Failed to delete "${i.label}"`);
            },
          ),
        ),
      );

      for (const item of toRename) {
        const res = await fetch(`/api/accommodations/${item.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ label: item.label.trim() }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? `Failed to rename "${item.label}"`);
        }
      }

      const created: Accommodation[] = [];
      for (const label of allNew) {
        const res = await fetch("/api/accommodations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ label }),
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? `Failed to create "${label}"`);
        }
        created.push(await res.json());
      }

      setItems([
        ...draft
          .filter((d) => draftIds.has(d.id))
          .map((d) => ({ ...d, label: d.label.trim() })),
        ...created,
      ]);
      setEditing(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  function removeFromDraft(id: string) {
    setDraft((prev) => prev.filter((d) => d.id !== id));
  }

  function removeFromPending(idx: number) {
    setPendingNew((prev) => prev.filter((_, i) => i !== idx));
  }

  return (
    <div className="relative flex w-full min-w-0 flex-1 flex-col px-(--layout-admin-pad-x) py-(--layout-content-pad-y)">
      <h1 className="mb-[2.4rem] font-heading text-mobile-display desktop:text-desktop-display">
        Configurations
      </h1>
      {loading ? (
        <p className="text-2xl text-grey-text-weak">Loading…</p>
      ) : (
        <div>
          <h2 className={subheadingStyle}>Accommodations</h2>

          {editing ? (
            <div className="flex flex-col gap-[1.2rem]">
              {/* Existing items — editable */}
              {draft.map((item) => (
                <div key={item.id} className={rowStyle}>
                  <input
                    className={newInputStyle}
                    value={item.label}
                    onChange={(e) => updateDraftLabel(item.id, e.target.value)}
                  />
                  <button
                    onClick={() => removeFromDraft(item.id)}
                    className={xBtnStyle}
                    title="Remove"
                  >
                    ×
                  </button>
                </div>
              ))}

              {/* Pending new items */}
              {pendingNew.map((label, idx) => (
                <div key={idx} className={rowStyle}>
                  <div className={itemBoxStyle}>{label}</div>
                  <button
                    onClick={() => removeFromPending(idx)}
                    className={xBtnStyle}
                    title="Remove"
                  >
                    ×
                  </button>
                </div>
              ))}

              {/* New input row */}
              <div className={rowStyle}>
                <input
                  className={newInputStyle}
                  placeholder="Add new..."
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") addPending();
                  }}
                />
                <button
                  onClick={addPending}
                  className={plusBtnStyle}
                  title="Add"
                  disabled={!newLabel.trim()}
                >
                  +
                </button>
              </div>

              {error && (
                <p className="text-[1.4rem] text-status-red-text">{error}</p>
              )}

              <div className="mt-[0.4rem] flex gap-[0.8rem]">
                <button
                  onClick={cancelEdit}
                  className={cancelBtnStyle}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  onClick={saveChanges}
                  className={saveBtnStyle}
                  disabled={saving}
                >
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-[1.2rem]">
              {items.length === 0 && (
                <p className="text-2xl text-grey-text-weak">
                  No accommodations configured.
                </p>
              )}
              {items.map((item) => (
                <div key={item.id} className={itemBoxStyle}>
                  {item.label}
                </div>
              ))}
              <div className="mt-[0.4rem]">
                <button onClick={startEdit} className={editListBtnStyle}>
                  Edit list
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const subheadingStyle =
  "font-heading text-[2.4rem] font-bold text-grey-text-strong mb-8";

const rowStyle = "flex items-center gap-4";

const itemBoxStyle =
  "w-136 rounded-[0.4rem] border border-grey-stroke-weak bg-white px-[1.2rem] py-[0.9rem] font-paragraph text-[1.5rem] text-grey-text-strong";

const newInputStyle =
  "box-border w-136 rounded-[0.4rem] border border-grey-stroke-weak bg-white px-[1.2rem] py-[0.9rem] font-paragraph text-[1.5rem] text-grey-text-strong outline-none";

const xBtnStyle =
  "border-none bg-transparent cursor-pointer text-[1.8rem] leading-none text-grey-text-strong py-0 px-[0.2rem] shrink-0";

const plusBtnStyle =
  "border-none bg-transparent cursor-pointer text-[2.2rem] leading-none text-brand-text py-0 px-[0.2rem] shrink-0 opacity-100";

const editListBtnStyle =
  "cursor-pointer rounded-[0.4rem] border-[1.5px] border-brand-text bg-white px-[1.4rem] py-[0.7rem] font-paragraph text-[1.4rem] font-semibold text-brand-text";

const cancelBtnStyle =
  "cursor-pointer rounded-[0.4rem] border border-brand-text bg-white px-[1.4rem] py-[0.7rem] font-paragraph text-[1.4rem] font-semibold text-brand-text";

const saveBtnStyle =
  "cursor-pointer rounded-[0.4rem] border-none bg-brand-text px-[1.4rem] py-[0.7rem] font-paragraph text-[1.4rem] font-semibold text-white";
