// A file is copied to servers, and the set of the servers with a copy is recorded.
// docs/checks.md explains the value sig of this model.

sig Server {}
value sig ServerSet { members: set Server }

var sig serversWithCopy in Server {}
var sig recordedSets in ServerSet {}

pred start { no serversWithCopy and no recordedSets }
pred copyFile {
  some s: Server - serversWithCopy | serversWithCopy' = serversWithCopy + s
  recordedSets' = recordedSets
}
pred recordServers {
  recordedSets' = recordedSets + ServerSet[serversWithCopy]
  serversWithCopy' = serversWithCopy
}
pred noChange { serversWithCopy' = serversWithCopy and recordedSets' = recordedSets }
fact { start and always (copyFile or recordServers or noChange) }

pred setOfAllServersIsRecorded { ServerSet[Server] in recordedSets }

run RecordAllServers { eventually setOfAllServersIsRecorded } for exactly 3 Server
check DifferentSetsHaveDifferentMembers { all disj a, b: ServerSet | a.members != b.members } for exactly 3 Server
check RecordedServersHaveCopy { always recordedSets.members in serversWithCopy } for exactly 3 Server
check AtMostOneSetIsRecorded { always lone recordedSets } for exactly 3 Server
// With one server set this check misses the counterexample, and Alloy gives a warning.
check AtMostOneSetInSmallScope { always lone recordedSets } for exactly 3 Server, 1 ServerSet
