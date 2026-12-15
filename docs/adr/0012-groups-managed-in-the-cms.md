# 0012 · Project groups managed in the CMS

- Status: Accepted
- Date: 2026-12-15

## Context

The projects list is split into groups (an album, a series: «111», «166», «Morón»…). The groups
were a fixed list in `src/lib/options.ts`, mirrored as the options of the project's Grupo field,
so a new group needed a developer. Galope adds projects that start new groups («Monumento») and
wants to place and order them on its own.

## Decision

- Ajustes › Listado de proyectos (`src/content/ajustes/proyectos.yml`) holds the groups as a
  list of `{name}`, in the order the list shows them. Editors add, rename, delete and drag them.
- The project's `group` is a Sveltia `relation` to that list (`value_field: groups.*.name`), so
  the CMS offers exactly the groups that exist.
- Group names are not translated, like titles, so they leave the code dictionary.
- A visible project whose group is not in the list (one renamed or deleted) fails the build,
  with the projects named in the error. The preview shows it; production never drops a project
  silently.

## Consequences

- A new group takes two publishes: the group in Ajustes, then the project. The relation reads
  the published settings, not a draft. The hint on both fields says so.
- Renaming a group does not rename it in its projects; editors move them by hand, and the build
  failure catches any they miss.
