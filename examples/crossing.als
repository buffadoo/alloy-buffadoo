// A pedestrian presses the button at a crossing, and the light turns green. Each step takes one second.
// The question is whether a scenario fits in a number of seconds. docs/checks.md explains this model.

enum Light { Red, Green }
one sig Crossing { var light: one Light, var request: lone Crossing }

// step: A pedestrian presses the button.
pred pressButton frame auto {
  Crossing.light = Red and no Crossing.request
  Crossing.request' = Crossing
}

// step: The light turns green for the pedestrian.
pred turnGreen frame auto {
  some Crossing.request and no Crossing.request'
  Crossing.light' = Green
}

// step: The light turns red again.
pred turnRed frame auto {
  Crossing.light = Green
  Crossing.light' = Red
}

// step: A second passes in which nothing changes.
pred secondPasses frame auto {}

fact {
  Crossing.light = Red and no Crossing.request
  always (pressButton or turnGreen or turnRed or secondPasses)
}

// The light turns green at most 4 seconds after the button is pressed, and red again at most 3 seconds after that.
run ShortWait { pressButton and within 4 (turnGreen and within 3 turnRed) } for 10 steps expect 1

// The pedestrian waits for more than 4 seconds.
run LongWait { pressButton and not within 4 turnGreen and eventually turnGreen } for 10 steps expect 1
