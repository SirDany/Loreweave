---
id: note
type: kind
name: Note
echoPrefix: note
storage: notes
description: General reference notes, branding guides, checklists, and lab logs.
display:
  icon: StickyNote
  color: sky
  listFields: [name, category, domain]
  sortBy: name
properties:
  category:
    type: enum
    options: [reference, branding, checklist, journal]
    default: reference
  domain:
    type: enum
    options: [engineering, software, hardware, art, writing, general]
    default: general
---

Reference sheets, palettes, and general notes.
