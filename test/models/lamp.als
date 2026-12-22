module lamp
abstract sig Colour {}
one sig Off, Red, Green extends Colour {}
var one sig shown in Colour {}
var one sig planned in Colour {}
pred choosesLate { shown = Off and always (shown = Off implies shown' in Red + Green else shown' = shown) }
pred choosesFirst {
  shown = Off and planned in Red + Green and always planned' = planned
  always (shown = Off implies shown' = planned else shown' = shown)
}
pred keepsChanging { shown = Off and always (shown' != Off and shown' != shown) }
pred isOff { shown = Off }
pred turnsRed { eventually shown = Red }
