# Adding your CAD

Every project has a folder here. Drop STL files in with the names listed in that
folder's README and rebuild. There is no list to update.

## Exporting

1. Export each part from the full assembly, so all the files share one origin.
   That is what keeps the weapon in the robot instead of beside it.
2. Use binary STL, and aim for under 5 MB per file. Fine or medium refinement is
   plenty for the web.
3. Units don't matter. Models are scaled to fit.

## If it comes in facing the wrong way

Edit `settings.js`. `up` is the axis that points up in your CAD, and `turn` spins
the model until its front faces the same way as the stand-in.

## Partly finished sets

You can add files one at a time. Until a project has every part, each file is fitted
into the space of the piece it replaces, and the page keeps its "stand-in" note. Once
every part is there, your real proportions take over and the note goes away.

If a project has no such part (no lid, no chute), say so and the part can be removed
from the rig in `src/three/rigs`.
