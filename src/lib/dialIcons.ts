export interface IconShape {
  tag: string;
  attrs: Record<string, string | number>;
}

export const DIAL_ICONS: Record<string, IconShape[]> = {
  "calendar-days": [
    {
      "tag": "path",
      "attrs": {
        "d": "M8 2v4"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M16 2v4"
      }
    },
    {
      "tag": "rect",
      "attrs": {
        "width": 18.0,
        "height": 18.0,
        "x": 3.0,
        "y": 4.0,
        "rx": 2.0
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M3 10h18"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M8 14h.01"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M12 14h.01"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M16 14h.01"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M8 18h.01"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M12 18h.01"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M16 18h.01"
      }
    }
  ],
  "users-round": [
    {
      "tag": "path",
      "attrs": {
        "d": "M18 21a8 8 0 0 0-16 0"
      }
    },
    {
      "tag": "circle",
      "attrs": {
        "cx": 10.0,
        "cy": 8.0,
        "r": 5.0
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"
      }
    }
  ],
  "tables": [
    {
      "tag": "circle",
      "attrs": {
        "cx": 7.0,
        "cy": 7.0,
        "r": 3.15
      }
    },
    {
      "tag": "circle",
      "attrs": {
        "cx": 7.0,
        "cy": 17.0,
        "r": 3.15
      }
    },
    {
      "tag": "circle",
      "attrs": {
        "cx": 17.0,
        "cy": 7.0,
        "r": 3.15
      }
    },
    {
      "tag": "circle",
      "attrs": {
        "cx": 17.0,
        "cy": 17.0,
        "r": 3.15
      }
    }
  ],
  "wallet": [
    {
      "tag": "path",
      "attrs": {
        "d": "M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"
      }
    }
  ],
  "gift": [
    {
      "tag": "path",
      "attrs": {
        "d": "M12 7v14"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5"
      }
    },
    {
      "tag": "rect",
      "attrs": {
        "x": 3.0,
        "y": 7.0,
        "width": 18.0,
        "height": 4.0,
        "rx": 1.0
      }
    }
  ],
  "handshake": [
    {
      "tag": "path",
      "attrs": {
        "d": "m11 17 2 2a1 1 0 1 0 3-3"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m21 3 1 11h-2"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M3 4h8"
      }
    }
  ],
  "file-check-2": [
    {
      "tag": "path",
      "attrs": {
        "d": "M10.5 22H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v6"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M14 2v5a1 1 0 0 0 1 1h5"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m14 20 2 2 4-4"
      }
    }
  ],
  "route": [
    {
      "tag": "circle",
      "attrs": {
        "cx": 6.0,
        "cy": 19.0,
        "r": 3.0
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"
      }
    },
    {
      "tag": "circle",
      "attrs": {
        "cx": 18.0,
        "cy": 5.0,
        "r": 3.0
      }
    }
  ],
  "music-2": [
    {
      "tag": "circle",
      "attrs": {
        "cx": 8.0,
        "cy": 18.0,
        "r": 4.0
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M12 18V2l7 4"
      }
    }
  ],
  "message-circle": [
    {
      "tag": "path",
      "attrs": {
        "d": "M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"
      }
    }
  ],
  "camera": [
    {
      "tag": "path",
      "attrs": {
        "d": "M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"
      }
    },
    {
      "tag": "circle",
      "attrs": {
        "cx": 12.0,
        "cy": 13.0,
        "r": 3.0
      }
    }
  ],
  "shield-check": [
    {
      "tag": "path",
      "attrs": {
        "d": "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m9 12 2 2 4-4"
      }
    }
  ],
  "arrow-right": [
    {
      "tag": "path",
      "attrs": {
        "d": "M5 12h14"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m12 5 7 7-7 7"
      }
    }
  ],
  "arrow-left": [
    {
      "tag": "path",
      "attrs": {
        "d": "m12 19-7-7 7-7"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M19 12H5"
      }
    }
  ],
  "arrow-up-right": [
    {
      "tag": "path",
      "attrs": {
        "d": "M7 7h10v10"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M7 17 17 7"
      }
    }
  ],
  "chevron-right": [
    {
      "tag": "path",
      "attrs": {
        "d": "m9 18 6-6-6-6"
      }
    }
  ],
  "chevron-left": [
    {
      "tag": "path",
      "attrs": {
        "d": "m15 18-6-6 6-6"
      }
    }
  ],
  "chevron-down": [
    {
      "tag": "path",
      "attrs": {
        "d": "m6 9 6 6 6-6"
      }
    }
  ],
  "plus": [
    {
      "tag": "path",
      "attrs": {
        "d": "M5 12h14"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M12 5v14"
      }
    }
  ],
  "minus": [
    {
      "tag": "path",
      "attrs": {
        "d": "M5 12h14"
      }
    }
  ],
  "x": [
    {
      "tag": "path",
      "attrs": {
        "d": "M18 6 6 18"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m6 6 12 12"
      }
    }
  ],
  "check": [
    {
      "tag": "path",
      "attrs": {
        "d": "M20 6 9 17l-5-5"
      }
    }
  ],
  "undo-2": [
    {
      "tag": "path",
      "attrs": {
        "d": "M9 14 4 9l5-5"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"
      }
    }
  ],
  "play": [
    {
      "tag": "path",
      "attrs": {
        "d": "M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"
      }
    }
  ],
  "pause": [
    {
      "tag": "rect",
      "attrs": {
        "x": 14.0,
        "y": 3.0,
        "width": 5.0,
        "height": 18.0,
        "rx": 1.0
      }
    },
    {
      "tag": "rect",
      "attrs": {
        "x": 5.0,
        "y": 3.0,
        "width": 5.0,
        "height": 18.0,
        "rx": 1.0
      }
    }
  ],
  "rotate-cw": [
    {
      "tag": "path",
      "attrs": {
        "d": "M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M21 3v5h-5"
      }
    }
  ],
  "pencil": [
    {
      "tag": "path",
      "attrs": {
        "d": "M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m15 5 4 4"
      }
    }
  ],
  "calculator": [
    {
      "tag": "rect",
      "attrs": {
        "width": 16.0,
        "height": 20.0,
        "x": 4.0,
        "y": 2.0,
        "rx": 2.0
      }
    },
    {
      "tag": "line",
      "attrs": {
        "x1": 8.0,
        "x2": 16.0,
        "y1": 6.0,
        "y2": 6.0
      }
    },
    {
      "tag": "line",
      "attrs": {
        "x1": 16.0,
        "x2": 16.0,
        "y1": 14.0,
        "y2": 18.0
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M16 10h.01"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M12 10h.01"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M8 10h.01"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M12 14h.01"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M8 14h.01"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M12 18h.01"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M8 18h.01"
      }
    }
  ],
  "sun": [
    {
      "tag": "circle",
      "attrs": {
        "cx": 12.0,
        "cy": 12.0,
        "r": 4.0
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M12 2v2"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M12 20v2"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m4.93 4.93 1.41 1.41"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m17.66 17.66 1.41 1.41"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M2 12h2"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M20 12h2"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m6.34 17.66-1.41 1.41"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m19.07 4.93-1.41 1.41"
      }
    }
  ],
  "cloud-rain": [
    {
      "tag": "path",
      "attrs": {
        "d": "M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M16 14v6"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M8 14v6"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M12 16v6"
      }
    }
  ],
  "eye": [
    {
      "tag": "path",
      "attrs": {
        "d": "M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"
      }
    },
    {
      "tag": "circle",
      "attrs": {
        "cx": 12.0,
        "cy": 12.0,
        "r": 3.0
      }
    }
  ],
  "eye-off": [
    {
      "tag": "path",
      "attrs": {
        "d": "M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M14.084 14.158a3 3 0 0 1-4.242-4.242"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m2 2 20 20"
      }
    }
  ],
  "download": [
    {
      "tag": "path",
      "attrs": {
        "d": "M12 15V3"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m7 10 5 5 5-5"
      }
    }
  ],
  "copy": [
    {
      "tag": "rect",
      "attrs": {
        "width": 14.0,
        "height": 14.0,
        "x": 8.0,
        "y": 8.0,
        "rx": 2.0,
        "ry": 2.0
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"
      }
    }
  ],
  "circle-alert": [
    {
      "tag": "circle",
      "attrs": {
        "cx": 12.0,
        "cy": 12.0,
        "r": 10.0
      }
    },
    {
      "tag": "line",
      "attrs": {
        "x1": 12.0,
        "x2": 12.0,
        "y1": 8.0,
        "y2": 12.0
      }
    },
    {
      "tag": "line",
      "attrs": {
        "x1": 12.0,
        "x2": 12.01,
        "y1": 16.0,
        "y2": 16.0
      }
    }
  ],
  "circle-check": [
    {
      "tag": "circle",
      "attrs": {
        "cx": 12.0,
        "cy": 12.0,
        "r": 10.0
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m9 12 2 2 4-4"
      }
    }
  ],
  "sparkles": [
    {
      "tag": "path",
      "attrs": {
        "d": "M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M20 2v4"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M22 4h-4"
      }
    },
    {
      "tag": "circle",
      "attrs": {
        "cx": 4.0,
        "cy": 20.0,
        "r": 2.0
      }
    }
  ],
  "list-music": [
    {
      "tag": "path",
      "attrs": {
        "d": "M16 5H3"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M11 12H3"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M11 19H3"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M21 16V5"
      }
    },
    {
      "tag": "circle",
      "attrs": {
        "cx": 18.0,
        "cy": 16.0,
        "r": 3.0
      }
    }
  ],
  "lock-keyhole": [
    {
      "tag": "circle",
      "attrs": {
        "cx": 12.0,
        "cy": 16.0,
        "r": 1.0
      }
    },
    {
      "tag": "rect",
      "attrs": {
        "x": 3.0,
        "y": 10.0,
        "width": 18.0,
        "height": 12.0,
        "rx": 2.0
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M7 10V7a5 5 0 0 1 10 0v3"
      }
    }
  ],
  "clock-3": [
    {
      "tag": "circle",
      "attrs": {
        "cx": 12.0,
        "cy": 12.0,
        "r": 10.0
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M12 6v6h4"
      }
    }
  ],
  "timer": [
    {
      "tag": "line",
      "attrs": {
        "x1": 10.0,
        "x2": 14.0,
        "y1": 2.0,
        "y2": 2.0
      }
    },
    {
      "tag": "line",
      "attrs": {
        "x1": 12.0,
        "x2": 15.0,
        "y1": 14.0,
        "y2": 11.0
      }
    },
    {
      "tag": "circle",
      "attrs": {
        "cx": 12.0,
        "cy": 14.0,
        "r": 8.0
      }
    }
  ],
  "layout-grid": [
    {
      "tag": "rect",
      "attrs": {
        "width": 7.0,
        "height": 7.0,
        "x": 3.0,
        "y": 3.0,
        "rx": 1.0
      }
    },
    {
      "tag": "rect",
      "attrs": {
        "width": 7.0,
        "height": 7.0,
        "x": 14.0,
        "y": 3.0,
        "rx": 1.0
      }
    },
    {
      "tag": "rect",
      "attrs": {
        "width": 7.0,
        "height": 7.0,
        "x": 14.0,
        "y": 14.0,
        "rx": 1.0
      }
    },
    {
      "tag": "rect",
      "attrs": {
        "width": 7.0,
        "height": 7.0,
        "x": 3.0,
        "y": 14.0,
        "rx": 1.0
      }
    }
  ],
  "sliders-horizontal": [
    {
      "tag": "path",
      "attrs": {
        "d": "M10 5H3"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M12 19H3"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M14 3v4"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M16 17v4"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M21 12h-9"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M21 19h-5"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M21 5h-7"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M8 10v4"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M8 12H3"
      }
    }
  ],
  "heart": [
    {
      "tag": "path",
      "attrs": {
        "d": "M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"
      }
    }
  ],
  "list-checks": [
    {
      "tag": "path",
      "attrs": {
        "d": "M13 5h8"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M13 12h8"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M13 19h8"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m3 17 2 2 4-4"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m3 7 2 2 4-4"
      }
    }
  ],
  "circle-help": [
    {
      "tag": "circle",
      "attrs": {
        "cx": 12.0,
        "cy": 12.0,
        "r": 10.0
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M12 17h.01"
      }
    }
  ],
  "send": [
    {
      "tag": "path",
      "attrs": {
        "d": "M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m21.854 2.147-10.94 10.939"
      }
    }
  ],
  "rotate-ccw": [
    {
      "tag": "path",
      "attrs": {
        "d": "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M3 3v5h5"
      }
    }
  ],
  "file-text": [
    {
      "tag": "path",
      "attrs": {
        "d": "M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M14 2v5a1 1 0 0 0 1 1h5"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M10 9H8"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M16 13H8"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "M16 17H8"
      }
    }
  ],
  "badge-check": [
    {
      "tag": "path",
      "attrs": {
        "d": "M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"
      }
    },
    {
      "tag": "path",
      "attrs": {
        "d": "m9 12 2 2 4-4"
      }
    }
  ]
};
