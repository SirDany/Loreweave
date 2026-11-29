---
id: idea
type: kind
name: Idea
echoPrefix: idea
storage: ideas
description: An early spark, hypothesis, or concept before promoting to an active project.
display:
  icon: Lightbulb
  color: amber
  listFields: [name, stage, domain, effort, priority]
  sortBy: name
properties:
  stage:
    type: enum
    options: [idea, exploring, promoted, archived]
    default: idea
  domain:
    type: enum
    options: [engineering, software, hardware, art, writing]
  effort:
    type: enum
    options: [light, medium, heavy, unknown]
    default: unknown
  priority:
    type: enum
    options: [low, medium, high]
    default: medium
---

Early-stage concepts and sparks. Promote to `@project/<id>` when actively building.
