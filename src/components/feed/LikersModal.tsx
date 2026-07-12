"use client";

import { useEffect, useState } from "react";
import Avatar from "./Avatar";
import { fullName } from "./utils";
import type { Liker } from "@/lib/types";

export default function LikersModal({
  title,
  endpoint,
  onClose,
}: {
  title: string;
  endpoint: string;
  onClose: () => void;
}) {
  const [likers, setLikers] = useState<Liker[] | null>(null);

  useEffect(() => {
    let active = true;
    fetch(endpoint)
      .then((r) => r.json())
      .then((d) => {
        if (active) setLikers(d.likers ?? []);
      })
      .catch(() => active && setLikers([]));
    return () => {
      active = false;
    };
  }, [endpoint]);

  return (
    <div className="_app_modal_overlay" onClick={onClose}>
      <div className="_app_modal" onClick={(e) => e.stopPropagation()}>
        <div className="_app_modal_head">
          <span className="_app_modal_title">{title}</span>
          <button className="_app_modal_close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        {likers === null ? (
          <p className="_app_muted">Loading…</p>
        ) : likers.length === 0 ? (
          <p className="_app_muted">No likes yet.</p>
        ) : (
          likers.map((l) => (
            <div className="_app_liker_row" key={l.id}>
              <Avatar author={l} className="_app_liker_avatar" size={36} />
              <span>{fullName(l)}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
