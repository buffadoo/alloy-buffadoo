module lights
abstract sig Colour {}
one sig Red, Green extends Colour {}
sig Light { var shows: one Colour }
pred switch[l: Light] { l.shows' != l.shows }
fact { always all l: Light | switch[l] }
run switchTwice { some l: Light | l.shows = Red and l.shows'' = Red } for 3
assert neverGreen { always no l: Light | l.shows = Green }
check neverGreen for 3
assert colour { always all l: Light | some l.shows }
check colour for 3
