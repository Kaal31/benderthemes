# Separate Xbox dashboard downloads

Original Xbox keeps its `xbox` pack. Xbox 360 catalogue entries use `x360-blades`,
`x360-nxe`, `x360-kinect` and `x360-metro`, with `theme: "x360"` and a `dashboard`
field. Activation selects that dashboard; installation and removal affect only its
pack. The home switcher retains one horizontal Xbox row and offers installed eras.

The old `x360` pack remains readable and makes all four eras available. It is hidden
from the download catalogue once split entries exist. Existing resources are retained.
Per-era deletion on a legacy install hides that era without deleting shared legacy files.

Stock artwork requests are scoped to the selected era. Blades and NXE request the
optional Convection font. Shared audio is cached and reused across relevant eras.

## Publication

The source builder emits independent archives. Local candidate archives and their
catalogue are in `out/xbox-dashboard-packs/out/themes/`; they are not published.
Publish archives before updating the hosted and pinned catalogues. Use a minimum
plugin version that includes dashboard metadata support; older clients interpret
all `theme: "x360"` entries as the same home. Do not point a release at unpublished URLs.

Preview gallery entries use the dashboard pack IDs. Metro can reuse the existing
`x360` preview while the other eras have their own recorded previews.
