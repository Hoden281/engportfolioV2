// Every word on the site lives in this file. Edit here, save, and both the
// full site and simple mode pick up the change.

export const profile = {
  first: 'Max',
  name: 'Max Hoden',
  title: 'Mechanical Engineering Student at Iowa State University',
  // The first screen. Words in [brackets] are printed in colour.
  headline: '[Mechanical Engineering] Student at [Iowa State University]',
  greeting: "Hello, I'm Max",
  // The second screen, with brackets as above.
  statement: [
    "[Engineering] to me is a lot like solving a [Rubik's Cube].",
    'Using [intuition], [structured thinking], and [small efficiency improvements], all to solve a very [rewarding puzzle].',
  ],
  linkedin: 'https://www.linkedin.com/in/max-hoden-397435356',
  // Anything typed here shows up in the footer and in simple mode.
  // Left blank because this repository is public.
  email: '',
};

export const education = {
  school: 'Iowa State University, College of Engineering',
  degree: 'Bachelor of Science in Mechanical Engineering',
  place: 'Ames, IA',
  when: 'Expected May 2028',
  gpa: '3.88',
};

// Internships go in `jobs`, newest first. Clubs go in `activities`.
export const jobs = [
  {
    org: 'John Deere',
    role: 'Product Engineering Intern',
    when: 'May to August 2026',
    points: [
      'Wrote Python tools on the ecu-test Object API that filter and edit about 8,000 XML mapping items across workspaces, saving roughly 10 hours of manual work a week.',
      'Designed and ran custom ECU test cases on a hardware-in-the-loop (HiL) system to check new engine projects against baseline configurations.',
      'Consolidated 2,500 ECU test cases into 1,000 groupings. That cut redundant coverage by 60% and brought down test runtime and memory load.',
      'Worked with a team of four engineers on HiL test bench problems, tracing root causes through the signal, wiring, and software layers.',
    ],
  },
];

export const activities = [
  {
    org: 'Combat Robotics Club',
    role: 'Manufacturing Lead',
    when: 'September 2025 to present',
    points: [
      'Lead the team that machines custom robot parts on the CNC mill and lathe, with 3D printed fixtures and jigs to keep the work repeatable.',
      'Used FEA to redesign the weapon lever arms: 40% more weapon radius with 10% less arm mass.',
      "Review other members' designs for manufacturability, tolerances, and cost, and veto features our shop can't make.",
      'Designed weight-optimized carbon fiber top shells in Fusion, then found the manufacturer and supplier for them.',
      'Look after the ESCs, LiPos, and motors at competitions.',
    ],
  },
];

export const experienceIntro = 'Product engineering at John Deere, manufacturing for a combat robotics team, and a mechanical engineering degree in progress at Iowa State.';

export const skills = [
  ['Fabrication', ['CNC mill and lathe', '3D printing', 'Carbon fiber layup', 'Sheet metal (laser cut, SendCutSend)', 'Woodworking', 'Metal shop']],
  ['Design', ['SolidWorks', 'Fusion', 'FEA', 'MATLAB', 'Manufacturing drawings']],
  ['Programming', ['Python', 'PySerial', 'OpenCV', 'Instrument control', 'Data processing', 'C/C++', 'Java', 'XML']],
  ['Testing', ['Hardware in the loop (HiL)', 'ecu-test', 'Multimeter', 'Bench power supplies', 'Test automation']],
];

// `id` must match the folder in /models, the file in /projects, and the rig in
// src/three/rigs/index.js.
//
//   color     the project's own colour, by its name in src/styles/theme.css
//   summary   the short text beside the model on the home page
//   action    the label on the button that plays the animation
//   write-up  `sections` is a list of { title, points } or { title, text }.
//             While it is empty the page says the write-up is on its way.
export const projects = [
  {
    id: 'corn-cobbler',
    color: 'green',
    name: 'Corn Cobbler',
    when: '',
    summary: 'A battle bot with a spinning weapon. Watch it spin up, land a hit, and take the kick.',
    action: 'Spin up and hit',
    intro: 'Corn Cobbler is a battle bot with a spinning weapon. When the weapon connects, the other robot goes one way and Corn Cobbler gets shoved the other.',
    // Worth adding: weight class, weapon speed and tip speed, drive and weapon
    // motors, what broke, event results.
    sections: [],
  },
  {
    id: 'tennis-ball-machine',
    color: 'cobalt',
    name: 'Automatic tennis ball machine',
    when: 'April 2026 to present',
    summary: 'Cast polyurethane flywheels throw the ball out of the slot. A Raspberry Pi vision system decides when to launch.',
    action: 'Fire a ball',
    intro: 'An automated launcher I designed in SolidWorks and built myself. A Raspberry Pi watches with a machine learning vision system and triggers each launch.',
    sections: [
      {
        title: 'Building it',
        points: [
          'The mounts are laser-cut aluminum from SendCutSend. I printed the structural parts and cast the polyurethane flywheels in custom 3D printed molds.',
          'It took several different fixtures to get the motors, flywheels, and shafts lined up and spaced correctly.',
        ],
      },
      {
        title: 'Running it',
        points: [
          'An Arduino handles motor speed and feed sequencing. The control code is in Python.',
          'Launches were inconsistent at first. Field testing led to overhauls of both the hardware and the software.',
        ],
      },
    ],
  },
  {
    id: 'so-101-arm',
    color: 'orange',
    name: 'SO-101 robotic arm',
    when: '',
    summary: 'A desktop arm that picks up a tennis ball, carries it across, and sets it down.',
    action: 'Move the ball',
    intro: 'An SO-101, an open-source 3D printed robotic arm, that picks up a tennis ball and moves it.',
    // Worth adding: how you control it (teleop, trained policy, scripted), what
    // you changed from the stock design, what it struggles with.
    sections: [],
  },
  {
    id: 'punch-can-crusher',
    color: 'red',
    name: 'Punch can crusher',
    when: '',
    summary: 'Punch the pad and the can behind it gets flattened.',
    action: 'Punch the pad',
    intro: 'A can crusher you operate by punching it. The pad drives in and flattens the can.',
    // Worth adding: the force it takes, the linkage or ram, materials, how the
    // pad returns.
    sections: [],
  },
  {
    id: 'one-pound-bot',
    color: 'pink',
    name: '1 lb combat robot',
    when: '',
    summary: 'A complete combat robot, weapon included, that weighs one pound.',
    action: 'Spin up and hit',
    intro: 'A complete combat robot, spinning weapon included, that weighs one pound.',
    // Worth adding: the robot's name, weight budget by part, weapon speed,
    // battery, event results.
    sections: [],
  },
];
