{
 "patcher": {
  "fileversion": 1,
  "appversion": {
   "major": 8,
   "minor": 3,
   "revision": 2,
   "architecture": "x64",
   "modernui": 1
  },
  "classnamespace": "box",
  "rect": [
   60.0,
   80.0,
   960.0,
   800.0
  ],
  "openinpresentation": 0,
  "default_fontsize": 12.0,
  "default_fontface": 0,
  "default_fontname": "Arial",
  "boxes": [
   {
    "box": {
     "maxclass": "comment",
     "text": "bach kit: click Run kit once, then wait for DONE.",
     "fontsize": 14.0,
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20.0,
      15.0,
      500.0,
      22.0
     ],
     "id": "obj-1"
    }
   },
   {
    "box": {
     "maxclass": "textbutton",
     "text": "Run kit",
     "fontsize": 16.0,
     "numinlets": 1,
     "numoutlets": 3,
     "outlettype": [
      "",
      "",
      "int"
     ],
     "parameter_enable": 0,
     "patching_rect": [
      20.0,
      45.0,
      140.0,
      36.0
     ],
     "id": "obj-2"
    }
   },
   {
    "box": {
     "maxclass": "newobj",
     "text": "js kit.js",
     "numinlets": 1,
     "numoutlets": 1,
     "outlettype": [
      ""
     ],
     "patching_rect": [
      180.0,
      52.0,
      70.0,
      22.0
     ],
     "id": "obj-3"
    }
   },
   {
    "box": {
     "maxclass": "message",
     "text": "Ready",
     "numinlets": 2,
     "numoutlets": 1,
     "outlettype": [
      ""
     ],
     "patching_rect": [
      270.0,
      52.0,
      650.0,
      22.0
     ],
     "id": "obj-4"
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "text": "roll-1-note-semplici",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20.0,
      100.0,
      400.0,
      20.0
     ],
     "id": "obj-5"
    }
   },
   {
    "box": {
     "maxclass": "bach.roll",
     "varname": "roll-1-note-semplici",
     "numinlets": 6,
     "numoutlets": 8,
     "patching_rect": [
      20.0,
      122.0,
      900.0,
      166.0
     ],
     "vzoom": 100.0,
     "zoom": 100.0,
     "embed": 0,
     "outlettype": [
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "bang"
     ],
     "id": "obj-6"
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "text": "roll-2-quarti-e-ottavi",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20.0,
      300.0,
      400.0,
      20.0
     ],
     "id": "obj-7"
    }
   },
   {
    "box": {
     "maxclass": "bach.roll",
     "varname": "roll-2-quarti-e-ottavi",
     "numinlets": 6,
     "numoutlets": 8,
     "patching_rect": [
      20.0,
      322.0,
      900.0,
      124.0
     ],
     "vzoom": 100.0,
     "zoom": 100.0,
     "embed": 0,
     "outlettype": [
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "bang"
     ],
     "tonedivision": 8,
     "id": "obj-8"
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "text": "roll-3-slot-glissandi-curve",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20.0,
      458.0,
      400.0,
      20.0
     ],
     "id": "obj-9"
    }
   },
   {
    "box": {
     "maxclass": "bach.roll",
     "varname": "roll-3-slot-glissandi-curve",
     "numinlets": 6,
     "numoutlets": 8,
     "patching_rect": [
      20.0,
      480.0,
      900.0,
      124.0
     ],
     "vzoom": 100.0,
     "zoom": 100.0,
     "embed": 0,
     "outlettype": [
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "bang"
     ],
     "tonedivision": 4,
     "bgslots": [
      1
     ],
     "id": "obj-10"
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "text": "roll-4-marker-e-voci",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20.0,
      616.0,
      400.0,
      20.0
     ],
     "id": "obj-11"
    }
   },
   {
    "box": {
     "maxclass": "bach.roll",
     "varname": "roll-4-marker-e-voci",
     "numinlets": 6,
     "numoutlets": 8,
     "patching_rect": [
      20.0,
      638.0,
      900.0,
      208.0
     ],
     "vzoom": 100.0,
     "zoom": 100.0,
     "embed": 0,
     "outlettype": [
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "bang"
     ],
     "id": "obj-12"
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "text": "score-1-metri",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20.0,
      858.0,
      400.0,
      20.0
     ],
     "id": "obj-13"
    }
   },
   {
    "box": {
     "maxclass": "bach.score",
     "varname": "score-1-metri",
     "numinlets": 7,
     "numoutlets": 9,
     "patching_rect": [
      20.0,
      880.0,
      900.0,
      124.0
     ],
     "vzoom": 100.0,
     "zoom": 100.0,
     "embed": 0,
     "outlettype": [
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "bang"
     ],
     "id": "obj-14"
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "text": "score-2-gruppi-e-travature",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20.0,
      1016.0,
      400.0,
      20.0
     ],
     "id": "obj-15"
    }
   },
   {
    "box": {
     "maxclass": "bach.score",
     "varname": "score-2-gruppi-e-travature",
     "numinlets": 7,
     "numoutlets": 9,
     "patching_rect": [
      20.0,
      1038.0,
      900.0,
      124.0
     ],
     "vzoom": 100.0,
     "zoom": 100.0,
     "embed": 0,
     "outlettype": [
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "bang"
     ],
     "id": "obj-16"
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "text": "score-3-tempi-diversi",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20.0,
      1174.0,
      400.0,
      20.0
     ],
     "id": "obj-17"
    }
   },
   {
    "box": {
     "maxclass": "bach.score",
     "varname": "score-3-tempi-diversi",
     "numinlets": 7,
     "numoutlets": 9,
     "patching_rect": [
      20.0,
      1196.0,
      900.0,
      166.0
     ],
     "vzoom": 100.0,
     "zoom": 100.0,
     "embed": 0,
     "outlettype": [
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "bang"
     ],
     "id": "obj-18"
    }
   },
   {
    "box": {
     "maxclass": "comment",
     "text": "score-4-legature-e-segni",
     "numinlets": 1,
     "numoutlets": 0,
     "patching_rect": [
      20.0,
      1374.0,
      400.0,
      20.0
     ],
     "id": "obj-19"
    }
   },
   {
    "box": {
     "maxclass": "bach.score",
     "varname": "score-4-legature-e-segni",
     "numinlets": 7,
     "numoutlets": 9,
     "patching_rect": [
      20.0,
      1396.0,
      900.0,
      124.0
     ],
     "vzoom": 100.0,
     "zoom": 100.0,
     "embed": 0,
     "outlettype": [
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "bang"
     ],
     "id": "obj-20"
    }
   }
  ],
  "lines": [
   {
    "patchline": {
     "source": [
      "obj-2",
      0
     ],
     "destination": [
      "obj-3",
      0
     ]
    }
   },
   {
    "patchline": {
     "source": [
      "obj-3",
      0
     ],
     "destination": [
      "obj-4",
      0
     ]
    }
   }
  ]
 }
}
