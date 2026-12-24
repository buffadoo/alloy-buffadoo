// A room with a heater. The guest chooses a temperature, and switches the heater on and off.
// The question is whether only the guest changes the chosen temperature. docs/checks.md explains this model.

enum Status { Off, On }
enum Level { Cold, Normal, Warm }
one sig Room {
  var heater: one Status,
  var temperature: one Level,  // the temperature in the room, which also depends on the weather
  var setting: one Level       // the temperature that the guest wants
}

// step: The guest chooses another temperature.
pred chooseSetting[level: Level] frame auto except Room.temperature {
  level != Room.setting
  Room.setting' = level
}

// step: The guest switches the heater on.
pred switchOn frame auto except Room.temperature {
  Room.heater = Off
  Room.heater' = On
}

// step: The guest switches the heater off.
pred switchOff frame auto except Room.temperature {
  Room.heater = On
  Room.heater' = Off
}

// The same step without "frame auto". It says nothing about the setting.
pred switchOnWithoutFrame {
  Room.heater = Off
  Room.heater' = On
}

// The setting changes only when the guest chooses another one.
check SettingStaysWithFrame { always ((switchOn or switchOff) implies Room.setting' = Room.setting) }

// The counterexample: the setting changes when the guest switches the heater on.
check SettingStaysWithoutFrame { always (switchOnWithoutFrame implies Room.setting' = Room.setting) }

// The room can become warm in the same step, because the temperature is after "except".
run RoomBecomesWarm { switchOn and Room.temperature = Cold and Room.temperature' = Warm }
run GuestChoosesAndSwitchesOn { Room.heater = Off and (some level: Level | chooseSetting[level]); switchOn; switchOff }
