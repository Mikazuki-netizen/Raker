---
name: RAKER PT SIBA SURYA 2027 — De Djokja Hotel
theme: Vintage Yogyakarta Heritage × 8-Bit Arcade Expedition
colors:
  background: "#F3E5C8"
  surface: "#FBF5E8"
  surface-container: "#E9D7B7"
  on-background: "#302017"
  on-surface: "#4B2818"
  primary: "#C82027"
  on-primary: "#FBF5E8"
  secondary: "#89502E"
  accent-gold: "#B58A53"
  border: "rgba(75, 40, 24, 0.18)"
typography:
  display: "Cinzel, Cormorant Garamond, serif"
  headline: "Roboto Slab, Oswald, serif"
  body: "Source Sans 3, system-ui, sans-serif"
  mono: "Lora, Georgia, serif"
spacing:
  unit: 8
rounded:
  DEFAULT: "8px"
  card: "14px"
  pill: "999px"
---

# Design System: RAKER PT SIBA SURYA 2027 — De Djokja Hotel

## 1. Visual Theme & Atmosphere
A tactile, editorial **Vintage Yogyakarta Heritage** experience fused with playful **8-Bit Arcade Expedition** charm. Imagine an ornate 1940s–1960s Indonesian heritage cinema ticket, hand-stamped archival postcards, and classical Javanese *ukiran* & *batik parang* motifs — brought to life with spring-physics micro-interactions, 3D-tilting cards, and an interactive pixel-art convoy.

The atmosphere is warm, ceremonial, yet unmistakably fun: aged parchment surfaces (`#F3E5C8` / `#FBF5E8`) ground the eye, while SIBA SURYA Crimson (`#C82027`), Terracotta (`#89502E`), and Antique Gold (`#B58A53`) deliver crisp hierarchy and celebratory highlights.

## 2. Color Palette & Roles
### Primary Foundation
- **Parchment Canvas** (`#F3E5C8`) — Primary page background with subtle vintage doodle/batik texture
- **Vintage Paper** (`#E9D7B7`) — Alternating section bands and recessed containers
- **Aged Postcard** (`#FBF5E8`) — Elevated cards, modals, inspector panels, and ticket sheets
- **Warm Sand Muted** (`#DFD0B0`) — Table headers, subtle chips, and secondary wells

### Accent & Interactive
- **SIBA Crimson** (`#C82027`) — Primary CTAs, active route highlights, SIBA brand identity
- **Deep SIBA Red** (`#8F1720`) — Primary CTA hover/active depth and stamp ink
- **Terracotta Heritage** (`#89502E`) — Secondary accents, active tabs, and Javanese craft details
- **Antique Gold** (`#B58A53` / `#C49349`) — Foil borders, sparkles, active passport stamps, and highlights

### Typography & Text Hierarchy
- **Ink Black** (`#302017`) — Primary headlines and high-contrast body copy
- **Dark Java Brown** (`#4B2818`) — Subheadings, card titles, strong borders
- **Muted Sepia** (`#6E4E3A`) — Metadata, captions, timestamps, and secondary descriptions

## 3. Typography Rules
- **Display:** `Cinzel` & `Cormorant Garamond` — Ceremonial heritage titles, editorial subtitles, and Javanese cultural headers
- **Headline / Slab:** `Roboto Slab` & `Archivo Black` — Bold event titles, ticket headers, and 8-bit/arcade callouts
- **Body:** `Source Sans 3` — Clean, highly legible UI labels, table data, and descriptions (minimum 14px)
- **Editorial Accent:** `Lora` — Italicized quotes, serial numbers, and archival captions

## 4. Component Stylings
- **Buttons:** Tactile press feedback (`translateY(1px)` on active), crisp 1px heritage borders, warm diffused shadows, never neon outer glows.
- **Cards & Tickets:** Aged postcard surfaces (`#FBF5E8`) with double-line heritage inner frames, subtle 3D cursor tilt on hero showcase cards, and warm sepia shadows (`rgba(48, 32, 23, 0.12)`).
- **Navigation:** Sticky frosted-parchment bar with Batik Parang trim, live scroll-progress gold hairline, active nav pill, audio equalizer indicator, and Raker Explorer Passport badge.
- **Arcade Stage:** Full-bleed parallax pixel-art stage with interactive Day/Sunset/Night sky switcher, Web Audio retro horn, Bus Overtake, and Truck-to-Robot transformation.
- **Modals:** Paired backdrop & dialog entrance/exit (`240ms ease-out` in, `190ms ease-out` out), crisp close buttons, keyboard Escape support.

## 5. Layout Principles
- Max-width `1240px` centered containers with generous `clamp(2.5rem, 6vw, 4.5rem)` vertical rhythm.
- Asymmetric 2-column Hero (Invitation + Live Countdown on left, 3D Interactive Cinema Ticket on right).
- Split Expedition Workspace (Interactive Map + Inspector on left, Synchronized Rundown Timeline on right).
- Strict single-column responsive collapse below `768px` with zero horizontal overflow and `44px` minimum touch targets.

## 6. Motion & Interaction
- **Easings:** `--ease-out-cubic` (`cubic-bezier(0.215, 0.61, 0.355, 1)`) for entrances, `--ease-out-quart` for camera pans and smooth reveals.
- **Hardware Acceleration:** Animate `transform` and `opacity` only.
- **Delight:** Every major section rewards curiosity — 3D ticket tilt, clickable calendar dates, collectible Explorer Passport stamps, Day/Night 8-bit convoy mode, Auto-Play Map Tour, and Web Audio retro sound effects.
