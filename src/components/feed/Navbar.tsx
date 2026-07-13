"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Avatar from "./Avatar";
import Logo from "@/components/brand/Logo";
import type { AuthorSummary } from "@/lib/types";
import { fullName } from "./utils";

export default function Navbar({ user }: { user: AuthorSummary }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // The avatar is the only toggle, so give the menu the two dismissals people
  // expect of one: click away, or Escape.
  useEffect(() => {
    if (!open) return;

    function onPointerDown(e: MouseEvent) {
      if (!profileRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function handleLogout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <nav className="navbar navbar-expand-lg navbar-light _header_nav _padd_t10">
      <div className="container _custom_container">
        <div className="_logo_wrap">
          <Link className="navbar-brand" href="/feed">
            <Logo className="_nav_logo" />
          </Link>
        </div>

        <div className="collapse navbar-collapse d-lg-flex">
          <div className="_header_form ms-auto">
            <form className="_header_form_grp" onSubmit={(e) => e.preventDefault()}>
              <svg
                className="_header_form_svg"
                xmlns="http://www.w3.org/2000/svg"
                width="17"
                height="17"
                fill="none"
                viewBox="0 0 17 17"
              >
                <circle cx="7" cy="7" r="6" stroke="#666" />
                <path stroke="#666" strokeLinecap="round" d="M16 16l-3-3" />
              </svg>
              <input
                className="form-control me-2 _inpt1"
                type="search"
                placeholder="input search text"
                aria-label="Search"
              />
            </form>
          </div>

          <div
            className="_header_nav_profile ms-auto"
            style={{ position: "relative" }}
            ref={profileRef}
          >
            {/* No _header_nav_profile_image here: the design pins that class to
                width:24px for a small image wrapper, which would clamp the button
                and squeeze the caret out of the box. */}
            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-haspopup="menu"
              aria-label={`Account menu for ${fullName(user)}`}
              style={{
                background: "none",
                border: "none",
                padding: 0,
                display: "flex",
                alignItems: "center",
                gap: 8,
                cursor: "pointer",
              }}
            >
              <Avatar author={user} className="_nav_profile_img" size={40} />
              {/* Caret: the only cue that the avatar opens a menu. Flips when
                  open, and is decorative — the button already has a label. */}
              <svg
                aria-hidden="true"
                focusable="false"
                xmlns="http://www.w3.org/2000/svg"
                width="10"
                height="6"
                fill="none"
                viewBox="0 0 10 6"
                style={{
                  flexShrink: 0,
                  transition: "transform .2s ease",
                  transform: open ? "rotate(180deg)" : "none",
                }}
              >
                <path
                  fill="#112032"
                  d="M5 5l.354.354L5 5.707l-.354-.353L5 5zm4.354-3.646l-4 4-.708-.708 4-4 .708.708zm-4.708 4l-4-4 .708-.708 4 4-.708.708z"
                />
              </svg>
            </button>

            {/* The design hides this with opacity/visibility, not display, and
                reveals it by adding `show` — so it stays mounted and toggles the
                class (an inline display:block leaves it transparent). */}
            <div
              className={`_nav_profile_dropdown${open ? " show" : ""}`}
              style={{ zIndex: 1000 }}
            >
              <div className="_nav_profile_dropdown_info">
                <div className="_nav_profile_dropdown_image">
                  <Avatar author={user} className="_nav_drop_img" size={44} />
                </div>
                <div className="_nav_profile_dropdown_info_txt">
                  <h4 className="_nav_dropdown_title">{fullName(user)}</h4>
                </div>
              </div>
              <hr />
              <ul className="_nav_dropdown_list">
                <li className="_nav_dropdown_list_item">
                  <button
                    type="button"
                    className="_nav_dropdown_link"
                    onClick={handleLogout}
                    disabled={loggingOut}
                    style={{
                      background: "none",
                      border: "none",
                      width: "100%",
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    <div className="_nav_drop_info">
                      <span>
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="19"
                          height="19"
                          fill="none"
                          viewBox="0 0 19 19"
                        >
                          <path
                            stroke="#377DFF"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="1.5"
                            d="M6.667 18H2.889A1.889 1.889 0 011 16.111V2.89A1.889 1.889 0 012.889 1h3.778M13.277 14.222L18 9.5l-4.723-4.722M18 9.5H6.667"
                          />
                        </svg>
                      </span>
                      {loggingOut ? "Logging out…" : "Log Out"}
                    </div>
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
