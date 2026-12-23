module lamp
abstract sig Colour {}
one sig Off, Red, Green extends Colour {}
var one sig shown in Colour {}
var one sig selectedColour in Colour {}
pred colourSelectedInStep { shown = Off and always (shown = Off implies shown' in Red + Green else shown' = shown) }
pred colourSelectedAtStart {
  shown = Off and selectedColour in Red + Green and always selectedColour' = selectedColour
  always (shown = Off implies shown' = selectedColour else shown' = shown)
}
pred colourChangesInEachStep { shown = Off and always (shown' != Off and shown' != shown) }
pred isOff { shown = Off }
pred eventuallyRed { eventually shown = Red }
