---
id: project
type: kind
name: Project
echoPrefix: project
storage: projects
description: An active or completed build with concrete deliverables and milestones.
display:
  icon: FolderKanban
  color: emerald
  listFields: [name, stage, domain, effort, priority]
  sortBy: name
properties:
  stage:
    type: enum
    options: [planning, in-progress, paused, completed]
    default: planning
  domain:
    type: enum
    options: [engineering, software, hardware, art, writing]
  effort:
    type: enum
    options: [light, medium, heavy]
    default: medium
  priority:
    type: enum
    options: [low, medium, high]
    default: medium
  repo:
    type: string
    description: Optional repository or reference URL.
---

Structured builds, prototypes, and multi-session projects.
