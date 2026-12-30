// How each project's STL files are oriented. Only needed once files are added.
//
//   up     'z' if the part stands along Z in your CAD (Fusion's usual setup),
//          'y' if it stands along Y (SolidWorks' default)
//   turn   degrees to rotate about vertical so the front faces +X
//   parts  optional, per part:
//            role   'hot' (the project's colour), 'cast', 'steel', 'dark', or 'rubber'
//            pivot  [x, y, z] of the joint or axle, in the file's own units.
//                   Weapons, wheels, and flywheels default to their centre.
export const settings = {
  'corn-cobbler': { up: 'z', turn: 0, parts: {} },
  'tennis-ball-machine': { up: 'y', turn: 0, parts: {} },
  'so-101-arm': { up: 'z', turn: 0, parts: {} },
  'punch-can-crusher': { up: 'y', turn: 0, parts: {} },
  'one-pound-bot': { up: 'z', turn: 0, parts: {} },
};
