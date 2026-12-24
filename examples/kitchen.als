// Cooks share one knife and one cutting board. A cook needs both to prepare a meal, and then puts both back.
// The question is whether the cooks can wait for each other forever. docs/checks.md explains this model.

sig Cook {}
abstract sig Tool { var usedBy: lone Cook }
one sig Knife, Board extends Tool {}

pred noToolsUsed { no usedBy }

// step: A cook takes the knife.
pred takeKnife[c: Cook] { no Knife.usedBy and usedBy' = usedBy + Knife->c }

// step: A cook who has the knife takes the board.
pred takeBoardAfterKnife[c: Cook] { Knife.usedBy = c and takeBoard[c] }

// step: A cook takes the board.
pred takeBoard[c: Cook] { no Board.usedBy and usedBy' = usedBy + Board->c }

// step: A cook who has the knife and the board puts them back.
pred putToolsBack[c: Cook] { Tool->c in usedBy and no usedBy' }

// step: Nothing changes.
pred noChange { usedBy' = usedBy }

// Each cook takes the knife first, and then the board.
pred stepWithKnifeFirst { some c: Cook | takeKnife[c] or takeBoardAfterKnife[c] or putToolsBack[c] }
pred KnifeFirst { noToolsUsed and always (stepWithKnifeFirst or noChange) }

// Each cook takes the knife and the board in any order.
pred stepInAnyOrder { some c: Cook | takeKnife[c] or takeBoard[c] or putToolsBack[c] }
pred AnyOrder { noToolsUsed and always (stepInAnyOrder or noChange) }

// "enabled" says that a step is possible in a state, also when the trace has another step there.
check SomeCookCanActWithKnifeFirst { KnifeFirst implies always enabled stepWithKnifeFirst } for exactly 2 Cook

// The counterexample: one cook takes the knife and the other the board, and both wait for the other tool.
check SomeCookCanActInAnyOrder { AnyOrder implies always enabled stepInAnyOrder } for exactly 2 Cook

// Does the cooking continue? The counterexample: the cooks can take the knife, but nobody does anything any more.
pred cookingContinues { always eventually some Board.usedBy }
check CookingContinues { KnifeFirst implies cookingContinues } for exactly 2 Cook

// "fair" says that the cooks do not wait forever when they can take a step. Now there is no counterexample.
check CookingContinuesWhenFair { KnifeFirst and fair stepWithKnifeFirst implies cookingContinues } for exactly 2 Cook

// How long does a cook keep the knife, when the cooks take a step each time?
pred NoWaiting { noToolsUsed and always stepWithKnifeFirst }

// The counterexample: the cook who has the knife first takes the board, and then puts both back.
check KnifeIsBackWithinOneStep { NoWaiting implies always within 1 no Knife.usedBy } for exactly 2 Cook
check KnifeIsBackWithinTwoSteps { NoWaiting implies always within 2 no Knife.usedBy } for exactly 2 Cook
