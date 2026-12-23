module copies
sig Server {}
value sig ServerSet { members: set Server }
var sig serversWithCopy in Server {}
var sig recordedSets in ServerSet {}
fact { no serversWithCopy and no recordedSets and always (copyFile or recordServers or noChange) }
pred copyFile { some s: Server - serversWithCopy | serversWithCopy' = serversWithCopy + s and recordedSets' = recordedSets }
pred recordServers { recordedSets' = recordedSets + ServerSet[serversWithCopy] and serversWithCopy' = serversWithCopy }
pred noChange { serversWithCopy' = serversWithCopy and recordedSets' = recordedSets }
pred setOfAllServersIsRecorded { ServerSet[Server] in recordedSets }
assert atMostOneSet { always lone recordedSets }
check atMostOneSet for 2
check atMostOneSet for 2 but 1 ServerSet
