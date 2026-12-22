module unnamed
sig Key {}
pred hasKeys { some Key }
run {
  some Key // at least one
} for 2
run hasKeys for 3
check { no Key }
