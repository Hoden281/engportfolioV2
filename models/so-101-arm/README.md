# SO-101 robotic arm STL files

Put the files in this folder with these exact names. Each one replaces that part
of the stand-in model.

| File | What it is |
| --- | --- |
| `base.stl` | fixed to the table |
| `shoulder.stl` | turns on the base |
| `upper-arm.stl` | shoulder joint to elbow |
| `forearm.stl` | elbow to wrist |
| `wrist.stl` | wrist and the fixed finger |
| `jaw.stl` | the finger that moves |

If you only have one file for the whole thing, name it `assembly.stl`. It replaces
everything, but the parts won't move on their own.

The arm bends at its joints, so real CAD also needs each joint's position. Add them as `pivot` in `../settings.js`.
