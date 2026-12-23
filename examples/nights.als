// The nights of a season follow each other. docs/details.md explains the checks of this model.
open util/ordering[Night]

sig Night {}
var one sig tonight in Night {}

pred NightsInOrder { tonight = first and always (tonight' = tonight or tonight' = tonight.next) }
pred LastNightIsNotReached { always tonight != last }

// The counterexample has 12 states, and Alloy examines traces of at most 10 states.
check LastNightInTenSteps { NightsInOrder implies LastNightIsNotReached } for exactly 12 Night
check LastNightInTwelveSteps { NightsInOrder implies LastNightIsNotReached } for exactly 12 Night, 12 steps
